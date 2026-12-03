import { randomUUID } from 'crypto'
import type { Table } from '@models/table.model.js'
import { normalizeTableStatus } from '@models/table.model.js'
import type { TableRepository } from '@repositories/table.repository.js'
import {
    RestaurantIdRequiredError,
    TableNotFoundError,
    InvalidTableCapacityError,
    TableNumberDuplicatedError
} from '@errors/DomainErrors.js'

export interface CreateTableRequest {
    restaurantId: string
    number: number
    description: string | null
    capacity: number
}

export interface UpdateTableRequest {
    number: number
    description: string | null
    capacity: number
}

export class TableService {
    constructor(private readonly tableRepository: TableRepository) {}

    async list(restaurantId: string): Promise<Table[]> {
        return this.tableRepository.findByRestaurant(restaurantId)
    }

    async getById(tableId: string): Promise<Table> {
        const table = await this.tableRepository.findById(tableId)
        if (!table) {
            throw new TableNotFoundError()
        }
        return table
    }

    async create(request: CreateTableRequest): Promise<Table> {
        if (!request.restaurantId || request.restaurantId.trim() === '') {
            throw new RestaurantIdRequiredError()
        }
        this.validateCapacity(request.capacity)
        await this.ensureNumberIsAvailable(request.restaurantId, request.number)

        const now = new Date().toISOString()
        const table: Table = {
            id: randomUUID(),
            restaurantId: request.restaurantId,
            number: request.number,
            description: request.description ?? null,
            capacity: request.capacity,
            status: 'libre',
            createdAt: now,
            updatedAt: now
        }

        await this.tableRepository.create(table)
        return table
    }

    async update(tableId: string, request: UpdateTableRequest): Promise<Table> {
        const existing = await this.getById(tableId)
        this.validateCapacity(request.capacity)
        await this.ensureNumberIsAvailable(existing.restaurantId, request.number, tableId)

        const updated: Table = {
            ...existing,
            number: request.number,
            description: request.description ?? null,
            capacity: request.capacity,
            updatedAt: new Date().toISOString()
        }

        await this.tableRepository.update(updated)
        return updated
    }

    async delete(tableId: string): Promise<void> {
        const existing = await this.tableRepository.findById(tableId)
        if (!existing) {
            throw new TableNotFoundError()
        }
        await this.tableRepository.delete(tableId)
    }

    async changeStatus(tableId: string, status: string): Promise<Table> {
        const normalizedStatus = normalizeTableStatus(status)

        const existing = await this.tableRepository.findById(tableId)
        if (!existing) {
            throw new TableNotFoundError()
        }

        await this.tableRepository.updateStatus(tableId, normalizedStatus)

        return {
            ...existing,
            status: normalizedStatus,
            updatedAt: new Date().toISOString()
        }
    }

    private validateCapacity(capacity: number): void {
        if (typeof capacity !== 'number' || !Number.isInteger(capacity) || capacity <= 0) {
            throw new InvalidTableCapacityError(`Table capacity must be a positive integer, received: ${capacity}`)
        }
    }

    private async ensureNumberIsAvailable(restaurantId: string, number: number, exceptTableId?: string): Promise<void> {
        const duplicated = await this.tableRepository.findByRestaurantAndNumber(restaurantId, number)
        if (duplicated && duplicated.id !== exceptTableId) {
            throw new TableNumberDuplicatedError()
        }
    }
}
