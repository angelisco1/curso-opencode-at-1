import type { ReservationRepository } from '@repositories/reservation.repository.js'
import type { Reservation, ReservationStatusType } from '@models/reservation.model.js'
import { InvalidReservationCodeError } from '@errors/DomainErrors.js'

export class MockReservationRepository implements ReservationRepository {
    reservations: Map<string, Reservation> = new Map()

    async create(reservation: Reservation): Promise<void> {
        if (await this.findByCodeAnywhere(reservation.code)) {
            throw new InvalidReservationCodeError('Reservation code is already in use')
        }
        this.reservations.set(reservation.id, reservation)
    }

    async findById(id: string): Promise<Reservation | null> {
        return this.reservations.get(id) || null
    }

    async findByCode(restaurantId: string, code: string): Promise<Reservation | null> {
        return Array.from(this.reservations.values())
            .find(r => r.restaurantId === restaurantId && r.code === code) || null
    }

    async findByRestaurant(restaurantId: string): Promise<Reservation[]> {
        return Array.from(this.reservations.values()).filter(r => r.restaurantId === restaurantId)
    }

    async markUsed(id: string): Promise<void> {
        const existing = this.reservations.get(id)
        if (existing) {
            this.reservations.set(id, { ...existing, status: 'utilizada' as ReservationStatusType })
        }
    }

    private async findByCodeAnywhere(code: string): Promise<Reservation | null> {
        return Array.from(this.reservations.values()).find(r => r.code === code) || null
    }
}
