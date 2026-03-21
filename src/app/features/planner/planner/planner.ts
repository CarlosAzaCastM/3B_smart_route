import { Component, OnInit, OnDestroy, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

declare global {
  interface Window {
    initMap: () => void;
    google: any;
  }
}

@Component({
  selector: 'app-route-planner',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="container">
      <h2>📍 Planificador de Rutas Reales</h2>

      <div class="status-panel">{{ statusMessage }}</div>

      <div id="map"></div>

      <div class="error-log" *ngIf="showError">
        {{ errorMessage }}
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        padding: 20px;
        background-color: #f0f2f5;
        min-height: 100vh;
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        box-sizing: border-box;
      }
      .container {
        max-width: 1100px;
        margin: auto;
        background: white;
        padding: 25px;
        border-radius: 15px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
      }
      h2 {
        color: #1a73e8;
        margin-top: 0;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .status-panel {
        padding: 15px;
        background: #e8f0fe;
        border-radius: 8px;
        margin-bottom: 15px;
        font-weight: 500;
        color: #1967d2;
      }
      #map {
        height: 600px;
        width: 100%;
        border-radius: 10px;
        border: 1px solid #ddd;
        margin-top: 15px;
      }
      .error-log {
        padding: 15px;
        background: #fce8e6;
        border-left: 5px solid #d93025;
        color: #a50e0e;
        margin-top: 15px;
        border-radius: 4px;
      }
    `,
  ],
})
export class PlannerComponent implements OnInit, OnDestroy {
  private readonly SUPABASE_URL = 'https://iwtuuifjhrgimzosxjjs.supabase.co';
  private readonly SUPABASE_KEY = 'sb_publishable_0JlbsFtwXdQ1rDX9D4Qmrw__e2C_61h';
  private supabase: SupabaseClient;

  statusMessage = 'Iniciando conexión con Supabase...';
  errorMessage = '';
  showError = false;

  private map: any;
  private directionsService: any;
  private directionsRenderer: any;

  constructor(private ngZone: NgZone) {
    this.supabase = createClient(this.SUPABASE_URL, this.SUPABASE_KEY);
  }

  ngOnInit(): void {
    this.loadGoogleMapsScript();
  }

  ngOnDestroy(): void {
    delete (window as any).initMap;
  }

  private loadGoogleMapsScript(): void {
    if (typeof window.google !== 'undefined' && window.google.maps) {
      this.initMap();
      return;
    }

    window.initMap = () => {
      this.ngZone.run(() => this.initMap());
    };

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=AIzaSyCrnxSAacE1dgCNhEW8HzXj5znhOW2oV3s&callback=initMap`;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  private initMap(): void {
    const google = window.google;

    this.directionsService = new google.maps.DirectionsService();
    this.directionsRenderer = new google.maps.DirectionsRenderer();

    this.map = new google.maps.Map(document.getElementById('map'), {
      zoom: 11,
      center: { lat: 19.4326, lng: -99.1332 },
      mapId: 'DEMO_MAP_ID',
    });

    this.directionsRenderer.setMap(this.map);
    this.procesarDatosDeLogistica();
  }

  private async procesarDatosDeLogistica(): Promise<void> {
    try {
      this.statusMessage = 'Consultando pallets asignados...';

      const { data: pallets, error: pError } = await this.supabase
        .from('pallets')
        .select('destino_store_id')
        .eq('status', 'ASIGNADO');

      if (pError) throw new Error('Error en Pallets: ' + pError.message);
      if (!pallets || pallets.length === 0) {
        this.statusMessage = "No se encontraron pallets con estatus 'ASIGNADO'.";
        return;
      }

      const idsTiendas = [...new Set(pallets.map((p: any) => p.destino_store_id))];
      console.log('Tiendas a visitar:', idsTiendas);

      this.statusMessage = `Obteniendo direcciones para ${idsTiendas.length} tiendas...`;

      const { data: stores, error: sError } = await this.supabase
        .from('stores')
        .select('address, name')
        .in('store_id', idsTiendas);

      if (sError) throw new Error('Error en Stores: ' + sError.message);
      if (!stores || stores.length === 0) {
        this.statusMessage = 'No se encontraron tiendas para los pallets asignados.';
        return;
      }

      const direcciones: string[] = stores.map(
        (s: any) => `${s.address}, Ciudad de México, México`,
      );

      if (direcciones.length < 2) {
        this.statusMessage = 'Se requieren al menos 2 puntos para trazar la ruta.';
        return;
      }

      this.statusMessage = 'Calculando ruta óptima en CDMX...';

      const google = window.google;
      const request = {
        origin: direcciones[0],
        destination: direcciones[direcciones.length - 1],
        waypoints: direcciones.slice(1, -1).map((dir: string) => ({
          location: dir,
          stopover: true,
        })),
        optimizeWaypoints: true,
        travelMode: google.maps.TravelMode.DRIVING,
      };

      this.directionsService.route(request, (result: any, status: string) => {
        this.ngZone.run(() => {
          if (status === 'OK') {
            this.directionsRenderer.setDirections(result);
            this.statusMessage = `✅ Ruta generada con ${direcciones.length} paradas.`;
            this.showError = false;
          } else {
            this.setError('Google Maps no pudo trazar la ruta: ' + status);
          }
        });
      });
    } catch (err: any) {
      console.error(err);
      this.setError(err.message);
    }
  }

  private setError(message: string): void {
    this.statusMessage = 'Hubo un problema.';
    this.errorMessage = 'Detalle: ' + message;
    this.showError = true;
  }
}
