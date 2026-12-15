<p align="center"><img src="public/logo.png" alt="3B Smart Route" width="120"></p>

# 3B Smart Route

Aplicación web de logística para consultar tiendas, camiones disponibles, tarimas pendientes y rutas activas, con actualizaciones en tiempo real desde Supabase.

<p align="center">
  <img src="https://img.shields.io/badge/Angular-21-DD0031?style=flat-square&logo=angular&logoColor=white" alt="Angular 21">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/Bootstrap-5.3-7952B3?style=flat-square&logo=bootstrap&logoColor=white" alt="Bootstrap 5.3">
  <img src="https://img.shields.io/badge/Google%20Maps-4285F4?style=flat-square&logo=googlemaps&logoColor=white" alt="Google Maps">
  <img src="https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest">
</p>

## Características principales

- **Dashboard de logística** (`/dashboard`): vista principal cargada de forma diferida (*lazy loading*) con los datos operativos.
- **Asignación de tarimas** (`/pallet-assignment`): módulo para trabajar con las tarimas (*pallets*) pendientes y su tienda destino.
- **Planificador** (`/planner`): módulo de planificación de rutas.
- **Datos en vivo desde Supabase**: tiendas, camiones con estado `DISPONIBLE`, tarimas con estado `PENDIENTE` y rutas activas con sus paradas, consultados mediante `@supabase/supabase-js`.
- **Actualizaciones en tiempo real**: suscripciones a cambios en las tablas `pallets`, `trucks` y `routes`, y rastreo en vivo mediante la tabla `live_tracking` (Supabase Realtime).
- **Mapa**: integración con la API de Google Maps JavaScript para representar ubicaciones.

## Tech Stack

- **Frontend:** Angular 21 (componentes *standalone* con carga diferida por ruta), TypeScript 5.9, Bootstrap 5.3 y RxJS.
- **Backend / base de datos:** Supabase (PostgreSQL + Realtime), con las tablas `stores`, `trucks`, `pallets`, `routes`, `route_stops` y `live_tracking`.
- **Mapas:** Google Maps JavaScript API.
- **Pruebas:** Vitest (a través de Angular CLI).

## Instalación y uso

Requisitos: Node.js y npm (el proyecto usa `package-lock.json`).

```bash
# Instalar dependencias
npm install

# Servidor de desarrollo (http://localhost:4200/)
npm start

# Compilar para producción (salida en dist/)
npm run build

# Ejecutar pruebas unitarias
npm test
```

También puedes usar Angular CLI directamente (`ng serve`, `ng build`, `ng test`, `ng generate component <nombre>`).

## Configuración

La conexión a Supabase se define en `src/environments/environment.ts` (y `environment.development.ts` para desarrollo) con estas claves:

- `supabaseUrl`
- `supabaseKey`

La clave de Google Maps se carga en `src/index.html`. Sustituye estos valores por los de tu propio proyecto antes de desplegar; no compartas claves privadas en el repositorio.

## Estructura del proyecto

```
src/app/
├── core/
│   ├── models/      # Store, Truck, Pallet, Route
│   └── services/    # LogisticsService (Supabase + Realtime)
└── features/
    ├── dashboard/
    ├── fleet/
    ├── pallet-assignment/
    ├── planner/
    └── tracking/
```
