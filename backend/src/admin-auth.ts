import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface AdminAuthOptions {
  username?: string;
  password?: string;
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function safeEqual(left: string, right: string): boolean {
  const a = digest(left);
  const b = digest(right);
  return timingSafeEqual(a, b);
}

/**
 * Sesiones de administración independientes de las cuentas de jugadores.
 * Las credenciales vienen del entorno (o de opciones en tests); si no hay
 * contraseña configurada el panel queda deshabilitado.
 */
export class AdminAuth {
  readonly enabled: boolean;
  readonly username: string;
  private readonly password: string;
  private readonly sessions = new Map<string, { username: string; expiresAt: number }>();

  constructor(options: AdminAuthOptions = {}) {
    this.username = (options.username ?? process.env['ADMIN_USERNAME'] ?? 'admin').trim() || 'admin';
    this.password = options.password ?? process.env['ADMIN_PASSWORD'] ?? '';
    this.enabled = this.password.length > 0;
  }

  login(usernameInput: string, password: string): string | null {
    if (!this.enabled) return null;
    const usernameOk = safeEqual(usernameInput.trim(), this.username);
    const passwordOk = safeEqual(password, this.password);
    if (!usernameOk || !passwordOk) return null;

    const token = randomBytes(32).toString('base64url');
    this.sessions.set(token, {
      username: this.username,
      expiresAt: Date.now() + ADMIN_SESSION_TTL_MS,
    });
    return token;
  }

  verify(token: string | undefined): string | null {
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(token);
      return null;
    }
    return session.username;
  }

  logout(token: string | undefined): void {
    if (token) this.sessions.delete(token);
  }
}
