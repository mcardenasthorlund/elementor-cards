import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { normalizeAvatar, type AvatarConfig } from '../../shared/src/index';

const scrypt = promisify(scryptCallback);
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const VALID_USERNAME = /^[\p{L}\p{N}_-]{3,16}$/u;
const STORY_PHASE_IDS = new Set([
  'fuego',
  'agua',
  'tierra',
  'viento',
  'rayo',
  'hielo',
  'luz',
  'oscuridad',
  'gravedad',
  'arcoiris',
]);

export interface AccountUser {
  id: string;
  username: string;
  avatar: AvatarConfig;
}

export interface StoryProgress {
  completed: string[];
  current: string;
}

export interface AdminUserSummary {
  id: string;
  username: string;
  avatar: AvatarConfig;
  disabled: boolean;
  createdAt: string;
  disabledAt?: string;
  lastLoginAt?: string;
  activeSessions: number;
  progress: StoryProgress;
}

interface SessionRecord {
  tokenHash: string;
  expiresAt: number;
}

interface AccountRecord {
  id: string;
  username: string;
  normalized: string;
  passwordSalt: string;
  passwordHash: string;
  avatar?: AvatarConfig;
  sessions: SessionRecord[];
  createdAt: string;
  disabled?: boolean;
  disabledAt?: string;
  lastLoginAt?: string;
}

