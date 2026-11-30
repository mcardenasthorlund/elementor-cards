import { Injectable, isDevMode, signal } from '@angular/core';

const UPDATE_CHECK_INTERVAL_MS = 60_000;

/**
 * Registra el service worker propio y avisa cuando hay una version nueva.
 *
 * El worker no cachea nada: todas las peticiones van a la red. La unica
 * responsabilidad de este servicio es detectar el worker en espera y dejar
 * que el usuario decida cuando activarlo.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  readonly updateAvailable = signal(false);

  private registration: ServiceWorkerRegistration | null = null;
  private intervalId: number | null = null;
  private started = false;
  private hadController = false;

  constructor() {
    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator) ||
      isDevMode()
    ) {
      return;
    }

    void this.start();
  }

  async checkForUpdate(): Promise<void> {
    if (!this.registration) return;

    try {
      await this.registration.update();
    } catch (error) {
      console.warn('No se pudo comprobar si hay una version nueva.', error);
    }

    if (this.registration.waiting) {
      this.updateAvailable.set(true);
    }
  }

  acceptUpdate(): void {
    const waiting = this.registration?.waiting;

    if (!waiting) {
      window.location.reload();
      return;
    }

    waiting.postMessage({ type: 'SKIP_WAITING' });
  }

  dismissUpdate(): void {
    this.updateAvailable.set(false);
  }

  private async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    this.hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Migracion desde el SW de Angular o actualizacion aceptada por el
      // usuario. En la primera instalacion no habia controlador: no recargar.
      if (this.hadController) {
        window.location.reload();
      }
    });

    document.addEventListener('visibilitychange', this.onVisibilityChange);

    try {
      const registration = await navigator.serviceWorker.register('/ngsw-worker.js', {
        updateViaCache: 'none',
      });

      this.registration = registration;
      this.watchRegistration(registration);
      await this.checkForUpdate();

      this.intervalId = window.setInterval(
        () => void this.checkForUpdate(),
        UPDATE_CHECK_INTERVAL_MS,
      );

      window.addEventListener('beforeunload', this.stop, { once: true });
    } catch (error) {
      console.error('No se pudo registrar el service worker.', error);
    }
  }

  private watchRegistration(registration: ServiceWorkerRegistration): void {
    if (registration.waiting) {
      this.updateAvailable.set(true);
    }

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;

      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && registration.waiting) {
          this.updateAvailable.set(true);
        }
      });
    });
  }

  private readonly onVisibilityChange = (): void => {
    if (document.visibilityState === 'visible') {
      void this.checkForUpdate();
    }
  };

  private readonly stop = (): void => {
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  };
}
