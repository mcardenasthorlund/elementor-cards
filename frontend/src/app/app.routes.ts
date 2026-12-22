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
  {
    path: 'story',
    loadComponent: () =>
      import('./features/story/story-map.component').then((m) => m.StoryMapComponent),
  },
  {
    path: 'story/:phaseId/volcan',
    loadComponent: () =>
      import('./features/story/story-volcano.component').then((m) => m.StoryVolcanoComponent),
  },
  {
    path: 'story/:phaseId/practica',
    loadComponent: () =>
      import('./features/story/story-practice.component').then((m) => m.StoryPracticeComponent),
  },
  {
    path: 'story/:phaseId',
    loadComponent: () =>
      import('./features/story/story-world.component').then((m) => m.StoryWorldComponent),
  },
  {
    path: 'admin',
    loadComponent: () => import('./features/admin/admin.component').then((m) => m.AdminComponent),
  },
  { path: '**', redirectTo: '' },
];
