import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import type { Express } from 'express'
import type { Database } from '@config/database.js'

process.env.NODE_ENV = 'test'

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-resttek-key'

const tokenFor = (role: string): string => jwt.sign({ id: `user-${role}`, role }, JWT_SECRET)

const FORBIDDEN_ROLES = ['cocinero', 'cliente']

const RESTAURANT_TABLES = '/api/v1/restaurants/rest-1/tables'
const PUBLIC_TABLES = '/api/v1/public/restaurants/rest-1/tables'

const createTable = async (app: Express, number: number, capacity = 4) => {
    const response = await request(app)
        .post(RESTAURANT_TABLES)
        .set('Authorization', `Bearer ${tokenFor('admin')}`)
        .send({ number, description: `Mesa ${number}`, capacity })
    expect(response.status).toBe(201)
    return response.body as { id: string, number: number, capacity: number, status: string }
}

describe('Table routes (HTTP wiring)', () => {
    let app: Express
    let db: Database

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
            const response = await request(app).get(RESTAURANT_TABLES)
            expect(response.status).toBe(401)
        })

        it('should return 401 with an invalid token', async () => {
            const response = await request(app)
                .get(RESTAURANT_TABLES)
                .set('Authorization', 'Bearer not-a-valid-token')
            expect(response.status).toBe(401)
        })
    })

    describe('roles without permission (cocinero, cliente)', () => {
        for (const role of FORBIDDEN_ROLES) {
            it(`should return 403 for ${role} on every CRUD endpoint`, async () => {
                const table = await createTable(app, 100 + FORBIDDEN_ROLES.indexOf(role))

                const responses = [
                    await request(app).get(RESTAURANT_TABLES).set('Authorization', `Bearer ${tokenFor(role)}`),
                    await request(app).get(`${RESTAURANT_TABLES}/${table.id}`).set('Authorization', `Bearer ${tokenFor(role)}`),
                    await request(app).post(RESTAURANT_TABLES).set('Authorization', `Bearer ${tokenFor(role)}`).send({ number: 999, capacity: 4 }),
                    await request(app).put(`${RESTAURANT_TABLES}/${table.id}`).set('Authorization', `Bearer ${tokenFor(role)}`).send({ number: 999, capacity: 4 }),
                    await request(app).delete(`${RESTAURANT_TABLES}/${table.id}`).set('Authorization', `Bearer ${tokenFor(role)}`),
                    await request(app).patch(`${RESTAURANT_TABLES}/${table.id}/status`).set('Authorization', `Bearer ${tokenFor(role)}`).send({ status: 'ocupada' })
                ]

                expect(responses.map(r => r.status)).toEqual([403, 403, 403, 403, 403, 403])
            })
        }
    })

    describe('camarero and manager (salon staff)', () => {
        for (const role of ['camarero', 'manager']) {
            it(`should allow ${role} to list tables and change their status`, async () => {
                const table = await createTable(app, 200 + (role === 'camarero' ? 0 : 1))

                const list = await request(app).get(RESTAURANT_TABLES).set('Authorization', `Bearer ${tokenFor(role)}`)
                expect(list.status).toBe(200)
                expect(Array.isArray(list.body)).toBe(true)

                const changed = await request(app)
                    .patch(`${RESTAURANT_TABLES}/${table.id}/status`)
                    .set('Authorization', `Bearer ${tokenFor(role)}`)
                    .send({ status: 'ocupada' })
                expect(changed.status).toBe(200)
                expect(changed.body.status).toBe('ocupada')
            })

            it(`should return 403 for ${role} on the admin-only endpoints`, async () => {
                const table = await createTable(app, 210 + (role === 'camarero' ? 0 : 1))

                const responses = [
                    await request(app).post(RESTAURANT_TABLES).set('Authorization', `Bearer ${tokenFor(role)}`).send({ number: 999, capacity: 4 }),
                    await request(app).get(`${RESTAURANT_TABLES}/${table.id}`).set('Authorization', `Bearer ${tokenFor(role)}`),
                    await request(app).put(`${RESTAURANT_TABLES}/${table.id}`).set('Authorization', `Bearer ${tokenFor(role)}`).send({ number: 999, capacity: 4 }),
                    await request(app).delete(`${RESTAURANT_TABLES}/${table.id}`).set('Authorization', `Bearer ${tokenFor(role)}`)
                ]

                expect(responses.map(r => r.status)).toEqual([403, 403, 403, 403])
            })
        }
    })

    describe('admin CRUD', () => {
        const asAdmin = (method: 'get' | 'post' | 'put' | 'delete' | 'patch', url: string) =>
            request(app)[method](url).set('Authorization', `Bearer ${tokenFor('admin')}`)

        it('should create, read, update and delete a table', async () => {
            const created = await asAdmin('post', RESTAURANT_TABLES)
                .send({ number: 1, description: 'Mesa junto a la ventana', capacity: 4 })
            expect(created.status).toBe(201)
            expect(created.body).toMatchObject({ restaurantId: 'rest-1', number: 1, description: 'Mesa junto a la ventana', capacity: 4, status: 'libre' })
            expect(created.body.id).toBeDefined()

            const listed = await asAdmin('get', RESTAURANT_TABLES)
            expect(listed.status).toBe(200)
            expect(listed.body.map((t: { id: string }) => t.id)).toContain(created.body.id)

            const read = await asAdmin('get', `${RESTAURANT_TABLES}/${created.body.id}`)
            expect(read.status).toBe(200)
            expect(read.body.id).toBe(created.body.id)

            const updated = await asAdmin('put', `${RESTAURANT_TABLES}/${created.body.id}`)
                .send({ number: 1, description: 'Mesa reformada', capacity: 6 })
            expect(updated.status).toBe(200)
            expect(updated.body).toMatchObject({ number: 1, description: 'Mesa reformada', capacity: 6, status: 'libre' })

            const deleted = await asAdmin('delete', `${RESTAURANT_TABLES}/${created.body.id}`)
            expect(deleted.status).toBe(204)

            const afterDelete = await asAdmin('get', `${RESTAURANT_TABLES}/${created.body.id}`)
            expect(afterDelete.status).toBe(404)
            expect(afterDelete.body.error).toBe('TableNotFoundError')
        })

        it('should return 400 for a capacity of 0', async () => {
            const response = await asAdmin('post', RESTAURANT_TABLES).send({ number: 2, capacity: 0 })
            expect(response.status).toBe(400)
            expect(response.body.error).toBe('InvalidTableCapacityError')
        })

        it('should return 400 for a duplicated number in the same restaurant', async () => {
            await asAdmin('post', RESTAURANT_TABLES).send({ number: 3, capacity: 4 })

            const response = await asAdmin('post', RESTAURANT_TABLES).send({ number: 3, capacity: 2 })
            expect(response.status).toBe(400)
            expect(response.body.error).toBe('TableNumberDuplicatedError')
        })

        it('should return 400 for an invalid status', async () => {
            const table = await createTable(app, 4)

            const response = await asAdmin('patch', `${RESTAURANT_TABLES}/${table.id}/status`).send({ status: 'invalid-status' })
            expect(response.status).toBe(400)
            expect(response.body.error).toBe('InvalidTableStatusError')
        })

        it('should return 404 when changing the status of a non-existent table', async () => {
            const response = await asAdmin('patch', `${RESTAURANT_TABLES}/non-existent/status`).send({ status: 'ocupada' })
            expect(response.status).toBe(404)
            expect(response.body.error).toBe('TableNotFoundError')
        })

        it('should return 404 when deleting a non-existent table', async () => {
            const response = await asAdmin('delete', `${RESTAURANT_TABLES}/non-existent`)
            expect(response.status).toBe(404)
            expect(response.body.error).toBe('TableNotFoundError')
        })
    })

    describe('public routes', () => {
        it('should list tables without authentication and without sensitive fields', async () => {
            const response = await request(app).get(PUBLIC_TABLES)
            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBeGreaterThan(0)

            for (const table of response.body) {
                expect(Object.keys(table).sort()).toEqual(['capacity', 'description', 'id', 'number', 'status'])
            }
        })

        it('should mark a table as ocupada on select without authentication', async () => {
            const table = await createTable(app, 5)

            const response = await request(app).post(`${PUBLIC_TABLES}/${table.id}/select`)
            expect(response.status).toBe(200)
            expect(response.body).toMatchObject({ id: table.id, status: 'ocupada' })

            const listed = await request(app).get(PUBLIC_TABLES)
            expect(listed.body.find((t: { id: string }) => t.id === table.id).status).toBe('ocupada')
        })

        it('should return 404 when selecting a non-existent table', async () => {
            const response = await request(app).post(`${PUBLIC_TABLES}/non-existent/select`)
            expect(response.status).toBe(404)
            expect(response.body.error).toBe('TableNotFoundError')
        })
    })
})
