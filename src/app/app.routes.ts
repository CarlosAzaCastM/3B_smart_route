import { Routes } from '@angular/router';
import { PalletAssignmentComponent } from './features/pallet-assignment/pallet-assignment';

export const routes: Routes = [
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.DashboardComponent),
  },
  {
    path: 'pallet-assigment',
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
