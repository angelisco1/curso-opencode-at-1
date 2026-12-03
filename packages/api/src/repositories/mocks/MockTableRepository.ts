import type { TableRepository } from '@repositories/table.repository.js'
import type { Table, TableStatusType } from '@models/table.model.js'

export class MockTableRepository implements TableRepository {
    tables: Map<string, Table> = new Map()

    async create(table: Table): Promise<void> {
        this.tables.set(table.id, table)
    }

    async findById(id: string): Promise<Table | null> {
        return this.tables.get(id) || null
    }

    async findByRestaurant(restaurantId: string): Promise<Table[]> {
        return Array.from(this.tables.values())
            .filter(t => t.restaurantId === restaurantId)
            .sort((a, b) => a.number - b.number)
    }

    async findByRestaurantAndNumber(restaurantId: string, number: number): Promise<Table | null> {
        return Array.from(this.tables.values())
            .find(t => t.restaurantId === restaurantId && t.number === number) || null
    }

    async update(table: Table): Promise<void> {
        this.tables.set(table.id, table)
    }

    async updateStatus(id: string, status: TableStatusType): Promise<void> {
        const existing = this.tables.get(id)
        if (existing) {
            this.tables.set(id, { ...existing, status })
        }
    }

    async delete(id: string): Promise<void> {
        this.tables.delete(id)
    }
}
