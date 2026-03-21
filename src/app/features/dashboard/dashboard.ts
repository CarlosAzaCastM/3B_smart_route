import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { forkJoin, from } from 'rxjs';
import { LogisticsService } from '../../core/services/logistics.service';
import { RouterLink, RouterModule } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  imports: [RouterModule,RouterLink],
  templateUrl: 'dashboard.html',
  styleUrl: './dashboard.css'
})
export class DashboardComponent implements OnInit, OnDestroy {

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
