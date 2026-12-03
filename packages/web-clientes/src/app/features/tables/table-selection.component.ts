import { Component, inject, OnInit, signal, computed } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { RestaurantService } from '../../core/services/restaurant.service'
import { TableService } from '../../core/services/table.service'
import { Restaurant } from '../../core/models/restaurant.model'
import { Table } from '../../core/models/table.model'
import { CartStore } from '../../core/store/cart.store'

@Component({
  selector: 'app-table-selection',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  template: `
    <div class="container">
      <div class="page-header">
        <div>
          <a routerLink="/restaurants" class="back-link">← Volver a restaurantes</a>
          <h1>{{ restaurant()?.name || 'Cargando...' }}</h1>
          @if (restaurant()) {
            <p class="subtitle">{{ restaurant()!.address }} · Elige dónde vas a sentarte antes de pedir</p>
          }
        </div>
        <div class="stepper">
          <div class="step done">
            <span class="step-dot"><lucide-icon name="check" [size]="12"></lucide-icon></span>
            <span class="step-label">Restaurante</span>
          </div>
          <span class="step-line"></span>
          <div class="step active">
            <span class="step-dot">2</span>
            <span class="step-label">Mesa</span>
          </div>
          <span class="step-line"></span>
          <div class="step">
            <span class="step-dot">3</span>
            <span class="step-label">Carta</span>
          </div>
        </div>
      </div>

      @if (loading()) {
        <div class="spinner"></div>
      } @else if (error()) {
        <div class="alert-error">{{ error() }}</div>
      } @else {
        <div class="tabs">
          <button class="tab" [class.active]="tab() === 'libre'" (click)="tab.set('libre')">
            <lucide-icon name="armchair" [size]="16"></lucide-icon>
            Elegir una mesa libre
          </button>
          <button class="tab" [class.active]="tab() === 'reserva'" (click)="tab.set('reserva')">
            <lucide-icon name="calendar-check" [size]="16"></lucide-icon>
            Tengo una reserva
          </button>
        </div>

        <div class="selection-layout">
          <div class="selection-main">
            @if (tab() === 'libre') {
              <div class="panel card">
                <h2>Elige una mesa libre</h2>
                <p class="panel-hint">Solo puedes seleccionar mesas libres con capacidad para tu grupo.</p>
                <div class="form-group">
                  <label>Número de personas</label>
                  <div class="guest-options">
                    @for (n of guestOptions; track n) {
                      <button class="guest-chip" [class.active]="guests() === n" (click)="setGuests(n)">
                        <lucide-icon name="users" [size]="14"></lucide-icon>
                        {{ n }}
                      </button>
                    }
                  </div>
                </div>
              </div>
            } @else {
              <div class="panel card">
                <h2>Introduce tu código de reserva</h2>
                <p class="panel-hint">Lo encontrarás en el correo o SMS de confirmación. Te asignaremos automáticamente la mesa reservada.</p>
                <div class="form-group">
                  <label for="reservation-code">Código de reserva</label>
                  <div class="code-row">
                    <input id="reservation-code" class="form-control code-input" type="text"
                           placeholder="Ej. RT-4821" [value]="code()"
                           (input)="code.set($any($event.target).value)" />
                    <button class="btn btn-primary" [disabled]="validating() || !code().trim()" (click)="validateCode()">
                      @if (validating()) { Validando... } @else { Validar código }
                    </button>
                  </div>
                </div>
                @if (codeError()) {
                  <div class="alert-error code-error">{{ codeError() }}</div>
                }
                @if (codeSuccess()) {
                  <p class="code-success">{{ codeSuccess() }}</p>
                }
              </div>
            }

            <div class="legend">
              <span class="legend-item"><span class="legend-swatch libre"></span>Libre</span>
              <span class="legend-item"><span class="legend-swatch reservada"></span>Reservada</span>
              <span class="legend-item"><span class="legend-swatch ocupada"></span>Ocupada</span>
              <span class="legend-item"><span class="legend-swatch selected"></span>Tu mesa</span>
            </div>

            <div class="tables-card card">
              <div class="tables-header">
                <h2>Mesas del restaurante</h2>
                <span class="tables-count">{{ tables().length }} mesas · {{ freeCount() }} libres</span>
              </div>
              <div class="tables-grid">
                @for (table of tables(); track table.id) {
                  <button class="table-cell" [class]="stateClass(table)"
                          [disabled]="!isSelectable(table)" (click)="selectTable(table)">
                    <span class="chairs">
                      @for (chair of topChairs(table.capacity); track $index) {
                        <span class="chair"></span>
                      }
                    </span>
                    <span class="table-top" [style.width.px]="tableWidth(table.capacity)">
                      <span class="table-number">M{{ table.number }}</span>
                      <span class="table-capacity">
                        <lucide-icon name="user" [size]="12"></lucide-icon>
                        {{ table.capacity }}
                      </span>
                    </span>
                    <span class="chairs">
                      @for (chair of bottomChairs(table.capacity); track $index) {
                        <span class="chair"></span>
                      }
                    </span>
                    <span class="table-status">{{ statusLabel(table) }}</span>
                  </button>
                }
              </div>
            </div>
          </div>

          <aside class="your-table card">
            <h2>Tu mesa</h2>
            @if (selectedTable(); as table) {
              <div class="selected-box">
                <span class="selected-number">M{{ table.number }}</span>
                <span class="selected-capacity">
                  <lucide-icon name="user" [size]="14"></lucide-icon>
                  {{ table.capacity }} personas
                </span>
                <span class="badge" [class.badge-muted]="table.status !== 'libre'">{{ statusName(table) }}</span>
                @if (table.description) {
                  <p class="selected-description">{{ table.description }}</p>
                }
              </div>
            } @else {
              <div class="empty-box">
                <lucide-icon name="armchair" [size]="24"></lucide-icon>
                @if (tab() === 'reserva') {
                  <p>Valida tu código y te asignaremos la mesa reservada.</p>
                } @else {
                  <p>Selecciona una mesa libre en el plano para continuar.</p>
                }
              </div>
            }
            <button class="btn btn-primary continue-btn" [disabled]="!selectedTable() || selecting()" (click)="continueToMenu()">
              @if (selecting()) { Confirmando mesa... } @else { Continuar a la carta }
            </button>
            @if (selectError()) {
              <p class="select-error">{{ selectError() }}</p>
            }
          </aside>
        </div>
      }
    </div>
  `,
  styles: [`
    .container {
      max-width: 1200px;
      margin: 0 auto;
    }
    .back-link {
      font-size: 13px;
      color: var(--text-muted);
      margin-bottom: 8px;
      display: inline-block;
    }
    .page-header {
      align-items: flex-start;
    }
    .subtitle {
      color: var(--text-secondary);
      font-size: 13px;
      margin-top: 4px;
    }
    .stepper {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-top: 24px;
    }
    .step {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--text-muted);
      font-size: 13px;
    }
    .step-dot {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: 1px solid var(--border-color);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 600;
    }
    .step.done .step-dot {
      background: var(--green-dark);
      border-color: var(--green-dark);
      color: #fff;
    }
    .step.active {
      color: var(--text-primary);
      font-weight: 600;
    }
    .step.active .step-dot {
      background: var(--green-medium);
      border-color: var(--green-medium);
      color: #0c0e14;
    }
    .step-line {
      width: 32px;
      height: 1px;
      background: var(--border-color);
    }
    .tabs {
      display: inline-flex;
      gap: 4px;
      padding: 4px;
      background: var(--bg-secondary);
      border: 1px solid var(--border-color);
      border-radius: var(--radius);
      margin-bottom: 20px;
    }
    .tab {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--text-secondary);
      font-weight: 500;
      transition: all var(--transition);
    }
    .tab.active {
      background: var(--bg-hover);
      border: 1px solid var(--border-color);
      color: var(--text-primary);
    }
    .selection-layout {
      display: grid;
      grid-template-columns: 1fr 320px;
      gap: 24px;
      align-items: start;
    }
    @media (max-width: 900px) {
      .selection-layout {
        grid-template-columns: 1fr;
      }
    }
    .panel {
      margin-bottom: 16px;
    }
    .panel h2, .tables-header h2, .your-table h2 {
      font-size: 16px;
      font-weight: 600;
    }
    .panel-hint {
      color: var(--text-secondary);
      font-size: 13px;
      margin: 6px 0 16px;
    }
    .guest-options {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .guest-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      border-radius: 20px;
      background: var(--bg-input);
      border: 1px solid var(--border-color);
      color: var(--text-secondary);
      font-weight: 500;
      transition: all var(--transition);
    }
    .guest-chip.active {
      background: var(--green-glow);
      border-color: var(--green-medium);
      color: var(--green-light);
    }
    .code-row {
      display: flex;
      gap: 12px;
    }
    .code-input {
      flex: 1;
      font-family: monospace;
      letter-spacing: 0.05em;
    }
    .code-error {
      margin: 12px 0 0;
    }
    .code-success {
      color: var(--green-light);
      font-size: 13px;
      margin-top: 12px;
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
      margin-bottom: 16px;
      font-size: 13px;
      color: var(--text-secondary);
    }
    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .legend-swatch {
      width: 16px;
      height: 12px;
      border-radius: 3px;
      background: var(--state-bg);
      border: 2px var(--state-style) var(--state-border);
    }
    .legend-swatch.ocupada {
      border-width: 1px;
    }
    .legend-swatch.selected {
      background: var(--green-medium);
      border-color: var(--green-medium);
    }
    .tables-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 24px;
    }
    .tables-count {
      color: var(--text-secondary);
      font-size: 13px;
    }
    .tables-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
      gap: 28px 16px;
    }
    .libre, .reservada, .ocupada, .selected {
      --state-bg: var(--bg-hover);
      --state-border: var(--border-color);
      --state-style: solid;
      --state-text: var(--text-secondary);
      --state-label: var(--text-muted);
      --state-chair: var(--text-muted);
    }
    .libre {
      --state-bg: #22c55e1f;
      --state-border: var(--green-medium);
      --state-text: var(--text-primary);
      --state-label: var(--green-light);
      --state-chair: var(--green-medium);
    }
    .reservada {
      --state-bg: #f59e0b1f;
      --state-border: #f59e0b;
      --state-style: dashed;
      --state-text: #fbbf24;
      --state-label: #fbbf24;
      --state-chair: #f59e0b;
    }
    .selected {
      --state-bg: #4ade8040;
      --state-border: var(--green-light);
      --state-text: var(--text-primary);
      --state-label: var(--green-light);
      --state-chair: var(--green-light);
    }
    .table-cell {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      background: transparent;
      padding: 0;
    }
    .table-cell:disabled {
      cursor: not-allowed;
    }
    .table-cell.insufficient {
      opacity: 0.45;
    }
    .chairs {
      display: flex;
      gap: 6px;
      height: 5px;
    }
    .chair {
      width: 14px;
      height: 5px;
      border-radius: 3px;
      background: var(--state-chair);
    }
    .table-top {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      min-height: 52px;
      padding: 8px 12px;
      border-radius: 8px;
      border: 2px var(--state-style) var(--state-border);
      background: var(--state-bg);
      color: var(--state-text);
    }
    .selected .table-top {
      box-shadow: var(--shadow-glow);
    }
    .table-number {
      font-weight: 700;
      font-size: 14px;
    }
    .table-capacity {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
    }
    .table-status {
      font-size: 12px;
      font-weight: 600;
      color: var(--state-label);
    }
    .your-table {
      position: sticky;
      top: 84px;
    }
    .your-table h2 {
      margin-bottom: 16px;
    }
    .empty-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 28px 16px;
      border: 1px dashed var(--border-color);
      border-radius: var(--radius-sm);
      color: var(--green-light);
      text-align: center;
      margin-bottom: 16px;
    }
    .empty-box p {
      color: var(--text-secondary);
      font-size: 13px;
    }
    .selected-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 20px 16px;
      border: 1px solid var(--green-medium);
      border-radius: var(--radius-sm);
      background: var(--green-glow);
      margin-bottom: 16px;
    }
    .selected-number {
      font-size: 22px;
      font-weight: 700;
    }
    .selected-capacity {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--text-secondary);
      font-size: 13px;
    }
    .selected-description {
      color: var(--text-muted);
      font-size: 12px;
      text-align: center;
    }
    .continue-btn {
      width: 100%;
      justify-content: center;
    }
    .continue-btn:disabled {
      background: var(--bg-hover);
      color: var(--text-muted);
      cursor: not-allowed;
      box-shadow: none;
    }
    .select-error {
      color: var(--red);
      font-size: 13px;
      margin-top: 8px;
      text-align: center;
    }
  `]
})
export class TableSelectionComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly restaurantService = inject(RestaurantService)
  private readonly tableService = inject(TableService)
  private readonly cartStore = inject(CartStore)

  readonly guestOptions = [1, 2, 3, 4, 5, 6, 7, 8]

  readonly restaurant = signal<Restaurant | null>(null)
  readonly tables = signal<Table[]>([])
  readonly loading = signal(true)
  readonly error = signal<string | null>(null)

  readonly tab = signal<'libre' | 'reserva'>('libre')
  readonly guests = signal(2)
  readonly selectedTable = signal<Table | null>(null)
  readonly code = signal('')
  readonly validating = signal(false)
  readonly codeError = signal<string | null>(null)
  readonly codeSuccess = signal<string | null>(null)
  readonly selecting = signal(false)
  readonly selectError = signal<string | null>(null)

  readonly freeCount = computed(() => this.tables().filter(t => t.status === 'libre').length)

  private restaurantId = ''

  ngOnInit(): void {
    this.restaurantId = this.route.snapshot.paramMap.get('id')!
    this.restaurantService.getById(this.restaurantId).subscribe({
      next: (restaurant) => this.restaurant.set(restaurant),
      error: () => {}
    })
    this.tableService.getAll(this.restaurantId).subscribe({
      next: (tables) => {
        this.tables.set(tables)
        this.loading.set(false)
      },
      error: () => {
        this.error.set('Error al cargar las mesas')
        this.loading.set(false)
      }
    })
  }

  isSelectable(table: Table): boolean {
    if (this.selectedTable()?.id === table.id) return true
    return table.status === 'libre' && table.capacity >= this.guests()
  }

  selectTable(table: Table): void {
    if (!this.isSelectable(table)) return
    this.selectedTable.set(table)
  }

  setGuests(n: number): void {
    this.guests.set(n)
    const selected = this.selectedTable()
    if (selected && selected.status === 'libre' && selected.capacity < n) {
      this.selectedTable.set(null)
    }
  }

  validateCode(): void {
    const code = this.code().trim()
    if (!code) return
    this.validating.set(true)
    this.codeError.set(null)
    this.codeSuccess.set(null)
    this.tableService.validateCode(this.restaurantId, code).subscribe({
      next: (table) => {
        this.selectedTable.set(table)
        this.codeSuccess.set(`Código válido: te hemos asignado la mesa M${table.number}.`)
        this.validating.set(false)
      },
      error: () => {
        this.codeError.set('Código de reserva no válido o ya utilizado.')
        this.validating.set(false)
      }
    })
  }

  continueToMenu(): void {
    const table = this.selectedTable()
    if (!table || this.selecting()) return
    this.selecting.set(true)
    this.selectError.set(null)
    this.tableService.select(this.restaurantId, table.id).subscribe({
      next: (selected) => {
        this.cartStore.setSelectedTable(this.restaurantId, selected)
        this.router.navigate(['/restaurants', this.restaurantId, 'carta'])
      },
      error: () => {
        this.selectError.set('No se ha podido confirmar la mesa. Inténtalo de nuevo.')
        this.selecting.set(false)
      }
    })
  }

  stateClass(table: Table): string {
    if (this.selectedTable()?.id === table.id) return 'selected'
    if (table.status === 'libre' && table.capacity < this.guests()) return 'libre insufficient'
    return table.status
  }

  statusLabel(table: Table): string {
    if (this.selectedTable()?.id === table.id) return 'Tu mesa'
    return this.statusName(table)
  }

  statusName(table: Table): string {
    return table.status.charAt(0).toUpperCase() + table.status.slice(1)
  }

  tableWidth(capacity: number): number {
    return 56 + capacity * 14
  }

  topChairs(capacity: number): number[] {
    return Array.from({ length: Math.ceil(capacity / 2) })
  }

  bottomChairs(capacity: number): number[] {
    return Array.from({ length: Math.floor(capacity / 2) })
  }
}