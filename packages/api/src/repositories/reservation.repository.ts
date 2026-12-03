import { Database } from '@config/database.js'
import type { Reservation, ReservationStatusType } from '@models/reservation.model.js'
import { InvalidReservationCodeError } from '@errors/DomainErrors.js'

interface ReservationRow {
    id: string
    restaurantId: string
    tableId: string
    code: string
    guests: number
    status: string
    createdAt: string
    updatedAt: string
}

const SELECT_RESERVATION = `
    SELECT id, restaurant_id as restaurantId, table_id as tableId, code, guests, status, created_at as createdAt, updated_at as updatedAt
    FROM reservations
`

export interface ReservationRepository {
    create(reservation: Reservation): Promise<void>
    findById(id: string): Promise<Reservation | null>
    findByCode(restaurantId: string, code: string): Promise<Reservation | null>
    findByRestaurant(restaurantId: string): Promise<Reservation[]>
    markUsed(id: string): Promise<void>
}

export class SqliteReservationRepository implements ReservationRepository {
    constructor(private db: Database) {}

    async create(reservation: Reservation): Promise<void> {
        try {
            await this.db.run(
                'INSERT INTO reservations (id, restaurant_id, table_id, code, guests, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [reservation.id, reservation.restaurantId, reservation.tableId, reservation.code, reservation.guests, reservation.status, reservation.createdAt, reservation.updatedAt]
            )
        } catch (error) {
            if (
                error instanceof Error &&
                'code' in error && error.code === 'SQLITE_CONSTRAINT' &&
                error.message.includes('reservations.code')
            ) {
                throw new InvalidReservationCodeError('Reservation code is already in use')
            }
            throw error
        }
    }

    async findById(id: string): Promise<Reservation | null> {
        const row = await this.db.get<ReservationRow>(`${SELECT_RESERVATION} WHERE id = ?`, [id])
        if (!row) return null
        return this.mapToReservation(row)
    }

    async findByCode(restaurantId: string, code: string): Promise<Reservation | null> {
        const row = await this.db.get<ReservationRow>(`${SELECT_RESERVATION} WHERE restaurant_id = ? AND code = ?`, [restaurantId, code])
        if (!row) return null
        return this.mapToReservation(row)
    }

    async findByRestaurant(restaurantId: string): Promise<Reservation[]> {
        const rows = await this.db.all<ReservationRow>(`${SELECT_RESERVATION} WHERE restaurant_id = ? ORDER BY created_at DESC`, [restaurantId])
        return rows.map(row => this.mapToReservation(row))
    }

    async markUsed(id: string): Promise<void> {
        await this.db.run(
            "UPDATE reservations SET status = 'utilizada', updated_at = ? WHERE id = ?",
            [new Date().toISOString(), id]
        )
    }

    private mapToReservation(row: ReservationRow): Reservation {
        return {
            id: row.id,
            restaurantId: row.restaurantId,
            tableId: row.tableId,
            code: row.code,
            guests: row.guests,
            status: row.status as ReservationStatusType,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt
        }
    }
}
