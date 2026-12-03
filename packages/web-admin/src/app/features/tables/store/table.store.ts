import { Injectable, inject, signal, computed } from '@angular/core'
import { firstValueFrom } from 'rxjs'
import { TableService } from '../services/table.service'
import type { Table, CreateTableDto, TableStatus } from '../models/table.model'

@Injectable({ providedIn: 'root' })
export class TableStore {
  private readonly service = inject(TableService)

  private readonly _tables = signal<Table[]>([])
  private readonly _loading = signal(false)
  private readonly _error = signal<string | null>(null)
  private _currentRestaurantId: string | null = null

  readonly tables = this._tables.asReadonly()
  readonly loading = this._loading.asReadonly()
  readonly error = this._error.asReadonly()
  readonly totalCount = computed(() => this._tables().length)

  async loadByRestaurant(restaurantId: string): Promise<void> {
    const changed = this._currentRestaurantId !== restaurantId
    this._currentRestaurantId = restaurantId
    if (changed) {
      this._tables.set([])
    }
    this._loading.set(true)
    this._error.set(null)
    try {
      const data = await firstValueFrom(this.service.getAll(restaurantId))
      if (this._currentRestaurantId !== restaurantId) return
      this._tables.set(data)
    } catch {
      if (this._currentRestaurantId !== restaurantId) return
      this._error.set('No se pudieron cargar las mesas.')
    } finally {
      if (this._currentRestaurantId === restaurantId) {
        this._loading.set(false)
      }
    }
  }

  async loadOne(restaurantId: string, id: string): Promise<void> {
    this._loading.set(true)
    this._error.set(null)
    try {
      const table = await firstValueFrom(this.service.getById(restaurantId, id))
      this._tables.update(list => {
        const exists = list.find(t => t.id === id)
        return exists ? list.map(t => t.id === id ? table : t) : [...list, table]
      })
    } catch {
      this._error.set('No se pudo cargar la mesa.')
    } finally {
      this._loading.set(false)
    }
  }

  async create(restaurantId: string, dto: CreateTableDto): Promise<void> {
    const table = await firstValueFrom(this.service.create(restaurantId, dto))
    this._tables.update(list => [...list, table].sort((a, b) => a.number - b.number))
  }

  async update(restaurantId: string, id: string, dto: CreateTableDto): Promise<void> {
    const updated = await firstValueFrom(this.service.update(restaurantId, id, dto))
    this._tables.update(list => list.map(t => t.id === id ? updated : t).sort((a, b) => a.number - b.number))
  }

  async delete(restaurantId: string, id: string): Promise<void> {
    await firstValueFrom(this.service.delete(restaurantId, id))
    this._tables.update(list => list.filter(t => t.id !== id))
  }

  async changeStatus(restaurantId: string, id: string, status: TableStatus): Promise<void> {
    const updated = await firstValueFrom(this.service.changeStatus(restaurantId, id, status))
    this._tables.update(list => list.map(t => t.id === id ? updated : t))
  }

  getById(id: string): Table | undefined {
    return this._tables().find(t => t.id === id)
  }
}
