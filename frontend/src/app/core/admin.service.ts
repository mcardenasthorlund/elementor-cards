import { Injectable, signal } from '@angular/core';
import type { AvatarConfig, ServerStatus } from '@shared/index';

export interface AdminUser {
  id: string;
  username: string;
  avatar: AvatarConfig;
  disabled: boolean;
  createdAt: string;
  disabledAt?: string;
  lastLoginAt?: string;
  activeSessions: number;
  progress: { completed: string[]; current: string };
}

export interface AdminRoomPlayer {
  id: string;
  name: string;
  connected: boolean;
  ready: boolean;
  userId: string | null;
}

export interface AdminRoom {
  code: string;
  mode: 'duel' | 'royale';
  status: 'WAITING' | 'IN_PROGRESS' | 'FINISHED';
  maxPlayers: number;
  createdAt: number;
  lastActivity: number;
  players: AdminRoomPlayer[];
  game: {
    phase: string;
    turnNumber: number;
    activePlayer: string | null;
    winner: string | null;
  } | null;
}

export interface AdminStatus {
  server: { uptime: number; now: number; version: string };
  settings: { maxRooms: number; maintenance: boolean };
  publicStatus: ServerStatus;
  users: { total: number; active: number; disabled: number };
  rooms: { active: number; total: number; list: AdminRoom[] };
}

export type AdminSessionState = 'loading' | 'authenticated' | 'unauthenticated' | 'disabled';

export interface AdminResult {
  ok: boolean;
  status?: number;
  message?: string;
}

const jsonHeaders = { 'Content-Type': 'application/json' };

@Injectable({ providedIn: 'root' })
export class AdminService {
  readonly session = signal<AdminSessionState>('loading');
  readonly username = signal<string | null>(null);
  readonly status = signal<AdminStatus | null>(null);
  readonly users = signal<AdminUser[]>([]);
  readonly loading = signal(false);

  async checkSession(): Promise<void> {
    try {
      const response = await fetch('/api/admin/session', { credentials: 'include' });
      if (response.status === 503) {
        this.session.set('disabled');
        this.username.set(null);
        return;
      }
      if (!response.ok) {
        this.session.set('unauthenticated');
        this.username.set(null);
        return;
      }
      const data = (await response.json()) as { username?: string };
      this.username.set(data.username ?? null);
      this.session.set('authenticated');
    } catch {
      this.session.set('unauthenticated');
    }
  }

  async login(username: string, password: string): Promise<AdminResult> {
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'include',
        headers: jsonHeaders,
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) return { ok: false, status: response.status };
      const data = (await response.json()) as { username?: string };
      this.username.set(data.username ?? username);
      this.session.set('authenticated');
      return { ok: true };
    } catch {
      return { ok: false, status: 0 };
    }
  }

  async logout(): Promise<void> {
    try {
      await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' });
    } finally {
      this.clear();
      this.session.set('unauthenticated');
    }
  }

  async refreshAll(): Promise<void> {
    this.loading.set(true);
    try {
      await Promise.all([this.refreshStatus(), this.refreshUsers()]);
    } finally {
      this.loading.set(false);
    }
  }

  async refreshStatus(): Promise<void> {
    const result = await this.request<AdminStatus>('/api/admin/status');
    if (result.ok && result.data) this.status.set(result.data);
    if (result.status === 401) this.expire();
  }

  async refreshUsers(): Promise<void> {
    const result = await this.request<{ users: AdminUser[] }>('/api/admin/users');
    if (result.ok && result.data) this.users.set(result.data.users);
    if (result.status === 401) this.expire();
  }

  async createUser(username: string, password: string): Promise<AdminResult> {
    const result = await this.request<{ user: AdminUser }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    if (result.ok && result.data) {
      this.users.update((users) => [result.data!.user, ...users]);
      void this.refreshStatus();
      return { ok: true };
    }
    if (result.status === 401) this.expire();
    return { ok: false, status: result.status, message: result.message };
  }

  async updateUser(
    id: string,
    patch: { password?: string; disabled?: boolean },
  ): Promise<AdminResult> {
    const result = await this.request<{ user: AdminUser }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (result.ok && result.data) {
      const updated = result.data.user;
      this.users.update((users) => users.map((user) => (user.id === id ? updated : user)));
      void this.refreshStatus();
      return { ok: true };
    }
    if (result.status === 401) this.expire();
    return { ok: false, status: result.status, message: result.message };
  }

  async deleteUser(id: string): Promise<AdminResult> {
    const result = await this.request<void>(`/api/admin/users/${id}`, { method: 'DELETE' });
    if (result.ok) {
      this.users.update((users) => users.filter((user) => user.id !== id));
      void this.refreshStatus();
      return { ok: true };
    }
    if (result.status === 401) this.expire();
    return { ok: false, status: result.status, message: result.message };
  }

  async updateSettings(patch: {
    maxRooms?: number;
    maintenance?: boolean;
  }): Promise<AdminResult> {
    const result = await this.request<{
      settings: AdminStatus['settings'];
      publicStatus: ServerStatus;
    }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (result.ok && result.data) {
      this.status.update((status) =>
        status
          ? {
              ...status,
              settings: result.data!.settings,
              publicStatus: result.data!.publicStatus,
            }
          : status,
      );
      void this.refreshStatus();
      return { ok: true };
    }
    if (result.status === 401) this.expire();
    return { ok: false, status: result.status, message: result.message };
  }

  private async request<T>(
    url: string,
    init: RequestInit = {},
  ): Promise<{ ok: boolean; status?: number; data?: T; message?: string }> {
    try {
      const response = await fetch(url, {
        ...init,
        credentials: 'include',
        headers: { ...jsonHeaders, ...(init.headers ?? {}) },
      });
      if (response.status === 204) return { ok: response.ok, status: response.status };
      const data = (await response.json().catch(() => null)) as
        | (T & { error?: string })
        | null;
      if (!response.ok) {
        return { ok: false, status: response.status, message: data?.error };
      }
      return { ok: true, status: response.status, data: data ?? undefined };
    } catch {
      return { ok: false, status: 0 };
    }
  }

  private expire(): void {
    this.clear();
    this.session.set('unauthenticated');
  }

  private clear(): void {
    this.status.set(null);
    this.users.set([]);
    this.username.set(null);
  }
}
