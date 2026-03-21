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
  templateUrl: 'pallet-assignment.html',
  styleUrl: 'pallet-assignment.css',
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

      const [{ error: palletError }, { error: truckError }] = await Promise.all([
        this.supabase
          .from('pallets')
          .update({ status: 'ASIGNADO', assigned_vehicle_id: this.targetVehicleId })
          .in('pallet_id', ids),
        this.supabase
          .from('trucks')
          .update({ status: 'EN_USO' })
          .eq('vehicle_id', this.targetVehicleId),
      ]);

      if (palletError) throw palletError;
      if (truckError) throw truckError;

      // update local state - pallets
      ids.forEach((id) => {
        const p = this.pallets.find((x) => x.pallet_id === id);
        if (p) {
          p.status = 'ASIGNADO';
          p.assigned_vehicle_id = this.targetVehicleId;
        }
      });

      // update local state - truck
      const truck = this.vehicles.find((v) => v.vehicle_id === this.targetVehicleId);
      if (truck) truck.status = 'EN_USO';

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
      const [{ error: palletError }, { error: truckError }] = await Promise.all([
        this.supabase
          .from('pallets')
          .update({ status: 'PENDIENTE', assigned_vehicle_id: null })
          .in('pallet_id', ids),
        this.supabase.from('trucks').update({ status: 'DISPONIBLE' }).eq('vehicle_id', vehicleId),
      ]);

      if (palletError) throw palletError;
      if (truckError) throw truckError;

      ids.forEach((id) => {
        const p = this.pallets.find((x) => x.pallet_id === id);
        if (p) {
          p.status = 'PENDIENTE';
          p.assigned_vehicle_id = null;
        }
      });

      // update local state - truck
      const truck = this.vehicles.find((v) => v.vehicle_id === vehicleId);
      if (truck) truck.status = 'DISPONIBLE';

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
