import { SqliteTableRepository } from './table.repository.js'
import { Database } from '@config/database.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Table } from '@models/table.model.js'
import { TableNumberDuplicatedError } from '@errors/DomainErrors.js'

const insertRestaurant = (db: Database, id: string) => db.run(
    'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, 'La Trattoria', 'Calle Mayor 10', 'info@trattoria.com', '+34 612345678', 'Carlos', 'García', new Date().toISOString(), new Date().toISOString()]
)

const insertTable = (db: Database, id: string, restaurantId: string, number: number, capacity = 4) => db.run(
    'INSERT INTO tables (id, restaurant_id, number, description, capacity, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, restaurantId, number, 'Mesa junto a la ventana', capacity, 'libre', new Date().toISOString(), new Date().toISOString()]
)

describe('tables and reservations schema (migration)', () => {
    let db: Database

    beforeAll(async () => {
        process.env.NODE_ENV = 'test'
        db = new Database()
        await db.initialize()
        await insertRestaurant(db, 'r1')
        await insertRestaurant(db, 'r2')
    })

    afterAll(async () => {
        await db.close()
    })

    it('should create the tables table and allow inserting and reading a table', async () => {
        await insertTable(db, 't1', 'r1', 1, 4)

        const row = await db.get<{ id: string, restaurant_id: string, number: number, capacity: number, status: string }>(
            'SELECT id, restaurant_id, number, capacity, status FROM tables WHERE id = ?',
            ['t1']
        )
        expect(row).toMatchObject({ id: 't1', restaurant_id: 'r1', number: 1, capacity: 4, status: 'libre' })
    })

    it('should reject a duplicated number within the same restaurant', async () => {
        await expect(insertTable(db, 't1-dup', 'r1', 1, 2))
            .rejects.toThrow()
    })

    it('should allow the same number in a different restaurant', async () => {
        await insertTable(db, 't2', 'r2', 1, 2)

        const row = await db.get<{ id: string }>('SELECT id FROM tables WHERE id = ?', ['t2'])
        expect(row?.id).toBe('t2')
    })

    it('should reject a table without an existing restaurant (foreign key)', async () => {
        await expect(insertTable(db, 't-orphan', 'non-existent-restaurant', 9))
            .rejects.toThrow()
    })

    it('should create the reservations table linked to its table', async () => {
        await db.run(
            'INSERT INTO reservations (id, restaurant_id, table_id, code, guests, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            ['res-1', 'r1', 't1', 'RT-4821', 4, 'pendiente', new Date().toISOString(), new Date().toISOString()]
        )

        const row = await db.get<{ id: string, table_id: string, code: string, guests: number, status: string }>(
            'SELECT id, table_id, code, guests, status FROM reservations WHERE id = ?',
            ['res-1']
        )
        expect(row).toMatchObject({ id: 'res-1', table_id: 't1', code: 'RT-4821', guests: 4, status: 'pendiente' })
    })

    it('should reject a duplicated reservation code', async () => {
        await expect(db.run(
            'INSERT INTO reservations (id, restaurant_id, table_id, code, guests, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            ['res-dup', 'r2', 't2', 'RT-4821', 2, 'pendiente', new Date().toISOString(), new Date().toISOString()]
        )).rejects.toThrow()
    })

    it('should reject a reservation without an existing table (foreign key)', async () => {
        await expect(db.run(
            'INSERT INTO reservations (id, restaurant_id, table_id, code, guests, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            ['res-orphan', 'r1', 'non-existent-table', 'RT-9999', 2, 'pendiente', new Date().toISOString(), new Date().toISOString()]
        )).rejects.toThrow()
    })
})

const buildTable = (overrides: Partial<Table> = {}): Table => ({
    id: 'table-1',
    restaurantId: 'r1',
    number: 1,
    description: null,
    capacity: 4,
    status: 'libre',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides
})

describe('SqliteTableRepository (Integration)', () => {
    let db: Database
    let repo: SqliteTableRepository

    beforeAll(async () => {
        process.env.NODE_ENV = 'test'
        db = new Database()
        await db.initialize()
        await insertRestaurant(db, 'r1')
        await insertRestaurant(db, 'r2')
        repo = new SqliteTableRepository(db)
    })

    afterAll(async () => {
        await db.close()
    })

    it('should create a table and find it by id', async () => {
        await repo.create(buildTable({ id: 't1', number: 1, description: 'Junto a la ventana', capacity: 4 }))

        const found = await repo.findById('t1')
        expect(found).not.toBeNull()
        expect(found).toMatchObject({
            id: 't1',
            restaurantId: 'r1',
            number: 1,
            description: 'Junto a la ventana',
            capacity: 4,
            status: 'libre'
        })
    })

    it('should return null for a non-existent id', async () => {
        const found = await repo.findById('non-existent')
        expect(found).toBeNull()
    })

    it('should find tables by restaurant ordered by number', async () => {
        await repo.create(buildTable({ id: 't3', number: 3 }))
        await repo.create(buildTable({ id: 't2', number: 2 }))
        await repo.create(buildTable({ id: 't-other', restaurantId: 'r2', number: 10 }))

        const tables = await repo.findByRestaurant('r1')
        expect(tables.map(t => t.number)).toEqual([1, 2, 3])
        expect(tables.every(t => t.restaurantId === 'r1')).toBe(true)
    })

    it('should return an empty array when the restaurant has no tables', async () => {
        const tables = await repo.findByRestaurant('restaurant-without-tables')
        expect(tables).toEqual([])
    })

    it('should find a table by restaurant and number', async () => {
        const found = await repo.findByRestaurantAndNumber('r1', 2)
        expect(found?.id).toBe('t2')

        const notFound = await repo.findByRestaurantAndNumber('r1', 99)
        expect(notFound).toBeNull()
    })

    it('should reject a duplicated number in the same restaurant', async () => {
        await expect(repo.create(buildTable({ id: 't-dup', number: 1 })))
            .rejects.toThrow(TableNumberDuplicatedError)
    })

    it('should allow the same number in a different restaurant', async () => {
        await repo.create(buildTable({ id: 't-r2-1', restaurantId: 'r2', number: 1 }))

        const found = await repo.findByRestaurantAndNumber('r2', 1)
        expect(found?.id).toBe('t-r2-1')
    })

    it('should update an existing table', async () => {
        const existing = await repo.findById('t1')
        await repo.update({
            ...existing!,
            description: 'Mesa reformada',
            capacity: 6
        })

        const found = await repo.findById('t1')
        expect(found?.description).toBe('Mesa reformada')
        expect(found?.capacity).toBe(6)
        expect(found?.number).toBe(1)
    })

    it('should persist the new status on updateStatus', async () => {
        await repo.updateStatus('t1', 'ocupada')
        expect((await repo.findById('t1'))?.status).toBe('ocupada')

        await repo.updateStatus('t1', 'reservada')
        expect((await repo.findById('t1'))?.status).toBe('reservada')

        await repo.updateStatus('t1', 'libre')
        expect((await repo.findById('t1'))?.status).toBe('libre')
    })

    it('should delete a table', async () => {
        await repo.delete('t3')

        const found = await repo.findById('t3')
        expect(found).toBeNull()
        expect((await repo.findByRestaurant('r1')).map(t => t.number)).toEqual([1, 2])
    })
})
