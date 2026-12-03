import { describe, it, expect, beforeEach } from 'vitest'
import { TableService } from './table.service.js'
import { MockTableRepository } from '@repositories/mocks/MockTableRepository.js'
import {
    RestaurantIdRequiredError,
    TableNotFoundError,
    InvalidTableCapacityError,
    InvalidTableStatusError,
    TableNumberDuplicatedError
} from '@errors/DomainErrors.js'

describe('TableService', () => {
    let repo: MockTableRepository
    let service: TableService

    const validInput = {
        restaurantId: 'rest-1',
        number: 1,
        description: 'Mesa junto a la ventana',
        capacity: 4
    }

    beforeEach(() => {
        repo = new MockTableRepository()
        service = new TableService(repo)
    })

    describe('create', () => {
        it('should create a table with initial status libre', async () => {
            const result = await service.create(validInput)

            expect(result.id).toBeDefined()
            expect(result).toMatchObject({
                restaurantId: 'rest-1',
                number: 1,
                description: 'Mesa junto a la ventana',
                capacity: 4,
                status: 'libre'
            })
            expect(result.createdAt).toBe(result.updatedAt)

            const saved = await repo.findById(result.id)
            expect(saved).not.toBeNull()
        })

        it('should accept a table without description', async () => {
            const result = await service.create({ ...validInput, description: null })
            expect(result.description).toBeNull()
        })

        it('should throw InvalidTableCapacityError for capacity 0', async () => {
            await expect(service.create({ ...validInput, capacity: 0 }))
                .rejects.toThrow(InvalidTableCapacityError)
        })

        it('should throw InvalidTableCapacityError for negative capacity', async () => {
            await expect(service.create({ ...validInput, capacity: -2 }))
                .rejects.toThrow(InvalidTableCapacityError)
        })

        it('should throw InvalidTableCapacityError for a non-integer capacity', async () => {
            await expect(service.create({ ...validInput, capacity: 2.5 }))
                .rejects.toThrow(InvalidTableCapacityError)
        })

        it('should throw InvalidTableCapacityError when capacity is missing', async () => {
            await expect(service.create({ ...validInput, capacity: undefined as unknown as number }))
                .rejects.toThrow(InvalidTableCapacityError)
        })

        it('should throw TableNumberDuplicatedError when the number already exists in the same restaurant', async () => {
            await service.create(validInput)

            await expect(service.create({ ...validInput, description: 'Otra mesa' }))
                .rejects.toThrow(TableNumberDuplicatedError)
        })

        it('should allow the same number in a different restaurant', async () => {
            await service.create(validInput)

            const result = await service.create({ ...validInput, restaurantId: 'rest-2' })
            expect(result.restaurantId).toBe('rest-2')
            expect(await repo.findByRestaurant('rest-2')).toHaveLength(1)
        })

        it('should throw RestaurantIdRequiredError for an empty restaurantId', async () => {
            await expect(service.create({ ...validInput, restaurantId: '' }))
                .rejects.toThrow(RestaurantIdRequiredError)
        })
    })

    describe('list / getById', () => {
        it('should list the tables of a restaurant ordered by number', async () => {
            await service.create({ ...validInput, number: 3 })
            await service.create({ ...validInput, number: 1 })
            await service.create({ ...validInput, number: 2 })
            await service.create({ ...validInput, number: 10, restaurantId: 'rest-2' })

            const tables = await service.list('rest-1')
            expect(tables.map(t => t.number)).toEqual([1, 2, 3])
        })

        it('should get a table by id', async () => {
            const created = await service.create(validInput)

            const result = await service.getById(created.id)
            expect(result.id).toBe(created.id)
        })

        it('should throw TableNotFoundError for a non-existent id', async () => {
            await expect(service.getById('non-existent'))
                .rejects.toThrow(TableNotFoundError)
        })
    })

    describe('update', () => {
        it('should update an existing table keeping its status', async () => {
            const created = await service.create(validInput)
            await service.changeStatus(created.id, 'ocupada')

            const result = await service.update(created.id, {
                number: 7,
                description: 'Mesa reformada',
                capacity: 6
            })

            expect(result).toMatchObject({ id: created.id, number: 7, description: 'Mesa reformada', capacity: 6, status: 'ocupada' })
            expect((await repo.findById(created.id))?.capacity).toBe(6)
        })

        it('should allow keeping its own number', async () => {
            const created = await service.create(validInput)

            const result = await service.update(created.id, { number: 1, description: null, capacity: 2 })
            expect(result.number).toBe(1)
        })

        it('should throw TableNotFoundError for a non-existent id', async () => {
            await expect(service.update('non-existent', { number: 1, description: null, capacity: 2 }))
                .rejects.toThrow(TableNotFoundError)
        })

        it('should throw InvalidTableCapacityError for capacity 0', async () => {
            const created = await service.create(validInput)

            await expect(service.update(created.id, { number: 1, description: null, capacity: 0 }))
                .rejects.toThrow(InvalidTableCapacityError)
        })

        it('should throw TableNumberDuplicatedError when changing to a number used by another table', async () => {
            await service.create(validInput)
            const other = await service.create({ ...validInput, number: 2 })

            await expect(service.update(other.id, { number: 1, description: null, capacity: 2 }))
                .rejects.toThrow(TableNumberDuplicatedError)
        })
    })

    describe('delete', () => {
        it('should delete an existing table', async () => {
            const created = await service.create(validInput)

            await service.delete(created.id)

            expect(await repo.findById(created.id)).toBeNull()
        })

        it('should throw TableNotFoundError for a non-existent id', async () => {
            await expect(service.delete('non-existent'))
                .rejects.toThrow(TableNotFoundError)
        })
    })

    describe('changeStatus', () => {
        it('should change the status to a valid one', async () => {
            const created = await service.create(validInput)

            const result = await service.changeStatus(created.id, 'ocupada')
            expect(result.status).toBe('ocupada')
            expect((await repo.findById(created.id))?.status).toBe('ocupada')
        })

        it('should accept reservada and libre', async () => {
            const created = await service.create(validInput)

            await service.changeStatus(created.id, 'reservada')
            expect((await repo.findById(created.id))?.status).toBe('reservada')

            await service.changeStatus(created.id, 'libre')
            expect((await repo.findById(created.id))?.status).toBe('libre')
        })

        it('should normalize the status before saving it', async () => {
            const created = await service.create(validInput)

            const result = await service.changeStatus(created.id, '  Reservada ')
            expect(result.status).toBe('reservada')
        })

        it('should throw InvalidTableStatusError for an invalid status', async () => {
            const created = await service.create(validInput)

            await expect(service.changeStatus(created.id, 'invalid-status'))
                .rejects.toThrow(InvalidTableStatusError)
            expect((await repo.findById(created.id))?.status).toBe('libre')
        })

        it('should throw InvalidTableStatusError for an empty status', async () => {
            const created = await service.create(validInput)

            await expect(service.changeStatus(created.id, ''))
                .rejects.toThrow(InvalidTableStatusError)
        })

        it('should throw TableNotFoundError for a non-existent table', async () => {
            await expect(service.changeStatus('non-existent', 'ocupada'))
                .rejects.toThrow(TableNotFoundError)
        })
    })
})
