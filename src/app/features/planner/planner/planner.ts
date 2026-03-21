import { Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Component({
  selector: 'app-route-generator',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="route-container">
      <div class="route-header">
        <h3><i class="bi bi-map me-2"></i>Ruta de Entrega: {{ vehicleId }}</h3>
        <div *ngIf="stops.length > 0" class="route-meta">
          <span class="badge bg-primary">{{ stops.length }} Paradas</span>
          <span class="ms-2 text-muted small">Optimizado por Google Maps</span>
        </div>
      </div>

      <div
        id="map"
        style="height: 450px; width: 100%; border-radius: 12px; border: 1px solid #30363d;"
      ></div>

      <div class="route-itinerary mt-3">
        <div *ngFor="let stop of stops; let i = index" class="itinerary-item">
          <div class="stop-number">{{ i + 1 }}</div>
          <div class="stop-info">
            <div class="stop-name">{{ stop.storeName }}</div>
            <div class="stop-address">{{ stop.address }}</div>
            <div class="stop-pallets">
              <span *ngFor="let pid of stop.palletIds" class="badge-pallet">{{ pid }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .route-container {
        background: #161b22;
        padding: 1.5rem;
        border-radius: 8px;
        color: #e6edf3;
      }
      .itinerary-item {
        display: flex;
        gap: 1rem;
        padding: 1rem;
        border-bottom: 1px solid #30363d;
        align-items: flex-start;
      }
      .stop-number {
        background: #f0883e;
        color: white;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.8rem;
        font-weight: bold;
      }
      .stop-name {
        font-weight: bold;
        color: #58a6ff;
      }
      .stop-address {
        font-size: 0.8rem;
        color: #8b949e;
      }
      .badge-pallet {
        font-size: 0.65rem;
        background: #21262d;
        border: 1px solid #30363d;
        padding: 2px 6px;
        border-radius: 4px;
        margin-right: 4px;
        color: #f0883e;
      }
    `,
  ],
})
export class PlannerComponent implements OnInit, OnChanges {
  @Input() vehicleId: string = ''; // ID del vehículo para filtrar

  private supabase: SupabaseClient;
  private map!: google.maps.Map;
  private directionsService!: google.maps.DirectionsService;
  private directionsRenderer!: google.maps.DirectionsRenderer;
  stops: any[] = [];

  constructor() {
    this.supabase = createClient(
      'https://iwtuuifjhrgimzosxjjs.supabase.co',
      'sb_publishable_0JlbsFtwXdQ1rDX9D4Qmrw__e2C_61h',
    );
  }

  async ngOnInit() {
    this.initMap();
  }

  async ngOnChanges(changes: SimpleChanges) {
    if (changes['vehicleId'] && this.vehicleId) {
      await this.calculateRoute();
    }
  }

  initMap() {
    const mapOptions: google.maps.MapOptions = {
      center: { lat: 19.4326, lng: -99.1332 }, // CDMX
      zoom: 12,
      styles: [
        /* Puedes añadir un estilo oscuro aquí para que combine con tu UI */
      ],
    };
    this.map = new google.maps.Map(document.getElementById('map') as HTMLElement, mapOptions);
    this.directionsRenderer.setMap(this.map);
  }

  async calculateRoute() {
    try {
      // 1. Obtener pallets del vehículo
      const { data: pallets } = await this.supabase
        .from('pallets')
        .select('pallet_id, destino_store_id')
        .eq('assigned_vehicle_id', this.vehicleId);

      if (!pallets || pallets.length === 0) return;

      // 2. Obtener info de las tiendas involucradas
      const storeIds = [...new Set(pallets.map((p) => p.destino_store_id))];
      const { data: stores } = await this.supabase
        .from('stores')
        .select('*')
        .in('store_id', storeIds);

      if (!stores) return;

      // 3. Mapear paradas
      this.stops = stores.map((s) => ({
        storeId: s.store_id,
        storeName: s.name,
        address: s.address,
        location: { lat: parseFloat(s.lat), lng: parseFloat(s.lon) },
        palletIds: pallets.filter((p) => p.destino_store_id === s.store_id).map((p) => p.pallet_id),
      }));

      this.drawRoute();
    } catch (error) {
      console.error('Error generando ruta:', error);
    }
  }

  drawRoute() {
    if (this.stops.length < 1) return;

    // El origen podría ser tu CEDIS (Almacén Central)
    const origin = { lat: 19.45, lng: -99.18 }; // Ejemplo CEDIS

    const waypoints = this.stops.map((stop) => ({
      location: stop.location,
      stopover: true,
    }));

    this.directionsService.route(
      {
        origin: origin,
        destination: waypoints[waypoints.length - 1].location,
        waypoints: waypoints.slice(0, -1),
        optimizeWaypoints: true,
        travelMode: google.maps.TravelMode.DRIVING,
      },
      (response: any, status: any) => {
        if (status === 'OK' && response) {
          this.directionsRenderer.setDirections(response);
        }
      },
    );
  }
}
