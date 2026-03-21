import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { Store, Truck, Pallet, Route } from '../models/logistics.models';

@Injectable({
  providedIn: 'root',
})
export class LogisticsService {
  private supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
  }

  // ==========================================
  // LECTURA DE DATOS (Para el Dashboard CORE)
  // ==========================================

  async getStores(): Promise<Store[]> {
    const { data, error } = await this.supabase.from('stores').select('*');

    if (error) {
      console.error('Error obteniendo tiendas:', error);
      return [];
    }
    return data as Store[];
  }

  async getAvailableTrucks(): Promise<Truck[]> {
    const { data, error } = await this.supabase
      .from('trucks')
      .select('*')
      .eq('status', 'DISPONIBLE');

    if (error) {
      console.error('Error obteniendo camiones:', error);
      return [];
    }
    return data as Truck[];
  }

  async getPendingPallets(): Promise<Pallet[]> {
    const { data, error } = await this.supabase
      .from('pallets')
      .select(
        `
        *,
        stores (name, lat, lon) 
      `,
      ) // 💡 Truco: Hacemos un JOIN automático con la tienda para saber a dónde va
      .eq('status', 'PENDIENTE');

    if (error) {
      console.error('Error obteniendo tarimas:', error);
      return [];
    }
    return data;
  }

  async getActiveRoutes(): Promise<any[]> {
    const { data, error } = await this.supabase
      .from('routes')
      .select(
        `
        *,
        trucks (tipo, cap_peso_kg, cap_vol_m3),
        route_stops (
          stop_sequence,
          stores (name, address)
        )
      `,
      )
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error obteniendo rutas:', error);
      return [];
    }
    return data;
  }

  // ==========================================
  // MILLA EXTRA: Rastreo en Tiempo Real
  // ==========================================

  /**
   * Se suscribe a los cambios en la tabla 'live_tracking'
   * @param callback Función que se ejecuta cada que hay una nueva coordenada
   */
  subscribeToLiveTracking(callback: (payload: any) => void) {
    return this.supabase
      .channel('public:live_tracking')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'live_tracking',
        },
        (payload) => {
          callback(payload.new);
        },
      )
      .subscribe();
  }

  subscribeToDashboardChanges(callback: () => void) {
    // Creamos un canal para escuchar varias tablas a la vez
    return this.supabase
      .channel('dashboard_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pallets' }, () => callback())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trucks' }, () => callback())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'routes' }, () => callback())
      .subscribe();
  }
}
