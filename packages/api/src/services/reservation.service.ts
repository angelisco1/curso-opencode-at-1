import { randomUUID } from 'crypto'
import type { Table } from '@models/table.model.js'
import type { Reservation } from '@models/reservation.model.js'
import { generateReservationCode, DEFAULT_RESERVATION_STATUS, RESERVATION_CODE_PATTERN } from '@models/reservation.model.js'
import type { TableRepository } from '@repositories/table.repository.js'
import type { ReservationRepository } from '@repositories/reservation.repository.js'
import {
    RestaurantIdRequiredError,
    TableNotFoundError,
    InvalidTableCapacityError,
    ReservationNotFoundError,
    InvalidReservationCodeError
} from '@errors/DomainErrors.js'

export interface CreateReservationRequest {
    restaurantId: string
    tableId: string
    guests: number
}

const MAX_CODE_ATTEMPTS = 10

export class ReservationService {
    constructor(
        private readonly reservationRepository: ReservationRepository,
        private readonly tableRepository: TableRepository,
        private readonly generateCode: () => string = generateReservationCode
    ) {}

    async create(request: CreateReservationRequest): Promise<Reservation> {
        if (!request.restaurantId || request.restaurantId.trim() === '') {
            throw new RestaurantIdRequiredError()
        }
        if (typeof request.guests !== 'number' || !Number.isInteger(request.guests) || request.guests <= 0) {
            throw new InvalidTableCapacityError(`Reservation guests must be a positive integer, received: ${request.guests}`)
        }

        const table = await this.tableRepository.findById(request.tableId)
        if (!table || table.restaurantId !== request.restaurantId) {
            throw new TableNotFoundError()
        }
        if (table.capacity < request.guests) {
            throw new InvalidTableCapacityError(`Table capacity (${table.capacity}) is not enough for ${request.guests} guests`)
        }

        const reservation = await this.createWithUniqueCode(request)
        await this.tableRepository.updateStatus(table.id, 'reservada')
        return reservation
    }

    async list(restaurantId: string): Promise<Reservation[]> {
        return this.reservationRepository.findByRestaurant(restaurantId)
    }

    async validateCode(restaurantId: string, code: string): Promise<Table> {
        if (typeof code !== 'string' || !RESERVATION_CODE_PATTERN.test(code.trim())) {
            throw new InvalidReservationCodeError(`Invalid reservation code: ${code}. Expected format RT-XXXX`)
        }

        const reservation = await this.reservationRepository.findByCode(restaurantId, code.trim())
        if (!reservation) {
            throw new ReservationNotFoundError()
        }
        if (reservation.status !== 'pendiente') {
            throw new InvalidReservationCodeError('Reservation code has already been used')
        }

        await this.reservationRepository.markUsed(reservation.id)

        const table = await this.tableRepository.findById(reservation.tableId)
        if (!table) {
            throw new TableNotFoundError()
        }
        // La mesa sigue `reservada`: pasa a `ocupada` cuando el cliente confirma
        // su elección y pasa a la carta (POST .../tables/:tableId/select).
        return table
    }

    private async createWithUniqueCode(request: CreateReservationRequest): Promise<Reservation> {
        for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt++) {
            const code = this.generateCode()

            const takenInRestaurant = await this.reservationRepository.findByCode(request.restaurantId, code)
            if (takenInRestaurant) {
                continue
            }

            const now = new Date().toISOString()
            const reservation: Reservation = {
                id: randomUUID(),
                restaurantId: request.restaurantId,
                tableId: request.tableId,
                code,
                guests: request.guests,
                status: DEFAULT_RESERVATION_STATUS,
                createdAt: now,
                updatedAt: now
            }

            try {
                await this.reservationRepository.create(reservation)
                return reservation
            } catch (error) {
                // El código es UNIQUE en toda la tabla: si lo tomó otro restaurante
                // entre la comprobación y la inserción, se reintenta con otro.
                if (error instanceof InvalidReservationCodeError) {
                    continue
                }
                throw error
            }
        }

        throw new InvalidReservationCodeError('Could not generate a unique reservation code')
    }
}
