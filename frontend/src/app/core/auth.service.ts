import { Injectable, computed, signal } from '@angular/core';
import { normalizeAvatar, type AvatarConfig } from '@shared/index';
import { authFetch, setAuthToken } from './auth-token';

export interface AccountUser {
  id: string;
  username: string;
  avatar: AvatarConfig;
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
    this.restorePromise = authFetch('/api/auth/me')
      .then(async (response) => {
        if (!response.ok) {
          setAuthToken(null);
          this.user.set(null);
          return;
        }
        const data = (await response.json()) as { user?: Partial<AccountUser> };
        this.user.set(data.user ? this.normalizeUser(data.user) : null);
      })
      .catch(() => this.user.set(null))
      .finally(() => this.loading.set(false));
    return this.restorePromise;
  }

  async register(username: string, password: string, avatar?: AvatarConfig): Promise<string | null> {
    return this.authenticate('/api/auth/register', username, password, avatar);
  }

  async login(username: string, password: string): Promise<string | null> {
    return this.authenticate('/api/auth/login', username, password);
  }

  async updateAvatar(avatar: AvatarConfig): Promise<string | null> {
    try {
      const response = await authFetch('/api/auth/avatar', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(avatar),
      });
      const data = (await response.json().catch(() => ({}))) as {
        user?: Partial<AccountUser>;
        error?: string;
      };
      if (!response.ok || !data.user) {
        return data.error ?? 'No se pudo guardar el avatar.';
      }
      this.user.set(this.normalizeUser(data.user));
      return null;
    } catch {
      return 'No se pudo conectar con el servidor.';
    }
  }

  async logout(): Promise<void> {
    try {
      await authFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
      this.user.set(null);
    }
  }

  private async authenticate(
    endpoint: string,
    username: string,
    password: string,
    avatar?: AvatarConfig,
  ): Promise<string | null> {
    try {
      const response = await authFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, avatar }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        user?: Partial<AccountUser>;
        token?: string;
        error?: string;
      };
      if (!response.ok || !data.user) {
        return data.error ?? 'No se pudo completar la operación.';
      }
      if (data.token) setAuthToken(data.token);
      this.user.set(this.normalizeUser(data.user));
      return null;
    } catch {
      return 'No se pudo conectar con el servidor.';
    }
  }

  private normalizeUser(user: Partial<AccountUser>): AccountUser {
    return {
      id: user.id ?? '',
      username: user.username ?? '',
      avatar: normalizeAvatar(user.avatar),
    };
  }
}
