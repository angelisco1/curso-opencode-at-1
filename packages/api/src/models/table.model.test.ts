import { describe, it, expect } from 'vitest'
import { normalizeTableStatus, isTableAvailableFor } from './table.model.js'
import type { Table } from './table.model.js'
import { InvalidTableStatusError } from '@errors/DomainErrors.js'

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

describe('normalizeTableStatus', () => {
    it('should accept the three valid statuses', () => {
        expect(normalizeTableStatus('libre')).toBe('libre')
        expect(normalizeTableStatus('ocupada')).toBe('ocupada')
        expect(normalizeTableStatus('reservada')).toBe('reservada')
    })

    it('should normalize to lowercase and trim whitespace', () => {
        expect(normalizeTableStatus('  Ocupada ')).toBe('ocupada')
    })

    it('should throw InvalidTableStatusError for an invalid status', () => {
        expect(() => normalizeTableStatus('invalid-status')).toThrow(InvalidTableStatusError)
    })

    it('should throw InvalidTableStatusError for an empty status', () => {
        expect(() => normalizeTableStatus('')).toThrow(InvalidTableStatusError)
    })
})

describe('isTableAvailableFor', () => {
    it('should return true when capacity equals guests', () => {
        expect(isTableAvailableFor(buildTable({ capacity: 4 }), 4)).toBe(true)
    })

    it('should return true when capacity is greater than guests', () => {
        expect(isTableAvailableFor(buildTable({ capacity: 6 }), 4)).toBe(true)
    })

    it('should return false when capacity is less than guests', () => {
        expect(isTableAvailableFor(buildTable({ capacity: 2 }), 4)).toBe(false)
    })

    it('should return false when the table is ocupada', () => {
        expect(isTableAvailableFor(buildTable({ status: 'ocupada', capacity: 8 }), 4)).toBe(false)
    })

    it('should return false when the table is reservada', () => {
        expect(isTableAvailableFor(buildTable({ status: 'reservada', capacity: 8 }), 4)).toBe(false)
    })
})
