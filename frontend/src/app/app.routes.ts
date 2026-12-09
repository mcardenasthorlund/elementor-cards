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
  {
    path: 'online',
    loadComponent: () =>
      import('./features/online/online-lobby.component').then((m) => m.OnlineLobbyComponent),
  },
  {
    path: 'royale',
    loadComponent: () =>
      import('./features/online/online-lobby.component').then((m) => m.OnlineLobbyComponent),
  },
  {
    path: 'online/game',
    loadComponent: () =>
      import('./features/online/online-game-board.component').then(
        (m) => m.OnlineGameBoardComponent,
      ),
  },
  {
    path: 'royale/game',
    loadComponent: () =>
      import('./features/online/online-game-board.component').then(
        (m) => m.OnlineGameBoardComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
