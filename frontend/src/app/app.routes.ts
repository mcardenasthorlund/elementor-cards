import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'game',
    loadComponent: () =>
      import('./features/game/game-board.component').then((m) => m.GameBoardComponent),
  },
  { path: '**', redirectTo: '' },
];
