import { randomInt } from 'crypto'

export const VALID_RESERVATION_STATUSES = ['pendiente', 'utilizada'] as const

export type ReservationStatusType = typeof VALID_RESERVATION_STATUSES[number]

export const DEFAULT_RESERVATION_STATUS: ReservationStatusType = 'pendiente'

export const RESERVATION_CODE_PATTERN = /^RT-\d{4}$/

export interface Reservation {
    id: string
    restaurantId: string
    tableId: string
    code: string
    guests: number
    status: ReservationStatusType
    createdAt: string
    updatedAt: string
}

export function generateReservationCode(): string {
    return `RT-${String(randomInt(0, 10000)).padStart(4, '0')}`
}
