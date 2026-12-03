import { describe, it, expect } from 'vitest'
import {
    generateReservationCode,
    DEFAULT_RESERVATION_STATUS,
    VALID_RESERVATION_STATUSES
} from './reservation.model.js'
import { ReservationNotFoundError, InvalidReservationCodeError } from '@errors/DomainErrors.js'
import { AppError } from '@errors/AppError.js'

describe('generateReservationCode', () => {
    it('should generate a code with the format RT-XXXX', () => {
        expect(generateReservationCode()).toMatch(/^RT-\d{4}$/)
    })

    it('should always generate four digits, including leading zeros', () => {
        for (let i = 0; i < 300; i++) {
            const code = generateReservationCode()
            expect(code).toMatch(/^RT-\d{4}$/)
            expect(code).toHaveLength(7)
        }
    })

    it('should generate different codes over time', () => {
        const codes = new Set(Array.from({ length: 50 }, () => generateReservationCode()))
        expect(codes.size).toBeGreaterThan(1)
    })
})

describe('Reservation default status', () => {
    it('should be pendiente', () => {
        expect(DEFAULT_RESERVATION_STATUS).toBe('pendiente')
    })

    it('should be one of the valid reservation statuses', () => {
        expect(VALID_RESERVATION_STATUSES).toContain(DEFAULT_RESERVATION_STATUS)
        expect(VALID_RESERVATION_STATUSES).toEqual(['pendiente', 'utilizada'])
    })
})

describe('Reservation errors', () => {
    it('should be domain errors', () => {
        expect(new ReservationNotFoundError()).toBeInstanceOf(AppError)
        expect(new InvalidReservationCodeError()).toBeInstanceOf(AppError)
    })
})
