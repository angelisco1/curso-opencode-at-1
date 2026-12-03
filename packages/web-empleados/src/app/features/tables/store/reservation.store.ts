import { Injectable, computed, inject, signal } from '@angular/core';
import { Reservation } from '../models/reservation.model';
import { ReservationService } from '../services/reservation.service';
import { TableStore } from './table.store';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ReservationStore {
  private readonly reservationService = inject(ReservationService);
  private readonly tableStore = inject(TableStore);

  private readonly _lastReservation = signal<Reservation | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly lastReservation = this._lastReservation.asReadonly();
  readonly code = computed(() => this._lastReservation()?.code ?? null);
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  async createReservation(restaurantId: string, tableId: string, guests: number): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    this._lastReservation.set(null);
    try {
      const reservation = await firstValueFrom(
        this.reservationService.create(restaurantId, { tableId, guests })
      );
      this._lastReservation.set(reservation);
      this.tableStore.markReserved(tableId);
    } catch (err: any) {
      this._error.set(err.message || 'Error al crear la reserva');
    } finally {
      this._loading.set(false);
    }
  }

  clear(): void {
    this._lastReservation.set(null);
    this._error.set(null);
  }
}
