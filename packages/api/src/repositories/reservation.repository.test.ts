import { SqliteReservationRepository } from './reservation.repository.js'
import { Database } from '@config/database.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Reservation } from '@models/reservation.model.js'
import { DEFAULT_RESERVATION_STATUS } from '@models/reservation.model.js'
import { InvalidReservationCodeError } from '@errors/DomainErrors.js'

const buildReservation = (overrides: Partial<Reservation> = {}): Reservation => ({
    id: 'res-1',
    restaurantId: 'r1',
    tableId: 't1',
    code: 'RT-4821',
    guests: 4,
    status: DEFAULT_RESERVATION_STATUS,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides
})

describe('SqliteReservationRepository (Integration)', () => {
    let db: Database
    let repo: SqliteReservationRepository

    beforeAll(async () => {
        process.env.NODE_ENV = 'test'
        db = new Database()
        await db.initialize()
        repo = new SqliteReservationRepository(db)

        const now = new Date().toISOString()
        for (const id of ['r1', 'r2']) {
            await db.run(
                'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [id, 'La Trattoria', 'Calle Mayor 10', `info@${id}.com`, '+34 612345678', 'Carlos', 'García', now, now]
            )
        }
        for (const [id, restaurantId] of [['t1', 'r1'], ['t2', 'r2']] as const) {
            await db.run(
                'INSERT INTO tables (id, restaurant_id, number, description, capacity, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [id, restaurantId, 1, null, 4, 'libre', now, now]
            )
        }
    })

    afterAll(async () => {
        await db.close()
    })

    it('should create a reservation with status pendiente and find it by id', async () => {
        await repo.create(buildReservation({ id: 'res-1', code: 'RT-4821' }))

        const found = await repo.findById('res-1')
        expect(found).not.toBeNull()
        expect(found).toMatchObject({
            id: 'res-1',
            restaurantId: 'r1',
            tableId: 't1',
            code: 'RT-4821',
            guests: 4,
            status: 'pendiente'
        })
    })

    it('should return null for a non-existent id', async () => {
        const found = await repo.findById('non-existent')
        expect(found).toBeNull()
    })

    it('should find a reservation by restaurant and code', async () => {
        const found = await repo.findByCode('r1', 'RT-4821')
        expect(found?.id).toBe('res-1')
    })

    it('should return null for a non-existent code', async () => {
        const found = await repo.findByCode('r1', 'RT-0000')
        expect(found).toBeNull()
    })

    it('should not find a code that belongs to another restaurant', async () => {
        const found = await repo.findByCode('r2', 'RT-4821')
        expect(found).toBeNull()
    })

    it('should find reservations by restaurant', async () => {
        await repo.create(buildReservation({ id: 'res-2', code: 'RT-9999', guests: 2 }))
        await repo.create(buildReservation({ id: 'res-other', restaurantId: 'r2', tableId: 't2', code: 'RT-1111' }))

        const reservations = await repo.findByRestaurant('r1')
        expect(reservations.map(r => r.id).sort()).toEqual(['res-1', 'res-2'])
        expect(await repo.findByRestaurant('restaurant-without-reservations')).toEqual([])
    })

    it('should mark a reservation as used', async () => {
        const before = await repo.findById('res-1')
        expect(before?.status).toBe('pendiente')

        await repo.markUsed('res-1')

        const after = await repo.findById('res-1')
        expect(after?.status).toBe('utilizada')
        expect(after?.updatedAt).not.toBe(before?.updatedAt)
        expect(after?.code).toBe('RT-4821')
    })

    it('should reject a duplicated code with InvalidReservationCodeError', async () => {
        await expect(repo.create(buildReservation({ id: 'res-dup', code: 'RT-4821' })))
            .rejects.toThrow(InvalidReservationCodeError)
    })
})
