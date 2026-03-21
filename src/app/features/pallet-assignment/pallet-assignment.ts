import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// ─── Interfaces ────────────────────────────────────────────────────────────────

export interface Pallet {
  pallet_id: string;
  destino_store_id: string;
  peso_kg: number;
  vol_m3: number;
  sku_count: number;
  status: 'PENDIENTE' | 'ASIGNADO' | 'EN_RUTA';
  assigned_vehicle_id?: string | null;
}

export interface Vehicle {
  vehicle_id: string;
  tipo: string;
  cap_peso_kg: number;
  cap_vol_m3: number;
  status: 'DISPONIBLE' | 'EN_USO' | 'INACTIVO';
}

export interface Assignment {
  vehicle_id: string;
  pallets: Pallet[];
  totalPeso: number;
  totalVol: number;
}

// ─── Component ─────────────────────────────────────────────────────────────────

@Component({
  selector: 'app-pallet-assignment',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="pa-wrapper">
      <!-- ══ HEADER ══ -->
      <div class="pa-header d-flex align-items-center justify-content-between flex-wrap gap-3">
        <div>
          <h1 class="pa-title mb-0"><i class="bi bi-box-seam me-2"></i>Gestión de Pallets</h1>
          <p class="pa-subtitle mb-0">Asignación de pallets a unidades disponibles</p>
        </div>
        <div class="d-flex gap-2 flex-wrap">
          <span class="pa-badge badge-pendiente">
            <i class="bi bi-hourglass-split me-1"></i>
            {{ pendingPallets.length }} Pendientes
          </span>
          <span class="pa-badge badge-asignado">
            <i class="bi bi-truck me-1"></i>
            {{ assignedPallets.length }} Asignados
          </span>
          <span class="pa-badge badge-vehicles">
            <i class="bi bi-geo-alt me-1"></i>
            {{ availableVehicles.length }} Unidades libres
          </span>
        </div>
      </div>

      <!-- ══ ALERT ══ -->
      <div *ngIf="alert" class="pa-alert" [ngClass]="'pa-alert--' + alert.type" role="alert">
        <i
          class="bi me-2"
          [ngClass]="
            alert.type === 'success'
              ? 'bi-check-circle-fill'
              : alert.type === 'danger'
                ? 'bi-x-circle-fill'
                : 'bi-info-circle-fill'
          "
        ></i>
        {{ alert.message }}
        <button type="button" class="pa-alert-close" (click)="alert = null">&times;</button>
      </div>

      <!-- ══ LOADING ══ -->
      <div *ngIf="loading" class="pa-loading">
        <div class="spinner-border pa-spinner" role="status"></div>
        <span>Cargando datos...</span>
      </div>

      <div *ngIf="!loading" class="pa-body">
        <!-- ══ LEFT: PALLETS PENDIENTES ══ -->
        <section class="pa-section">
          <div class="pa-section-header">
            <h2 class="pa-section-title"><i class="bi bi-inbox me-2"></i>Pallets Pendientes</h2>
            <span class="pa-count">{{ pendingPallets.length }}</span>
          </div>

          <div *ngIf="pendingPallets.length === 0" class="pa-empty">
            <i class="bi bi-check2-all"></i>
            <p>Todos los pallets están asignados</p>
          </div>

          <div class="pa-card-list">
            <div
              *ngFor="let p of pendingPallets"
              class="pa-pallet-card"
              [class.pa-pallet-card--selected]="isSelected(p)"
              (click)="toggleSelect(p)"
            >
              <div class="pa-pallet-card__check">
                <i class="bi" [ngClass]="isSelected(p) ? 'bi-check-square-fill' : 'bi-square'"></i>
              </div>
              <div class="pa-pallet-card__body">
                <div class="pa-pallet-card__id">{{ p.pallet_id }}</div>
                <div class="pa-pallet-card__store">
                  <i class="bi bi-shop me-1"></i>{{ p.destino_store_id }}
                </div>
                <div class="pa-pallet-card__meta">
                  <span><i class="bi bi-box me-1"></i>{{ p.sku_count }} SKUs</span>
                  <span><i class="bi bi-droplet me-1"></i>{{ p.vol_m3 }} m³</span>
                  <span><i class="bi bi-speedometer2 me-1"></i>{{ p.peso_kg }} kg</span>
                </div>
              </div>
              <div class="pa-pallet-card__status status--{{ p.status.toLowerCase() }}">
                {{ p.status }}
              </div>
            </div>
          </div>

          <!-- Selección info + selector de vehículo -->
          <div *ngIf="selectedPallets.length > 0" class="pa-assignment-panel mt-3">
            <div class="pa-assignment-panel__summary">
              <span
                ><strong>{{ selectedPallets.length }}</strong> pallets</span
              >
              <span
                ><strong>{{ totalSelectedPeso | number: '1.0-0' }}</strong> kg</span
              >
              <span
                ><strong>{{ totalSelectedVol | number: '1.1-1' }}</strong> m³</span
              >
            </div>

            <div class="d-flex gap-2 mt-2 flex-wrap align-items-end">
              <div class="flex-fill">
                <label class="pa-label">Asignar a unidad</label>
                <select class="pa-select" [(ngModel)]="targetVehicleId">
                  <option value="">— Selecciona unidad —</option>
                  <optgroup *ngFor="let tipo of vehicleTypes" [label]="tipo">
                    <option
                      *ngFor="let v of vehiclesByType(tipo)"
                      [value]="v.vehicle_id"
                      [disabled]="!canFit(v)"
                    >
                      {{ v.vehicle_id }}
                      ({{ v.cap_peso_kg }} kg / {{ v.cap_vol_m3 }} m³)
                      {{ !canFit(v) ? '⚠ Sin cap.' : '' }}
                    </option>
                  </optgroup>
                </select>
              </div>
              <button
                class="pa-btn pa-btn--primary"
                [disabled]="!targetVehicleId || saving"
                (click)="assignPallets()"
              >
                <span *ngIf="!saving"><i class="bi bi-truck me-1"></i>Asignar</span>
                <span *ngIf="saving"
                  ><span class="spinner-border spinner-border-sm me-1"></span>Guardando…</span
                >
              </button>
              <button class="pa-btn pa-btn--ghost" (click)="clearSelection()">Limpiar</button>
            </div>

            <!-- Capacity warning -->
            <div *ngIf="targetVehicleId && capacityWarning" class="pa-warning mt-2">
              <i class="bi bi-exclamation-triangle-fill me-1"></i>{{ capacityWarning }}
            </div>
          </div>
        </section>

        <!-- ══ RIGHT: TRUCKS CON ASIGNACIONES ══ -->
        <section class="pa-section">
          <div class="pa-section-header">
            <h2 class="pa-section-title"><i class="bi bi-truck me-2"></i>Unidades con Carga</h2>
            <span class="pa-count">{{ vehiclesWithPallets.length }}</span>
          </div>

          <div *ngIf="vehiclesWithPallets.length === 0" class="pa-empty">
            <i class="bi bi-truck"></i>
            <p>Ninguna unidad tiene pallets asignados</p>
          </div>

          <div class="pa-card-list">
            <div *ngFor="let a of vehiclesWithPallets" class="pa-truck-card">
              <div class="pa-truck-card__header">
                <div>
                  <span class="pa-truck-id">{{ a.vehicle_id }}</span>
                  <span class="pa-truck-tipo">{{ vehicleMap[a.vehicle_id]?.tipo }}</span>
                </div>
                <button
                  class="pa-btn pa-btn--danger-sm"
                  (click)="unassignAll(a.vehicle_id)"
                  title="Desasignar todos"
                >
                  <i class="bi bi-x-lg"></i>
                </button>
              </div>

              <!-- Capacity bar -->
              <div class="pa-cap-bars">
                <div class="pa-cap-bar">
                  <div class="pa-cap-bar__labels">
                    <span>Peso</span>
                    <span
                      >{{ a.totalPeso | number: '1.0-0' }} /
                      {{ vehicleMap[a.vehicle_id]?.cap_peso_kg | number: '1.0-0' }} kg</span
                    >
                  </div>
                  <div class="pa-cap-bar__track">
                    <div
                      class="pa-cap-bar__fill"
                      [ngClass]="getPesoClass(a)"
                      [style.width.%]="getPesoPercent(a)"
                    ></div>
                  </div>
                </div>
                <div class="pa-cap-bar">
                  <div class="pa-cap-bar__labels">
                    <span>Volumen</span>
                    <span
                      >{{ a.totalVol | number: '1.1-1' }} /
                      {{ vehicleMap[a.vehicle_id]?.cap_vol_m3 | number: '1.1-1' }} m³</span
                    >
                  </div>
                  <div class="pa-cap-bar__track">
                    <div
                      class="pa-cap-bar__fill"
                      [ngClass]="getVolClass(a)"
                      [style.width.%]="getVolPercent(a)"
                    ></div>
                  </div>
                </div>
              </div>

              <!-- Pallets list -->
              <div class="pa-truck-pallets">
                <div *ngFor="let p of a.pallets" class="pa-truck-pallet">
                  <span class="pa-truck-pallet__id">{{ p.pallet_id }}</span>
                  <span class="pa-truck-pallet__store">{{ p.destino_store_id }}</span>
                  <span class="pa-truck-pallet__kg">{{ p.peso_kg }} kg</span>
                  <button class="pa-btn-icon" (click)="unassignPallet(p)" title="Desasignar">
                    <i class="bi bi-dash-circle"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
      <!-- /pa-body -->
    </div>
    <!-- /pa-wrapper -->
  `,
  styles: [
    `
      /* ─── Import Bootstrap Icons ──────────────────────────────── */
      @import url('https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css');
      @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Syne:wght@400;600;700;800&display=swap');

      /* ─── Design Tokens ──────────────────────────────────────── */
      :host {
        --c-bg: #0d1117;
        --c-surface: #161b22;
        --c-border: #30363d;
        --c-border-2: #21262d;
        --c-text: #e6edf3;
        --c-muted: #8b949e;
        --c-accent: #f0883e;
        --c-accent2: #58a6ff;
        --c-success: #3fb950;
        --c-danger: #f85149;
        --c-warn: #d29922;
        --c-selected: rgba(240, 136, 62, 0.12);
        --r: 8px;
        font-family: 'Syne', sans-serif;
      }

      /* ─── Wrapper ────────────────────────────────────────────── */
      .pa-wrapper {
        background: var(--c-bg);
        min-height: 100vh;
        padding: 2rem 1.5rem;
        color: var(--c-text);
      }

      /* ─── Header ─────────────────────────────────────────────── */
      .pa-header {
        border-bottom: 1px solid var(--c-border);
        padding-bottom: 1.25rem;
        margin-bottom: 1.5rem;
      }
      .pa-title {
        font-size: 1.6rem;
        font-weight: 800;
        color: var(--c-text);
      }
      .pa-subtitle {
        font-size: 0.82rem;
        color: var(--c-muted);
        font-family: 'IBM Plex Mono', monospace;
      }
      .pa-badge {
        display: inline-flex;
        align-items: center;
        font-size: 0.75rem;
        font-weight: 600;
        padding: 0.35rem 0.75rem;
        border-radius: 20px;
        font-family: 'IBM Plex Mono', monospace;
      }
      .badge-pendiente {
        background: rgba(210, 153, 34, 0.15);
        color: var(--c-warn);
        border: 1px solid rgba(210, 153, 34, 0.3);
      }
      .badge-asignado {
        background: rgba(63, 185, 80, 0.15);
        color: var(--c-success);
        border: 1px solid rgba(63, 185, 80, 0.3);
      }
      .badge-vehicles {
        background: rgba(88, 166, 255, 0.15);
        color: var(--c-accent2);
        border: 1px solid rgba(88, 166, 255, 0.3);
      }

      /* ─── Alert ──────────────────────────────────────────────── */
      .pa-alert {
        position: relative;
        padding: 0.75rem 1rem;
        border-radius: var(--r);
        margin-bottom: 1rem;
        font-size: 0.875rem;
        display: flex;
        align-items: center;
      }
      .pa-alert--success {
        background: rgba(63, 185, 80, 0.1);
        border: 1px solid rgba(63, 185, 80, 0.3);
        color: var(--c-success);
      }
      .pa-alert--danger {
        background: rgba(248, 81, 73, 0.1);
        border: 1px solid rgba(248, 81, 73, 0.3);
        color: var(--c-danger);
      }
      .pa-alert--info {
        background: rgba(88, 166, 255, 0.1);
        border: 1px solid rgba(88, 166, 255, 0.3);
        color: var(--c-accent2);
      }
      .pa-alert-close {
        margin-left: auto;
        background: none;
        border: none;
        color: inherit;
        cursor: pointer;
        font-size: 1.1rem;
        line-height: 1;
      }

      /* ─── Loading ────────────────────────────────────────────── */
      .pa-loading {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        color: var(--c-muted);
        padding: 3rem 0;
        justify-content: center;
      }
      .pa-spinner {
        color: var(--c-accent);
        width: 1.5rem;
        height: 1.5rem;
      }

      /* ─── Body layout ────────────────────────────────────────── */
      .pa-body {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1.5rem;
      }
      @media (max-width: 900px) {
        .pa-body {
          grid-template-columns: 1fr;
        }
      }

      /* ─── Section ────────────────────────────────────────────── */
      .pa-section {
        background: var(--c-surface);
        border: 1px solid var(--c-border);
        border-radius: var(--r);
        padding: 1.25rem;
      }
      .pa-section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 1rem;
      }
      .pa-section-title {
        font-size: 1rem;
        font-weight: 700;
        margin: 0;
        color: var(--c-text);
      }
      .pa-count {
        background: var(--c-border);
        color: var(--c-muted);
        border-radius: 12px;
        font-size: 0.72rem;
        font-weight: 700;
        padding: 0.2rem 0.55rem;
        font-family: 'IBM Plex Mono', monospace;
      }

      /* ─── Empty state ────────────────────────────────────────── */
      .pa-empty {
        text-align: center;
        padding: 2.5rem 1rem;
        color: var(--c-muted);
      }
      .pa-empty i {
        font-size: 2.5rem;
        display: block;
        margin-bottom: 0.5rem;
      }
      .pa-empty p {
        font-size: 0.85rem;
        margin: 0;
      }

      /* ─── Card list ──────────────────────────────────────────── */
      .pa-card-list {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
        max-height: 420px;
        overflow-y: auto;
        padding-right: 2px;
      }
      .pa-card-list::-webkit-scrollbar {
        width: 4px;
      }
      .pa-card-list::-webkit-scrollbar-track {
        background: transparent;
      }
      .pa-card-list::-webkit-scrollbar-thumb {
        background: var(--c-border);
        border-radius: 4px;
      }

      /* ─── Pallet card ────────────────────────────────────────── */
      .pa-pallet-card {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        background: var(--c-bg);
        border: 1px solid var(--c-border-2);
        border-radius: var(--r);
        padding: 0.75rem 1rem;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s;
      }
      .pa-pallet-card:hover {
        border-color: var(--c-accent);
      }
      .pa-pallet-card--selected {
        background: var(--c-selected);
        border-color: var(--c-accent);
      }
      .pa-pallet-card__check {
        color: var(--c-accent);
        font-size: 1.1rem;
        flex-shrink: 0;
      }
      .pa-pallet-card__body {
        flex: 1;
        min-width: 0;
      }
      .pa-pallet-card__id {
        font-weight: 700;
        font-size: 0.9rem;
        font-family: 'IBM Plex Mono', monospace;
        color: var(--c-accent2);
      }
      .pa-pallet-card__store {
        font-size: 0.75rem;
        color: var(--c-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pa-pallet-card__meta {
        display: flex;
        gap: 0.75rem;
        margin-top: 0.25rem;
        flex-wrap: wrap;
      }
      .pa-pallet-card__meta span {
        font-size: 0.72rem;
        color: var(--c-muted);
        font-family: 'IBM Plex Mono', monospace;
      }
      .pa-pallet-card__status {
        font-size: 0.65rem;
        font-weight: 700;
        padding: 0.2rem 0.45rem;
        border-radius: 4px;
        font-family: 'IBM Plex Mono', monospace;
        flex-shrink: 0;
      }
      .status--pendiente {
        background: rgba(210, 153, 34, 0.15);
        color: var(--c-warn);
      }
      .status--asignado {
        background: rgba(63, 185, 80, 0.15);
        color: var(--c-success);
      }
      .status--en_ruta {
        background: rgba(88, 166, 255, 0.15);
        color: var(--c-accent2);
      }

      /* ─── Assignment panel ───────────────────────────────────── */
      .pa-assignment-panel {
        background: rgba(240, 136, 62, 0.07);
        border: 1px solid rgba(240, 136, 62, 0.25);
        border-radius: var(--r);
        padding: 0.875rem 1rem;
      }
      .pa-assignment-panel__summary {
        display: flex;
        gap: 1rem;
        font-size: 0.8rem;
        color: var(--c-muted);
        font-family: 'IBM Plex Mono', monospace;
      }
      .pa-assignment-panel__summary strong {
        color: var(--c-accent);
      }
      .pa-label {
        display: block;
        font-size: 0.72rem;
        color: var(--c-muted);
        margin-bottom: 0.3rem;
        font-weight: 600;
      }
      .pa-select {
        width: 100%;
        background: var(--c-bg);
        border: 1px solid var(--c-border);
        color: var(--c-text);
        border-radius: 6px;
        padding: 0.45rem 0.7rem;
        font-size: 0.83rem;
        font-family: 'IBM Plex Mono', monospace;
      }
      .pa-select:focus {
        outline: none;
        border-color: var(--c-accent);
      }
      .pa-warning {
        font-size: 0.75rem;
        color: var(--c-warn);
        font-family: 'IBM Plex Mono', monospace;
      }

      /* ─── Buttons ────────────────────────────────────────────── */
      .pa-btn {
        display: inline-flex;
        align-items: center;
        border: none;
        border-radius: 6px;
        padding: 0.5rem 1rem;
        font-size: 0.82rem;
        font-weight: 700;
        cursor: pointer;
        transition:
          opacity 0.15s,
          transform 0.1s;
        font-family: 'Syne', sans-serif;
        white-space: nowrap;
      }
      .pa-btn:active {
        transform: scale(0.97);
      }
      .pa-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .pa-btn--primary {
        background: var(--c-accent);
        color: #fff;
      }
      .pa-btn--primary:hover:not(:disabled) {
        background: #e07830;
      }
      .pa-btn--ghost {
        background: var(--c-border);
        color: var(--c-text);
      }
      .pa-btn--ghost:hover:not(:disabled) {
        background: var(--c-border-2);
      }
      .pa-btn--danger-sm {
        background: transparent;
        border: 1px solid rgba(248, 81, 73, 0.3);
        color: var(--c-danger);
        border-radius: 6px;
        padding: 0.25rem 0.5rem;
        cursor: pointer;
        font-size: 0.8rem;
        transition: background 0.15s;
      }
      .pa-btn--danger-sm:hover {
        background: rgba(248, 81, 73, 0.1);
      }
      .pa-btn-icon {
        background: none;
        border: none;
        color: var(--c-muted);
        cursor: pointer;
        padding: 0.1rem 0.3rem;
        font-size: 0.85rem;
        transition: color 0.15s;
        flex-shrink: 0;
      }
      .pa-btn-icon:hover {
        color: var(--c-danger);
      }

      /* ─── Truck card ─────────────────────────────────────────── */
      .pa-truck-card {
        background: var(--c-bg);
        border: 1px solid var(--c-border-2);
        border-radius: var(--r);
        padding: 0.875rem 1rem;
      }
      .pa-truck-card__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 0.75rem;
      }
      .pa-truck-id {
        font-weight: 800;
        font-size: 0.9rem;
        font-family: 'IBM Plex Mono', monospace;
        color: var(--c-accent2);
        margin-right: 0.5rem;
      }
      .pa-truck-tipo {
        font-size: 0.72rem;
        color: var(--c-muted);
        background: var(--c-border);
        border-radius: 4px;
        padding: 0.1rem 0.35rem;
      }

      /* capacity bars */
      .pa-cap-bars {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        margin-bottom: 0.75rem;
      }
      .pa-cap-bar__labels {
        display: flex;
        justify-content: space-between;
        font-size: 0.68rem;
        color: var(--c-muted);
        font-family: 'IBM Plex Mono', monospace;
        margin-bottom: 0.2rem;
      }
      .pa-cap-bar__track {
        height: 6px;
        background: var(--c-border);
        border-radius: 4px;
        overflow: hidden;
      }
      .pa-cap-bar__fill {
        height: 100%;
        border-radius: 4px;
        transition: width 0.4s ease;
      }
      .fill-ok {
        background: var(--c-success);
      }
      .fill-mid {
        background: var(--c-warn);
      }
      .fill-over {
        background: var(--c-danger);
      }

      /* pallet rows inside truck */
      .pa-truck-pallets {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
      }
      .pa-truck-pallet {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.75rem;
        font-family: 'IBM Plex Mono', monospace;
        background: var(--c-surface);
        border-radius: 5px;
        padding: 0.3rem 0.6rem;
      }
      .pa-truck-pallet__id {
        color: var(--c-accent2);
        font-weight: 600;
        flex-shrink: 0;
      }
      .pa-truck-pallet__store {
        color: var(--c-muted);
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pa-truck-pallet__kg {
        color: var(--c-muted);
        flex-shrink: 0;
      }
    `,
  ],
})
export class PalletAssignmentComponent implements OnInit {
  private supabase: SupabaseClient;

  pallets: Pallet[] = [];
  vehicles: Vehicle[] = [];

  selectedPallets: Pallet[] = [];
  targetVehicleId = '';

  loading = false;
  saving = false;
  alert: { type: 'success' | 'danger' | 'info'; message: string } | null = null;

  constructor(private cdr: ChangeDetectorRef) {
    // Replace with your Supabase URL and anon key
    this.supabase = createClient(
      'https://iwtuuifjhrgimzosxjjs.supabase.co',
      'sb_publishable_0JlbsFtwXdQ1rDX9D4Qmrw__e2C_61h',
    );
  }

  async ngOnInit() {
    await this.loadData();
  }

  // ── Data ───────────────────────────────────────────────────────────

  async loadData() {
    this.loading = true;
    try {
      const [{ data: pallets, error: pe }, { data: vehicles, error: ve }] = await Promise.all([
        this.supabase.from('pallets').select('*').order('pallet_id'),
        this.supabase.from('trucks').select('*').order('vehicle_id'),
      ]);
      if (pe) throw pe;
      if (ve) throw ve;
      this.pallets = pallets as Pallet[];
      this.vehicles = vehicles as Vehicle[];

      console.log('PALLETS data:', pallets, '| error:', pe);
      console.log('VEHICLES data:', vehicles, '| error:', ve);
    } catch (err: any) {
      this.showAlert('danger', `Error al cargar datos: ${err.message}`);
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  // ── Derived ────────────────────────────────────────────────────────

  get pendingPallets() {
    return this.pallets.filter((p) => p.status === 'PENDIENTE');
  }
  get assignedPallets() {
    return this.pallets.filter((p) => p.status === 'ASIGNADO');
  }
  get availableVehicles() {
    return this.vehicles.filter((v) => v.status === 'DISPONIBLE');
  }

  get vehicleTypes(): string[] {
    return [...new Set(this.vehicles.map((v) => v.tipo))].sort();
  }

  get vehicleMap(): Record<string, Vehicle> {
    return Object.fromEntries(this.vehicles.map((v) => [v.vehicle_id, v]));
  }

  get vehiclesWithPallets(): Assignment[] {
    const map = new Map<string, Assignment>();
    for (const p of this.assignedPallets) {
      if (!p.assigned_vehicle_id) continue;
      if (!map.has(p.assigned_vehicle_id)) {
        map.set(p.assigned_vehicle_id, {
          vehicle_id: p.assigned_vehicle_id,
          pallets: [],
          totalPeso: 0,
          totalVol: 0,
        });
      }
      const a = map.get(p.assigned_vehicle_id)!;
      a.pallets.push(p);
      a.totalPeso += +p.peso_kg;
      a.totalVol += +p.vol_m3;
    }
    return [...map.values()].sort((a, b) => a.vehicle_id.localeCompare(b.vehicle_id));
  }

  vehiclesByType(tipo: string) {
    return this.availableVehicles.filter((v) => v.tipo === tipo);
  }

  // ── Selection ──────────────────────────────────────────────────────

  isSelected(p: Pallet) {
    return this.selectedPallets.some((s) => s.pallet_id === p.pallet_id);
  }

  toggleSelect(p: Pallet) {
    if (this.isSelected(p)) {
      this.selectedPallets = this.selectedPallets.filter((s) => s.pallet_id !== p.pallet_id);
    } else {
      this.selectedPallets = [...this.selectedPallets, p];
    }
    this.targetVehicleId = '';
  }

  clearSelection() {
    this.selectedPallets = [];
    this.targetVehicleId = '';
  }

  get totalSelectedPeso() {
    return this.selectedPallets.reduce((s, p) => s + +p.peso_kg, 0);
  }
  get totalSelectedVol() {
    return this.selectedPallets.reduce((s, p) => s + +p.vol_m3, 0);
  }

  // ── Capacity ───────────────────────────────────────────────────────

  canFit(v: Vehicle): boolean {
    const usedPeso = this.assignedPallets
      .filter((p) => p.assigned_vehicle_id === v.vehicle_id)
      .reduce((s, p) => s + +p.peso_kg, 0);
    const usedVol = this.assignedPallets
      .filter((p) => p.assigned_vehicle_id === v.vehicle_id)
      .reduce((s, p) => s + +p.vol_m3, 0);
    return (
      usedPeso + this.totalSelectedPeso <= +v.cap_peso_kg &&
      usedVol + this.totalSelectedVol <= +v.cap_vol_m3
    );
  }

  get capacityWarning(): string | null {
    if (!this.targetVehicleId) return null;
    const v = this.vehicleMap[this.targetVehicleId];
    if (!v) return null;
    if (!this.canFit(v)) {
      return `La selección excede la capacidad de ${v.vehicle_id} (${v.cap_peso_kg} kg / ${v.cap_vol_m3} m³)`;
    }
    return null;
  }

  getPesoPercent(a: Assignment) {
    const cap = +this.vehicleMap[a.vehicle_id]?.cap_peso_kg || 1;
    return Math.min(100, (a.totalPeso / cap) * 100);
  }
  getVolPercent(a: Assignment) {
    const cap = +this.vehicleMap[a.vehicle_id]?.cap_vol_m3 || 1;
    return Math.min(100, (a.totalVol / cap) * 100);
  }
  getPesoClass(a: Assignment) {
    const pct = this.getPesoPercent(a);
    return pct >= 100 ? 'fill-over' : pct >= 75 ? 'fill-mid' : 'fill-ok';
  }
  getVolClass(a: Assignment) {
    const pct = this.getVolPercent(a);
    return pct >= 100 ? 'fill-over' : pct >= 75 ? 'fill-mid' : 'fill-ok';
  }

  // ── Assignment actions ─────────────────────────────────────────────

  async assignPallets() {
    if (!this.targetVehicleId || this.selectedPallets.length === 0) return;
    if (this.capacityWarning) {
      this.showAlert('danger', this.capacityWarning);
      return;
    }
    this.saving = true;
    try {
      const ids = this.selectedPallets.map((p) => p.pallet_id);
      const { error } = await this.supabase
        .from('pallets')
        .update({ status: 'ASIGNADO', assigned_vehicle_id: this.targetVehicleId })
        .in('pallet_id', ids);
      if (error) throw error;

      // update local state
      ids.forEach((id) => {
        const p = this.pallets.find((x) => x.pallet_id === id);
        if (p) {
          p.status = 'ASIGNADO';
          p.assigned_vehicle_id = this.targetVehicleId;
        }
      });

      this.showAlert('success', `${ids.length} pallet(s) asignados a ${this.targetVehicleId}`);
      this.clearSelection();
    } catch (err: any) {
      this.showAlert('danger', `Error al asignar: ${err.message}`);
    } finally {
      this.saving = false;
    }
  }

  async unassignPallet(p: Pallet) {
    try {
      const { error } = await this.supabase
        .from('pallets')
        .update({ status: 'PENDIENTE', assigned_vehicle_id: null })
        .eq('pallet_id', p.pallet_id);
      if (error) throw error;
      p.status = 'PENDIENTE';
      p.assigned_vehicle_id = null;
      this.showAlert('info', `${p.pallet_id} regresado a pendientes`);
    } catch (err: any) {
      this.showAlert('danger', `Error: ${err.message}`);
    }
  }

  async unassignAll(vehicleId: string) {
    const ids = this.assignedPallets
      .filter((p) => p.assigned_vehicle_id === vehicleId)
      .map((p) => p.pallet_id);
    if (!ids.length) return;
    try {
      const { error } = await this.supabase
        .from('pallets')
        .update({ status: 'PENDIENTE', assigned_vehicle_id: null })
        .in('pallet_id', ids);
      if (error) throw error;
      ids.forEach((id) => {
        const p = this.pallets.find((x) => x.pallet_id === id);
        if (p) {
          p.status = 'PENDIENTE';
          p.assigned_vehicle_id = null;
        }
      });
      this.showAlert('info', `${ids.length} pallets desasignados de ${vehicleId}`);
    } catch (err: any) {
      this.showAlert('danger', `Error: ${err.message}`);
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────

  private showAlert(type: 'success' | 'danger' | 'info', message: string) {
    this.alert = { type, message };
    setTimeout(() => {
      if (this.alert?.message === message) this.alert = null;
    }, 4000);
  }
}
