import { Injectable, inject, signal } from '@angular/core';
import { Table, TableStatus } from '../models/table.model';
import { TableService } from '../services/table.service';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class TableStore {
  private readonly tableService = inject(TableService);

  private readonly _tables = signal<Table[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  private restaurantId: string | null = null;

  readonly tables = this._tables.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  async loadAll(restaurantId: string): Promise<void> {
    this.restaurantId = restaurantId;
    this._loading.set(true);
    this._error.set(null);
    try {
      const tables = await firstValueFrom(this.tableService.getAll(restaurantId));
      this._tables.set(tables);
    } catch (err: any) {
      this._error.set(err.message || 'Error al cargar mesas');
    } finally {
      this._loading.set(false);
    }
  }

  async changeStatus(tableId: string, status: TableStatus): Promise<void> {
    if (!this.restaurantId) {
      this._error.set('No hay restaurante seleccionado');
      return;
    }
    this._error.set(null);
    try {
      const updated = await firstValueFrom(
        this.tableService.changeStatus(this.restaurantId, tableId, { status })
      );
      this._tables.update(tables =>
        tables.map(table => table.id === tableId ? updated : table)
      );
    } catch (err: any) {
      this._error.set(err.message || 'Error al cambiar el estado de la mesa');
    }
  }

  markReserved(tableId: string): void {
    this._tables.update(tables =>
      tables.map(table =>
        table.id === tableId ? { ...table, status: 'reservada' } : table
      )
    );
  }
}
