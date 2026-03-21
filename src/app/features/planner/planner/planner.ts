import {
  Component,
  Input,
  OnInit,
  OnChanges,
  SimpleChanges,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../../environments/environment';
import { DATA_SET } from '../../../core/data/dataset';

@Component({
  selector: 'app-route-generator',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="route-container">
      <div class="route-header">
        <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <h3 class="m-0">
            <i class="bi bi-geo-alt-fill me-2" style="color: #f0883e;"></i>Planificador de Rutas
            Lineales
          </h3>
          <div *ngIf="stops.length > 0" class="route-meta d-flex align-items-center gap-2">
            <span class="badge bg-primary fs-6">{{ stops.length }} Paradas</span>
            <span class="text-success fw-bold flash-text" *ngIf="isOptimized">
              <i class="bi bi-magic me-1"></i>Ruta Optimizada (Punto a Punto)
            </span>
          </div>
        </div>

        <div class="simulator-controls p-3 mb-3">
          <strong class="d-block mb-2 step-title">
            <i class="bi bi-building-fill me-2"></i>{{ CEDIS_INFO.name }}
          </strong>
          <p class="text-muted small mb-3">
            <i class="bi bi-pin-map-fill me-1"></i>{{ CEDIS_INFO.address }}
          </p>

          <div class="d-flex gap-2 flex-wrap">
            <button
              class="tr-btn"
              [class.tr-btn-active]="activeSim === 1"
              (click)="simulateRegion(1)"
            >
              Centro (5)
            </button>
            <button
              class="tr-btn"
              [class.tr-btn-active]="activeSim === 2"
              (click)="simulateRegion(2)"
            >
              Norte (4)
            </button>
            <button
              class="tr-btn"
              [class.tr-btn-active]="activeSim === 3"
              (click)="simulateRegion(3)"
            >
              Sur/Oriente (11)
            </button>
            <button
              class="tr-btn tr-btn-warning"
              [class.tr-btn-active]="activeSim === 0"
              (click)="simulateRegion(0)"
            >
              Todas (20)
            </button>

            <span class="ms-auto" *ngIf="vehicleId">
              <span class="text-muted small">Vehículo: </span
              ><span class="text-white fw-bold">{{ vehicleId }}</span>
            </span>
          </div>
        </div>
      </div>

      <div style="position: relative;">
        <div *ngIf="isCalculating" class="overlay-calculating">
          <div class="spinner-border text-warning" role="status"></div>
          <span class="ms-2 fw-bold">Calculando ruta lineal...</span>
        </div>
        <div id="planner-map" class="map-box"></div>
      </div>

      <div class="route-itinerary mt-4">
        <h5 class="mb-3 text-white"><i class="bi bi-list-ol me-2"></i>Itinerario de Entrega</h5>
        <div *ngIf="stops.length === 0 && !isCalculating" class="text-muted py-3 px-2">
          No hay paradas generadas. Selecciona una región para simular.
        </div>
        <div class="itinerary-grid">
          <div *ngFor="let stop of stops; let i = index" class="itinerary-item">
            <div class="stop-number">{{ i + 1 }}</div>
            <div class="stop-info">
              <div class="d-flex justify-content-between">
                <div class="stop-name">{{ stop.storeName }}</div>
                <div *ngIf="stop.region" class="stop-region badge-pallet">{{ stop.region }}</div>
              </div>
              <div class="stop-address">{{ stop.address }}</div>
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
        font-family: 'Syne', sans-serif;
      }
      .simulator-controls {
        background: rgba(88, 166, 255, 0.05);
        border: 1px solid #30363d;
        border-radius: 8px;
      }
      .step-title {
        color: #58a6ff;
        font-size: 0.95rem;
      }
      .tr-btn {
        background: transparent;
        color: #e6edf3;
        border: 1px solid #30363d;
        border-radius: 6px;
        padding: 0.4rem 0.8rem;
        cursor: pointer;
        transition: 0.2s;
      }
      .tr-btn:hover {
        border-color: #58a6ff;
        color: #58a6ff;
      }
      .tr-btn-active {
        background: rgba(88, 166, 255, 0.15);
        border-color: #58a6ff;
        color: #58a6ff;
      }
      .tr-btn-warning:hover {
        border-color: #e12121;
        color: #e12121;
      }
      .tr-btn-warning.tr-btn-active {
        background: rgba(240, 136, 62, 0.15);
        border-color: #e12121;
        color: #e12121;
      }
      .map-box {
        height: 450px;
        width: 100%;
        border-radius: 12px;
        border: 1px solid #30363d;
      }
      .overlay-calculating {
        position: absolute;
        inset: 0;
        background: rgba(13, 17, 23, 0.8);
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 12px;
        backdrop-filter: blur(2px);
      }
      .itinerary-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 1rem;
      }
      .itinerary-item {
        display: flex;
        gap: 0.75rem;
        padding: 1rem;
        background: #0d1117;
        border: 1px solid #30363d;
        border-radius: 8px;
        transition: 0.2s;
      }
      .itinerary-item:hover {
        border-color: #58a6ff;
        transform: translateY(-2px);
      }
      .stop-number {
        background: #d41010;
        color: white;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 800;
        box-shadow: 0 0 8px rgba(240, 136, 62, 0.3);
      }
      .stop-name {
        font-weight: 700;
        color: #58a6ff;
        font-size: 0.9rem;
      }
      .stop-address {
        font-size: 0.75rem;
        color: #8b949e;
      }
      .badge-pallet {
        font-size: 0.65rem;
        background: #21262d;
        border: 1px solid #30363d;
        padding: 2px 6px;
        border-radius: 4px;
        color: #ea1c15;
      }
      .flash-text {
        animation: pulse 2s infinite;
      }
      @keyframes pulse {
        0%,
        100% {
          opacity: 0.7;
        }
        50% {
          opacity: 1;
        }
      }
    `,
  ],
})
export class PlannerComponent implements OnInit, OnChanges {
  @Input() vehicleId: string = '';
  private supabase: SupabaseClient;
  private map!: google.maps.Map;
  private directionsService: google.maps.DirectionsService;
  private directionsRenderer: google.maps.DirectionsRenderer;

  stops: any[] = [];
  activeSim: number | null = null;
  isCalculating = false;
  isOptimized = false;

  readonly CEDIS_INFO = {
    id: 'CEDIS_CDMX_01',
    name: 'CEDIS Central Tiendas 3B',
    address: 'Av. Central de Abastos 100, Iztapalapa, CDMX',
    location: { lat: 19.37194, lng: -99.08475 },
  };

  constructor(private cdr: ChangeDetectorRef) {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
    this.directionsService = new google.maps.DirectionsService();
    this.directionsRenderer = new google.maps.DirectionsRenderer({
      suppressMarkers: false,
      preserveViewport: false,
      polylineOptions: {
        strokeColor: '#ea1f18',
        strokeOpacity: 1.0,
        strokeWeight: 6,
        zIndex: 100,
      },
    });
  }

  async ngOnInit() {
    this.initMap();
  }

  async ngOnChanges(changes: SimpleChanges) {
    if (changes['vehicleId'] && this.vehicleId) {
      this.activeSim = null;
      await this.calculateRouteFromSupabase();
    }
  }

  initMap() {
    const mapOptions: google.maps.MapOptions = {
      center: this.CEDIS_INFO.location,
      zoom: 12,
      styles: [
        { elementType: 'geometry', stylers: [{ color: '#212121' }] },
        { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#2c2c2c' }] },
        { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
      ],
    };
    this.map = new google.maps.Map(
      document.getElementById('planner-map') as HTMLElement,
      mapOptions,
    );
    this.directionsRenderer.setMap(this.map);
  }

  async calculateRouteFromSupabase() {
    try {
      this.isCalculating = true;
      const { data: pallets } = await this.supabase
        .from('pallets')
        .select('pallet_id, destino_store_id')
        .eq('assigned_vehicle_id', this.vehicleId);

      if (!pallets || pallets.length === 0) {
        this.isCalculating = false;
        return;
      }

      const storeIds = [...new Set(pallets.map((p) => p.destino_store_id))];
      const { data: stores } = await this.supabase
        .from('stores')
        .select('*')
        .in('store_id', storeIds);

      if (!stores) {
        this.isCalculating = false;
        return;
      }

      this.stops = stores.map((s) => ({
        storeId: s.store_id,
        storeName: s.name,
        address: s.address,
        location: { lat: parseFloat(s.lat), lng: parseFloat(s.lon) },
        palletIds: pallets.filter((p) => p.destino_store_id === s.store_id).map((p) => p.pallet_id),
      }));

      this.drawAndOptimizeRoute();
    } catch (error) {
      console.error(error);
      this.isCalculating = false;
    }
  }

  simulateRegion(regionId: number) {
    this.activeSim = regionId;
    this.vehicleId = '';
    this.isCalculating = true;
    this.isOptimized = false;
    this.cdr.detectChanges();

    setTimeout(() => {
      const filteredData =
        regionId === 0 ? DATA_SET : DATA_SET.filter((s) => s.region_id === regionId);
      this.stops = filteredData.map((s) => ({
        storeId: s.store_id,
        storeName: s.name,
        address: s.address,
        region: s.region_name,
        location: { lat: s.lat, lng: s.lon },
        palletIds: [],
      }));
      this.drawAndOptimizeRoute();
    }, 400);
  }

  drawAndOptimizeRoute() {
    this.directionsRenderer.setDirections({ routes: [] } as any);

    if (this.stops.length < 1) {
      this.isCalculating = false;
      return;
    }

    // LÓGICA DE RUTA LINEAL:
    // 1. El destino será la última tienda de la lista original.
    // 2. Los waypoints serán todas las tiendas excepto la última.
    const lastIndex = this.stops.length - 1;
    const finalDestination = this.stops[lastIndex].location;

    const waypoints = this.stops.slice(0, lastIndex).map((stop) => ({
      location: stop.location,
      stopover: true,
    }));

    this.directionsService.route(
      {
        origin: this.CEDIS_INFO.location,
        destination: finalDestination, // Ya no regresa al CEDIS
        waypoints: waypoints,
        optimizeWaypoints: true,
        travelMode: google.maps.TravelMode.DRIVING,
        provideRouteAlternatives: false,
      },
      (response, status) => {
        this.isCalculating = false;
        if (status === google.maps.DirectionsStatus.OK && response) {
          this.directionsRenderer.setDirections(response);
          this.isOptimized = true;

          const route = response.routes[0];
          if (route && route.waypoint_order) {
            const originalStops = [...this.stops];
            const optimized = [];

            // Waypoint_order contiene los índices de los waypoints (slice 0 a lastIndex)
            for (let i = 0; i < route.waypoint_order.length; i++) {
              optimized.push(originalStops[route.waypoint_order[i]]);
            }
            // Añadimos el destino final que separamos al inicio
            optimized.push(originalStops[lastIndex]);

            this.stops = optimized;
          }
        }
        this.cdr.detectChanges();
      },
    );
  }
}
