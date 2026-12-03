import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import type { Express } from 'express'
import type { Database } from '@config/database.js'

process.env.NODE_ENV = 'test'

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-resttek-key'

const tokenFor = (role: string): string => jwt.sign({ id: `user-${role}`, role }, JWT_SECRET)

const STAFF_ROLES = ['admin', 'manager', 'camarero']
const FORBIDDEN_ROLES = ['cocinero', 'cliente']

const RESERVATIONS = '/api/v1/restaurants/rest-1/reservations'
const PUBLIC_RESERVATIONS = '/api/v1/public/restaurants/rest-1/reservations'
const PUBLIC_TABLES = '/api/v1/public/restaurants/rest-1/tables'

interface ReservationBody {
    id: string
    restaurantId: string
    tableId: string
    code: string
    guests: number
    status: string
}

describe('Reservation routes (HTTP wiring)', () => {
    let app: Express
    let db: Database
    let tableCounter = 0

    const insertTable = async (capacity = 4): Promise<string> => {
        tableCounter += 1
        const id = `table-http-${tableCounter}`
        const now = new Date().toISOString()
        await db.run(
            'INSERT INTO tables (id, restaurant_id, number, description, capacity, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [id, 'rest-1', tableCounter, `Mesa ${tableCounter}`, capacity, 'libre', now, now]
        )
        return id
    }

    const publicTableStatus = async (tableId: string): Promise<string | undefined> => {
        const response = await request(app).get(PUBLIC_TABLES)
        return response.body.find((t: { id: string }) => t.id === tableId)?.status
    }

    beforeAll(async () => {
        const [appModule, databaseModule] = await Promise.all([
            import('../app.js'),
            import('@config/database.js')
        ])
        app = appModule.default
        db = databaseModule.dbConfig
        await db.initialize()
        await db.run(
            'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            ['rest-1', 'La Trattoria', 'Calle Mayor 10', 'info@trattoria.com', '+34 612345678', 'Carlos', 'García', new Date().toISOString(), new Date().toISOString()]
        )
    })

    afterAll(async () => {
        await db.close()
    })

    describe('authentication', () => {
        it('should return 401 when no token is provided', async () => {
            const create = await request(app).post(RESERVATIONS).send({ tableId: 'any', guests: 2 })
            expect(create.status).toBe(401)

            const list = await request(app).get(RESERVATIONS)
            expect(list.status).toBe(401)
        })
    })

    describe('roles without permission (cocinero, cliente)', () => {
        for (const role of FORBIDDEN_ROLES) {
            it(`should return 403 for ${role} when creating and listing reservations`, async () => {
                const tableId = await insertTable()

                const create = await request(app)
                    .post(RESERVATIONS)
                    .set('Authorization', `Bearer ${tokenFor(role)}`)
                    .send({ tableId, guests: 2 })
                expect(create.status).toBe(403)

                const list = await request(app)
                    .get(RESERVATIONS)
                    .set('Authorization', `Bearer ${tokenFor(role)}`)
                expect(list.status).toBe(403)

                expect(await publicTableStatus(tableId)).toBe('libre')
            })
        }
    })

    describe('staff roles (admin, manager, camarero)', () => {
        for (const role of STAFF_ROLES) {
            it(`should allow ${role} to create a reservation and list them`, async () => {
                const tableId = await insertTable(6)

                const create = await request(app)
                    .post(RESERVATIONS)
                    .set('Authorization', `Bearer ${tokenFor(role)}`)
                    .send({ tableId, guests: 5 })
                expect(create.status).toBe(201)
                expect(create.body).toMatchObject({
                    restaurantId: 'rest-1',
                    tableId,
                    guests: 5,
                    status: 'pendiente'
                })
                expect(create.body.code).toMatch(/^RT-\d{4}$/)
                expect(create.body.id).toBeDefined()

                expect(await publicTableStatus(tableId)).toBe('reservada')

                const list = await request(app)
                    .get(RESERVATIONS)
                    .set('Authorization', `Bearer ${tokenFor(role)}`)
                expect(list.status).toBe(200)
                expect(list.body.map((r: ReservationBody) => r.code)).toContain(create.body.code)
            })
        }

        it('should return 400 when the guests exceed the table capacity', async () => {
            const tableId = await insertTable(2)

            const response = await request(app)
                .post(RESERVATIONS)
                .set('Authorization', `Bearer ${tokenFor('camarero')}`)
                .send({ tableId, guests: 3 })
            expect(response.status).toBe(400)
            expect(response.body.error).toBe('InvalidTableCapacityError')
            expect(await publicTableStatus(tableId)).toBe('libre')
        })

        it('should return 404 when the table does not exist', async () => {
            const response = await request(app)
                .post(RESERVATIONS)
                .set('Authorization', `Bearer ${tokenFor('camarero')}`)
                .send({ tableId: 'non-existent', guests: 2 })
            expect(response.status).toBe(404)
            expect(response.body.error).toBe('TableNotFoundError')
        })
    })

    describe('public validation', () => {
        it('should validate a code without authentication and keep the table reservada', async () => {
            const tableId = await insertTable(4)
            const create = await request(app)
                .post(RESERVATIONS)
                .set('Authorization', `Bearer ${tokenFor('camarero')}`)
                .send({ tableId, guests: 4 })

            const response = await request(app)
                .post(`${PUBLIC_RESERVATIONS}/validate`)
                .send({ code: create.body.code })
            expect(response.status).toBe(200)
            expect(response.body).toMatchObject({ id: tableId, status: 'reservada' })
            expect(Object.keys(response.body).sort()).toEqual(['capacity', 'description', 'id', 'number', 'status'])

            expect(await publicTableStatus(tableId)).toBe('reservada')
        })

        it('should fail when the same code is validated twice', async () => {
            const tableId = await insertTable(4)
            const create = await request(app)
                .post(RESERVATIONS)
                .set('Authorization', `Bearer ${tokenFor('camarero')}`)
                .send({ tableId, guests: 2 })

            const first = await request(app).post(`${PUBLIC_RESERVATIONS}/validate`).send({ code: create.body.code })
            expect(first.status).toBe(200)

            const second = await request(app).post(`${PUBLIC_RESERVATIONS}/validate`).send({ code: create.body.code })
            expect(second.status).toBe(400)
            expect(second.body.error).toBe('InvalidReservationCodeError')
        })

        it('should return 404 for a code that does not exist', async () => {
            const response = await request(app).post(`${PUBLIC_RESERVATIONS}/validate`).send({ code: 'RT-0000' })
            expect(response.status).toBe(404)
            expect(response.body.error).toBe('ReservationNotFoundError')
        })

        it('should return 400 for a malformed code', async () => {
            const response = await request(app).post(`${PUBLIC_RESERVATIONS}/validate`).send({ code: 'no-es-un-codigo' })
            expect(response.status).toBe(400)
            expect(response.body.error).toBe('InvalidReservationCodeError')
        })
    })
})
