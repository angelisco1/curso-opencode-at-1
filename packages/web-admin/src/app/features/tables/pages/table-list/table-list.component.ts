import { Component, DestroyRef, inject, OnInit } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { TableStore } from '../../store/table.store'
import type { TableStatus } from '../../models/table.model'

@Component({
  selector: 'app-table-list',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './table-list.component.html',
  styleUrl: './table-list.component.css'
})
export class TableListComponent implements OnInit {
  readonly store = inject(TableStore)
  private readonly route = inject(ActivatedRoute)
  private readonly destroyRef = inject(DestroyRef)
  restaurantId = ''

  ngOnInit(): void {
    this.route.parent?.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const restaurantId = params.get('restaurantId') ?? ''
        if (!restaurantId || restaurantId === this.restaurantId) return
        this.restaurantId = restaurantId
        this.store.loadByRestaurant(restaurantId)
      })
  }

  async onDelete(id: string, number: number): Promise<void> {
    if (!this.restaurantId) return
    if (confirm(`¿Estás seguro de eliminar la mesa ${number}?`)) {
      try {
        await this.store.delete(this.restaurantId, id)
      } catch {
        alert('Error al eliminar la mesa.')
      }
    }
  }

  getStatusLabel(status: TableStatus): string {
    const labels: Record<TableStatus, string> = {
      libre: 'Libre',
      ocupada: 'Ocupada',
      reservada: 'Reservada'
    }
    return labels[status] ?? status
  }

  getStatusBadgeClass(status: TableStatus): string {
    const classes: Record<TableStatus, string> = {
      libre: 'badge',
      ocupada: 'badge badge-danger',
      reservada: 'badge badge-warning'
    }
    return classes[status] ?? 'badge badge-muted'
  }
}
