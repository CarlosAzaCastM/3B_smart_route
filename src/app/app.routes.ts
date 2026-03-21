import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.DashboardComponent),
  },
  {
    // CORREGIDO: "assignment" en lugar de "assigment"
    path: 'pallet-assignment',
    loadComponent: () =>
      import('./features/pallet-assignment/pallet-assignment').then(
        (m) => m.PalletAssignmentComponent,
      ),
  },
  {
    path: 'planner',
    loadComponent: () =>
      import('./features/planner/planner/planner').then((m) => m.PlannerComponent),
  },
];
