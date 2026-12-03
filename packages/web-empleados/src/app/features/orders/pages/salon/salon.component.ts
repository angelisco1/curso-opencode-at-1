import { Component, computed, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthStore } from '@resttek/web-shared';
import { OrderStore } from '../../store/order.store';
import { TableStore } from '../../../tables/store/table.store';
import { ReservationStore } from '../../../tables/store/reservation.store';
import { Table, TableStatus } from '../../../tables/models/table.model';

@Component({
  selector: 'app-salon',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './salon.component.html',
  styleUrl: './salon.component.css'
})
export class SalonComponent implements OnInit, OnDestroy {
  private readonly authStore = inject(AuthStore);
  readonly orderStore = inject(OrderStore);
  readonly tableStore = inject(TableStore);
  readonly reservationStore = inject(ReservationStore);

  readonly restaurantId = this.authStore.user()?.restaurantId ?? null;

  readonly selectedTableId = signal<string | null>(null);
  readonly selectedTable = computed(() =>
    this.tableStore.tables().find(table => table.id === this.selectedTableId()) ?? null
  );

  readonly statusOptions = computed<{ status: TableStatus; label: string }[]>(() => {
    const table = this.selectedTable();
    if (!table) {
      return [];
    }
    if (table.status === 'libre') {
      return [{ status: 'ocupada', label: 'Marcar como ocupada' }];
    }
    return [{ status: 'libre', label: 'Liberar mesa' }];
  });

  readonly freeTables = computed(() =>
    this.tableStore.tables().filter(table => table.status === 'libre')
  );

  readonly reservationTableId = signal('');
  readonly reservationGuests = signal(2);
  readonly selectedFreeTable = computed(() =>
    this.freeTables().find(table => table.id === this.reservationTableId()) ?? null
  );

  readonly guestsExceedCapacity = computed(() => {
    const table = this.selectedFreeTable();
    return !!table && this.reservationGuests() > table.capacity;
  });

  get canCreateReservation(): boolean {
    return (
      !!this.restaurantId &&
      !!this.selectedFreeTable() &&
      this.reservationGuests() >= 1 &&
      !this.guestsExceedCapacity() &&
      !this.reservationStore.loading()
    );
  }

  ngOnInit(): void {
    if (this.restaurantId) {
      this.orderStore.startPolling(this.restaurantId);
      this.tableStore.loadAll(this.restaurantId);
    }
  }

  ngOnDestroy(): void {
    this.orderStore.stopPolling();
  }

  get readyOrders() {
    return this.orderStore.orders().map(order => ({
      ...order,
      items: order.items.filter(item => item.status === 'listo')
    })).filter(order => order.items.length > 0);
  }

  get occupiedTableOrders() {
    const occupiedIds = new Set(
      this.tableStore.tables()
        .filter(table => table.status === 'ocupada')
        .map(table => table.id)
    );
    return this.orderStore.orders()
      .filter(order => order.tableId !== null && occupiedIds.has(order.tableId));
  }

  tableNumber(tableId: string | null): string {
    const table = this.tableStore.tables().find(t => t.id === tableId);
    return table ? `Mesa ${table.number}` : `Mesa ${tableId ?? '—'}`;
  }

  selectTable(table: Table): void {
    this.selectedTableId.set(table.id);
  }

  closeStatusPanel(): void {
    this.selectedTableId.set(null);
  }

  changeStatus(status: TableStatus): void {
    const table = this.selectedTable();
    if (table) {
      this.tableStore.changeStatus(table.id, status);
    }
  }

  tileClass(table: Table): string {
    const classes = ['table-tile', `table-${table.status}`];
    if (this.selectedTableId() === table.id) {
      classes.push('table-selected');
    }
    return classes.join(' ');
  }

  createReservation(): void {
    const table = this.selectedFreeTable();
    if (!this.restaurantId || !table || !this.canCreateReservation) {
      return;
    }
    this.reservationStore.createReservation(
      this.restaurantId,
      table.id,
      this.reservationGuests()
    );
    this.reservationTableId.set('');
  }

  dismissReservationCode(): void {
    this.reservationStore.clear();
  }

  deliver(orderId: string, itemId: string): void {
    this.orderStore.updateItemStatus(orderId, itemId, 'entregado');
  }

  getStatusClass(status: string): string {
    return `badge badge-${status}`;
  }
}
