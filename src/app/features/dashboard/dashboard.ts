import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { forkJoin, from } from 'rxjs';
import { LogisticsService } from '../../core/services/logistics.service';

@Component({
  selector: 'app-dashboard',
  template: `
    <div class="p-6">
      <h1 class="text-2xl font-bold mb-4">Centro de Control Logístico</h1>

      <div class="grid grid-cols-3 gap-4 mb-8">
        <div class="p-4 bg-white shadow rounded">
          <h3>Tarimas Pendientes</h3>
          <p class="text-3xl font-bold text-red-600">{{ pendingPallets }}</p>
        </div>
        <div class="p-4 bg-white shadow rounded">
          <h3>Camiones Disponibles</h3>
          <p class="text-3xl font-bold text-green-600">{{ availableTrucks }}</p>
        </div>
        <div class="p-4 bg-white shadow rounded">
          <h3>Rutas Activas</h3>
          <p class="text-3xl font-bold text-blue-600">{{ activeRoutes }}</p>
        </div>
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit, OnDestroy {
  // Agregamos OnDestroy
  pendingPallets = 0;
  availableTrucks = 0;
  activeRoutes = 0;

  private realtimeChannel: any; // Guardamos la suscripción de Supabase

  constructor(
    private logisticsService: LogisticsService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit() {
    // 1. Carga inicial
    this.loadData();

    // 2. Nos suscribimos a los cambios en tiempo real
    this.realtimeChannel = this.logisticsService.subscribeToDashboardChanges(() => {
      // Si algo cambia en Supabase, volvemos a consultar y Angular actualiza la UI
      console.log('¡Cambio detectado en BD! Recargando dashboard...');
      this.loadData();
    });
  }

  // Extraemos la lógica a un método reutilizable
  loadData() {
    forkJoin({
      pallets: from(this.logisticsService.getPendingPallets()),
      trucks: from(this.logisticsService.getAvailableTrucks()),
      routes: from(this.logisticsService.getActiveRoutes()),
    }).subscribe(({ pallets, trucks, routes }) => {
      this.pendingPallets = pallets.length;
      this.availableTrucks = trucks.length;
      this.activeRoutes = routes.length;

      this.cdr.detectChanges(); // Forzamos la actualización de la UI
    });
  }

  // Es buena práctica destruir el canal cuando sales del componente
  ngOnDestroy() {
    if (this.realtimeChannel) {
      this.realtimeChannel.unsubscribe();
    }
  }
}