export class AccountError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'AccountError';
  }
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function userIdFor(normalized: string): string {
  return createHash('sha256').update(normalized).digest('hex');
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const VALID_USER_ID = /^[a-f0-9]{64}$/;

function validatePassword(password: string): void {
  if (password.length < 6) {
    throw new AccountError(
      'INVALID_PASSWORD',
      'La contraseña debe tener al menos 6 caracteres.',
      400,
    );
  }
}

function validateCredentials(username: string, password: string): void {
  if (!VALID_USERNAME.test(username.trim())) {
    throw new AccountError(
      'INVALID_USERNAME',
      'El usuario debe tener entre 3 y 16 caracteres (letras, números, _ o -).',
      400,
    );
  }
  if (password.length < 6) {
    throw new AccountError(
      'INVALID_PASSWORD',
      'La contraseña debe tener al menos 6 caracteres.',
      400,
    );
  }
}

async function writeJsonAtomic(file: string, value: unknown): Promise<void> {
  const temp = `${file}.${randomBytes(4).toString('hex')}.tmp`;
  await writeFile(temp, JSON.stringify(value, null, 2), 'utf8');
  await rename(temp, file);
}

const DEFAULT_DATA_DIR = path.resolve(import.meta.dirname, '..', '..', 'data');

export class AccountStore {
  readonly dataDir: string;
  private readonly usersDir: string;

  constructor(dataDir = process.env['DATA_DIR'] ?? DEFAULT_DATA_DIR) {
    this.dataDir = path.resolve(dataDir);
    this.usersDir = path.join(this.dataDir, 'users');
    this.migrateLegacyUsers();
  }

  /** Migra una sola vez los usuarios de la antigua carpeta backend/data. */
  private migrateLegacyUsers(): void {
    const legacyDir = path.resolve(import.meta.dirname, '..', 'data');
    if (legacyDir === this.dataDir) return;
    const legacyUsers = path.join(legacyDir, 'users');
    if (existsSync(this.usersDir) || !existsSync(legacyUsers)) return;
    try {
      mkdirSync(this.dataDir, { recursive: true });
      cpSync(legacyUsers, this.usersDir, { recursive: true });
    } catch (error) {
      console.warn('No se pudieron migrar los usuarios antiguos:', error);
    }
  }

  async register(
    usernameInput: string,
    password: string,
    avatarInput?: unknown,
  ): Promise<{ user: AccountUser; token: string }> {
    const username = usernameInput.trim();
    validateCredentials(username, password);
    const normalized = normalizeUsername(username);
    const id = userIdFor(normalized);
    const dir = this.userDir(id);
    const existing = await this.readAccount(id);
    if (existing) {
      throw new AccountError('USERNAME_TAKEN', 'Ese nombre de usuario ya está ocupado.', 409);
    }

    const salt = randomBytes(16).toString('hex');
    const hash = (await scrypt(password, salt, 64)) as Buffer;
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    const account: AccountRecord = {
      id,
      username,
      normalized,
      passwordSalt: salt,
      passwordHash: hash.toString('hex'),
      avatar: normalizeAvatar(avatarInput),
      sessions: [{ tokenHash: hashToken(token), expiresAt: now + SESSION_TTL_MS }],
      createdAt: new Date(now).toISOString(),
    };

    await mkdir(dir, { recursive: true });
    await writeJsonAtomic(path.join(dir, 'account.json'), account);
    await writeJsonAtomic(path.join(dir, 'progress.json'), {
      story: { completed: [], current: 'fuego' },
      updatedAt: new Date(now).toISOString(),
    });

    return { user: this.toUser(account), token };
  }

  async login(usernameInput: string, password: string): Promise<{ user: AccountUser; token: string }> {
    const username = usernameInput.trim();
    if (!username || !password) {
      throw new AccountError('INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos.', 401);
    }
    const id = userIdFor(normalizeUsername(username));
    const account = await this.readAccount(id);
    if (!account) {
      throw new AccountError('INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos.', 401);
    }

    const expected = Buffer.from(account.passwordHash, 'hex');
    const actual = (await scrypt(password, account.passwordSalt, 64)) as Buffer;
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new AccountError('INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos.', 401);
    }

    if (account.disabled) {
      throw new AccountError('ACCOUNT_DISABLED', 'Esta cuenta está desactivada.', 403);
    }

    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    account.lastLoginAt = new Date(now).toISOString();
    account.sessions = account.sessions
      .filter((session) => session.expiresAt > now)
      .concat({ tokenHash: hashToken(token), expiresAt: now + SESSION_TTL_MS });
    await writeJsonAtomic(path.join(this.userDir(id), 'account.json'), account);

    return { user: this.toUser(account), token };
  }

  async userForToken(token: string | undefined): Promise<AccountUser | null> {
    if (!token) return null;
    const tokenHash = hashToken(token);
    const account = await this.findAccountByToken(tokenHash);
    if (!account || account.disabled) return null;
    return this.toUser(account);
  }

  async updateAvatar(userId: string, avatarInput: unknown): Promise<AccountUser> {
    const account = await this.readAccount(userId);
    if (!account) {
      throw new AccountError('ACCOUNT_NOT_FOUND', 'Cuenta no encontrada.', 404);
    }
    account.avatar = normalizeAvatar(avatarInput);
    await writeJsonAtomic(path.join(this.userDir(userId), 'account.json'), account);
    return this.toUser(account);
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    const tokenHash = hashToken(token);
    const account = await this.findAccountByToken(tokenHash);
    if (!account) return;
    account.sessions = account.sessions.filter((session) => session.tokenHash !== tokenHash);
    await writeJsonAtomic(path.join(this.userDir(account.id), 'account.json'), account);
  }

  async getProgress(userId: string): Promise<StoryProgress> {
    const file = path.join(this.userDir(userId), 'progress.json');
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8')) as {
        story?: Partial<StoryProgress>;
      };
      return this.sanitizeProgress(parsed.story);
    } catch {
      return { completed: [], current: 'fuego' };
    }
  }

  async saveProgress(userId: string, progress: Partial<StoryProgress>): Promise<StoryProgress> {
    const clean = this.sanitizeProgress(progress);
    await writeJsonAtomic(path.join(this.userDir(userId), 'progress.json'), {
      story: clean,
      updatedAt: new Date().toISOString(),
    });
    return clean;
  }

  /** Alta manual desde administración, sin crear una sesión de jugador. */
  async adminCreate(
    usernameInput: string,
    password: string,
    avatarInput?: unknown,
  ): Promise<AdminUserSummary> {
    const username = usernameInput.trim();
    validateCredentials(username, password);
    const normalized = normalizeUsername(username);
    const id = userIdFor(normalized);
    const dir = this.userDir(id);
    if (await this.readAccount(id)) {
      throw new AccountError('USERNAME_TAKEN', 'Ese nombre de usuario ya está ocupado.', 409);
    }

    const salt = randomBytes(16).toString('hex');
    const hash = (await scrypt(password, salt, 64)) as Buffer;
    const now = Date.now();
    const account: AccountRecord = {
      id,
      username,
      normalized,
      passwordSalt: salt,
      passwordHash: hash.toString('hex'),
      avatar: normalizeAvatar(avatarInput),
      sessions: [],
      createdAt: new Date(now).toISOString(),
    };

    await mkdir(dir, { recursive: true });
    await writeJsonAtomic(path.join(dir, 'account.json'), account);
    await writeJsonAtomic(path.join(dir, 'progress.json'), {
      story: { completed: [], current: 'fuego' },
      updatedAt: new Date(now).toISOString(),
    });
    return this.toAdminSummary(account);
  }

  async listUsers(): Promise<AdminUserSummary[]> {
    let entries: string[] = [];
    try {
      entries = await readdir(this.usersDir);
    } catch {
      return [];
    }
    const users: AdminUserSummary[] = [];
    for (const entry of entries) {
      if (!VALID_USER_ID.test(entry)) continue;
      const account = await this.readAccount(entry);
      if (!account) continue;
      users.push(await this.toAdminSummary(account));
    }
    return users.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /** Recuento ligero para el panel, sin leer archivos de progreso. */
  async accountStats(): Promise<{ total: number; active: number; disabled: number }> {
    let entries: string[] = [];
    try {
      entries = await readdir(this.usersDir);
    } catch {
      return { total: 0, active: 0, disabled: 0 };
    }
    let total = 0;
    let disabled = 0;
    for (const entry of entries) {
      if (!VALID_USER_ID.test(entry)) continue;
      const account = await this.readAccount(entry);
      if (!account) continue;
      total += 1;
      if (account.disabled) disabled += 1;
    }
    return { total, active: total - disabled, disabled };
  }

  async adminUpdate(
    userId: string,
    patch: { password?: string; disabled?: boolean },
  ): Promise<AdminUserSummary> {
    this.assertUserId(userId);
    const account = await this.readAccount(userId);
    if (!account) {
      throw new AccountError('ACCOUNT_NOT_FOUND', 'Cuenta no encontrada.', 404);
    }

    const now = Date.now();
    if (patch.password !== undefined) {
      validatePassword(patch.password);
      const salt = randomBytes(16).toString('hex');
      const hash = (await scrypt(patch.password, salt, 64)) as Buffer;
      account.passwordSalt = salt;
      account.passwordHash = hash.toString('hex');
      account.sessions = [];
    }
    if (patch.disabled !== undefined) {
      if (patch.disabled) {
        if (!account.disabled) account.disabledAt = new Date(now).toISOString();
        account.disabled = true;
        account.sessions = [];
      } else {
        account.disabled = false;
        delete account.disabledAt;
      }
    }

    await writeJsonAtomic(path.join(this.userDir(account.id), 'account.json'), account);
    return this.toAdminSummary(account);
  }

  async adminDelete(userId: string): Promise<void> {
    this.assertUserId(userId);
    const account = await this.readAccount(userId);
    if (!account) {
      throw new AccountError('ACCOUNT_NOT_FOUND', 'Cuenta no encontrada.', 404);
    }
    await rm(this.userDir(userId), { recursive: true, force: true });
  }

  private assertUserId(userId: string): void {
    if (!VALID_USER_ID.test(userId)) {
      throw new AccountError('ACCOUNT_NOT_FOUND', 'Cuenta no encontrada.', 404);
    }
  }

  private async toAdminSummary(account: AccountRecord): Promise<AdminUserSummary> {
    const now = Date.now();
    return {
      id: account.id,
      username: account.username,
      avatar: normalizeAvatar(account.avatar),
      disabled: account.disabled === true,
      createdAt: account.createdAt,
      disabledAt: account.disabledAt,
      lastLoginAt: account.lastLoginAt,
      activeSessions: account.sessions.filter((session) => session.expiresAt > now).length,
      progress: await this.getProgress(account.id),
    };
  }

  private sanitizeProgress(progress: Partial<StoryProgress> | undefined): StoryProgress {
    const completed = Array.isArray(progress?.completed)
      ? [...new Set(progress.completed.filter((id): id is string => typeof id === 'string' && STORY_PHASE_IDS.has(id)))]
      : [];
    const current =
      typeof progress?.current === 'string' && STORY_PHASE_IDS.has(progress.current)
        ? progress.current
        : 'fuego';
    return { completed, current };
  }

  private toUser(account: AccountRecord): AccountUser {
    return {
      id: account.id,
      username: account.username,
      avatar: normalizeAvatar(account.avatar),
    };
  }

  private userDir(id: string): string {
    return path.join(this.usersDir, id);
  }

  private async readAccount(id: string): Promise<AccountRecord | null> {
    try {
      return JSON.parse(
        await readFile(path.join(this.userDir(id), 'account.json'), 'utf8'),
      ) as AccountRecord;
    } catch {
      return null;
    }
  }

  private async findAccountByToken(tokenHash: string): Promise<AccountRecord | null> {
    let entries: string[] = [];
    try {
      entries = await readdir(this.usersDir);
    } catch {
      return null;
    }
    const now = Date.now();
    for (const entry of entries) {
      const account = await this.readAccount(entry);
      if (!account) continue;
      const session = account.sessions.find((item) => item.tokenHash === tokenHash);
      if (session && session.expiresAt > now) return account;
    }
    return null;
  }
}
