import { describe, it, expect, beforeEach } from 'vitest'
import { ReservationService } from './reservation.service.js'
import { MockReservationRepository } from '@repositories/mocks/MockReservationRepository.js'
import { MockTableRepository } from '@repositories/mocks/MockTableRepository.js'
import type { Table } from '@models/table.model.js'
import type { Reservation } from '@models/reservation.model.js'
import {
    RestaurantIdRequiredError,
    TableNotFoundError,
    InvalidTableCapacityError,
    ReservationNotFoundError,
    InvalidReservationCodeError
} from '@errors/DomainErrors.js'

const buildTable = (overrides: Partial<Table> = {}): Table => ({
    id: 'table-1',
    restaurantId: 'rest-1',
    number: 1,
    description: null,
    capacity: 4,
    status: 'libre',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides
})

describe('ReservationService', () => {
    let reservationRepo: MockReservationRepository
    let tableRepo: MockTableRepository
    let service: ReservationService
    let codes: string[]

    const validInput = { restaurantId: 'rest-1', tableId: 'table-1', guests: 4 }

    beforeEach(() => {
        reservationRepo = new MockReservationRepository()
        tableRepo = new MockTableRepository()
        codes = ['RT-4821']
        service = new ReservationService(reservationRepo, tableRepo, () => {
            const code = codes.shift()
            if (!code) throw new Error('No hay más códigos de prueba')
            return code
        })
        tableRepo.tables.set('table-1', buildTable())
    })

    describe('create', () => {
        it('should create a pendiente reservation with the generated code and set the table to reservada', async () => {
            const result = await service.create(validInput)

            expect(result).toMatchObject({
                restaurantId: 'rest-1',
                tableId: 'table-1',
                code: 'RT-4821',
                guests: 4,
                status: 'pendiente'
            })
            expect(result.id).toBeDefined()

            expect(await reservationRepo.findById(result.id)).not.toBeNull()
            expect((await tableRepo.findById('table-1'))?.status).toBe('reservada')
        })

        it('should accept as many guests as the table capacity', async () => {
            const result = await service.create({ ...validInput, guests: 4 })
            expect(result.guests).toBe(4)
        })

        it('should throw TableNotFoundError if the table does not exist', async () => {
            await expect(service.create({ ...validInput, tableId: 'non-existent' }))
                .rejects.toThrow(TableNotFoundError)
        })

        it('should throw TableNotFoundError if the table belongs to another restaurant', async () => {
            tableRepo.tables.set('table-1', buildTable({ restaurantId: 'rest-2' }))

            await expect(service.create(validInput))
                .rejects.toThrow(TableNotFoundError)
        })

        it('should throw InvalidTableCapacityError if the table capacity is less than the guests', async () => {
            await expect(service.create({ ...validInput, guests: 5 }))
                .rejects.toThrow(InvalidTableCapacityError)
        })

        it('should throw InvalidTableCapacityError for zero guests', async () => {
            await expect(service.create({ ...validInput, guests: 0 }))
                .rejects.toThrow(InvalidTableCapacityError)
        })

        it('should throw RestaurantIdRequiredError for an empty restaurantId', async () => {
            await expect(service.create({ ...validInput, restaurantId: '' }))
                .rejects.toThrow(RestaurantIdRequiredError)
        })

        it('should not create a reservation nor change the table when validation fails', async () => {
            await expect(service.create({ ...validInput, guests: 5 }))
                .rejects.toThrow(InvalidTableCapacityError)

            expect(await reservationRepo.findByRestaurant('rest-1')).toEqual([])
            expect((await tableRepo.findById('table-1'))?.status).toBe('libre')
        })

        it('should retry with a new code when the generated code already exists in the restaurant', async () => {
            codes = ['RT-1111', 'RT-2222']
            await reservationRepo.create({
                id: 'existing',
                restaurantId: 'rest-1',
                tableId: 'table-1',
                code: 'RT-1111',
                guests: 2,
                status: 'pendiente',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            })

            const result = await service.create(validInput)

            expect(result.code).toBe('RT-2222')
            expect(await reservationRepo.findByRestaurant('rest-1')).toHaveLength(2)
        })

        it('should retry with a new code when the code is taken by another restaurant', async () => {
            codes = ['RT-1111', 'RT-2222']
            await reservationRepo.create({
                id: 'existing-other',
                restaurantId: 'rest-2',
                tableId: 'table-1',
                code: 'RT-1111',
                guests: 2,
                status: 'pendiente',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            })

            const result = await service.create(validInput)

            expect(result.code).toBe('RT-2222')
        })

        it('should throw InvalidReservationCodeError when no unique code can be generated', async () => {
            codes = Array.from({ length: 10 }, () => 'RT-1111')
            await reservationRepo.create({
                id: 'existing',
                restaurantId: 'rest-1',
                tableId: 'table-1',
                code: 'RT-1111',
                guests: 2,
                status: 'pendiente',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            })

            await expect(service.create(validInput))
                .rejects.toThrow(InvalidReservationCodeError)

            expect(await reservationRepo.findByRestaurant('rest-1')).toHaveLength(1)
            expect((await tableRepo.findById('table-1'))?.status).toBe('libre')
        })
    })

    describe('list', () => {
        it('should list the reservations of a restaurant', async () => {
            await service.create(validInput)
            codes = ['RT-3333']
            await service.create({ ...validInput, guests: 2 })

            const reservations: Reservation[] = await service.list('rest-1')
            expect(reservations).toHaveLength(2)
            expect(reservations.map(r => r.code).sort()).toEqual(['RT-3333', 'RT-4821'])

            expect(await service.list('rest-2')).toEqual([])
        })
    })

    describe('validateCode', () => {
        beforeEach(async () => {
            await service.create(validInput)
        })

        it('should mark the reservation as used and return the assigned table without changing its status', async () => {
            const reservation = (await reservationRepo.findByCode('rest-1', 'RT-4821'))!

            const table = await service.validateCode('rest-1', 'RT-4821')

            expect(table.id).toBe('table-1')
            expect(table.status).toBe('reservada')
            expect((await tableRepo.findById('table-1'))?.status).toBe('reservada')
            expect((await reservationRepo.findById(reservation.id))?.status).toBe('utilizada')
        })

        it('should throw ReservationNotFoundError when the code does not exist', async () => {
            await expect(service.validateCode('rest-1', 'RT-0000'))
                .rejects.toThrow(ReservationNotFoundError)
        })

        it('should throw ReservationNotFoundError when the code belongs to another restaurant', async () => {
            await expect(service.validateCode('rest-2', 'RT-4821'))
                .rejects.toThrow(ReservationNotFoundError)
        })

        it('should throw InvalidReservationCodeError when the reservation was already used', async () => {
            await service.validateCode('rest-1', 'RT-4821')

            await expect(service.validateCode('rest-1', 'RT-4821'))
                .rejects.toThrow(InvalidReservationCodeError)
        })

        it('should fail the second time when the same code is validated twice', async () => {
            const first = await service.validateCode('rest-1', 'RT-4821')
            expect(first.id).toBe('table-1')

            await expect(service.validateCode('rest-1', 'RT-4821'))
                .rejects.toThrow(InvalidReservationCodeError)

            const reservation = (await reservationRepo.findByCode('rest-1', 'RT-4821'))!
            expect((await reservationRepo.findById(reservation.id))?.status).toBe('utilizada')
            expect((await tableRepo.findById('table-1'))?.status).toBe('reservada')
        })

        it('should throw InvalidReservationCodeError for a malformed code', async () => {
            await expect(service.validateCode('rest-1', 'no-es-un-codigo'))
                .rejects.toThrow(InvalidReservationCodeError)
            await expect(service.validateCode('rest-1', 'RT-123'))
                .rejects.toThrow(InvalidReservationCodeError)
        })

        it('should not mark the reservation as used when the code is malformed', async () => {
            await expect(service.validateCode('rest-1', 'RT-482')).rejects.toThrow(InvalidReservationCodeError)

            const reservation = (await reservationRepo.findByCode('rest-1', 'RT-4821'))!
            expect((await reservationRepo.findById(reservation.id))?.status).toBe('pendiente')
        })
    })
})
