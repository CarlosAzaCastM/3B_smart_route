export interface Store {
  store_id: string;
  name: string;
  address: string;
  borough: string;
  lat: number;
  lon: number;
  region_id: number;
  region_name: string;
}

export interface Truck {
  vehicle_id: string;
  tipo: string;
  cap_peso_kg: number;
  cap_vol_m3: number;
  status: string;
}

export interface Pallet {
  pallet_id: string;
  destino_store_id: string;
  peso_kg: number;
  vol_m3: number;
  sku_count: number;
  status: string;
}

export interface Route {
  route_id: string;
  vehicle_id: string;
  status: string;
  total_peso_kg: number;
  total_vol_m3: number;
}
