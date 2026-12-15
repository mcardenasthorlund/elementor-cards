import { Injectable, computed, signal } from '@angular/core';

export interface AccountUser {
  id: string;
  username: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly user = signal<AccountUser | null>(null);
  readonly loading = signal(true);
  private restorePromise: Promise<void> | null = null;

  readonly isLoggedIn = computed(() => Boolean(this.user()));

  constructor() {
    void this.restore();
  }

  restore(): Promise<void> {
    if (this.restorePromise) return this.restorePromise;
    this.restorePromise = fetch('/api/auth/me', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) {
          this.user.set(null);
          return;
        }
        const data = (await response.json()) as { user?: AccountUser };
        this.user.set(data.user ?? null);
      })
      .catch(() => this.user.set(null))
      .finally(() => this.loading.set(false));
    return this.restorePromise;
  }

  async register(username: string, password: string): Promise<string | null> {
    return this.authenticate('/api/auth/register', username, password);
  }

  async login(username: string, password: string): Promise<string | null> {
    return this.authenticate('/api/auth/login', username, password);
  }

  async logout(): Promise<void> {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } finally {
      this.user.set(null);
    }
  }

  private async authenticate(
    endpoint: string,
    username: string,
    password: string,
  ): Promise<string | null> {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        user?: AccountUser;
        error?: string;
      };
      if (!response.ok || !data.user) {
        return data.error ?? 'No se pudo completar la operación.';
      }
      this.user.set(data.user);
      return null;
    } catch {
      return 'No se pudo conectar con el servidor.';
    }
  }
}
