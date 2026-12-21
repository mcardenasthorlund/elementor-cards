import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface ServerSettings {
  maxRooms: number;
  maintenance: boolean;
}

export interface SettingsStoreOptions {
  maxRooms?: number;
  maintenance?: boolean;
}

const MIN_ROOMS = 1;
const MAX_ROOMS = 1000;
const DEFAULT_MAX_ROOMS = 20;

function clampRooms(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MAX_ROOMS;
  return Math.max(MIN_ROOMS, Math.min(MAX_ROOMS, Math.floor(value)));
}

function envBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

function envRooms(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? clampRooms(parsed) : fallback;
}

/**
 * Ajustes de explotación del backend. Se cargan de <DATA_DIR>/settings.json y,
 * si no existe, toman sus valores iniciales del entorno.
 */
export class SettingsStore {
  private readonly file: string;
  private settings: ServerSettings;

  constructor(dataDir: string, options: SettingsStoreOptions = {}) {
    this.file = path.join(path.resolve(dataDir), 'settings.json');
    const defaults: ServerSettings = {
      maxRooms: clampRooms(options.maxRooms ?? envRooms(process.env['MAX_ROOMS'], DEFAULT_MAX_ROOMS)),
      maintenance: options.maintenance ?? envBoolean(process.env['MAINTENANCE_MODE'], false),
    };
    this.settings = this.readFromDisk() ?? defaults;
  }

  get(): ServerSettings {
    return { ...this.settings };
  }

  async update(patch: Partial<ServerSettings>): Promise<ServerSettings> {
    const next: ServerSettings = {
      maxRooms:
        patch.maxRooms === undefined ? this.settings.maxRooms : clampRooms(patch.maxRooms),
      maintenance:
        patch.maintenance === undefined ? this.settings.maintenance : Boolean(patch.maintenance),
    };
    await this.persist(next);
    this.settings = next;
    return this.get();
  }

  private readFromDisk(): ServerSettings | null {
    if (!existsSync(this.file)) return null;
    try {
      const parsed = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<ServerSettings>;
      return {
        maxRooms:
          typeof parsed.maxRooms === 'number' ? clampRooms(parsed.maxRooms) : DEFAULT_MAX_ROOMS,
        maintenance: parsed.maintenance === true,
      };
    } catch {
      return null;
    }
  }

  private async persist(value: ServerSettings): Promise<void> {
    mkdirSync(path.dirname(this.file), { recursive: true });
    const temp = `${this.file}.${randomBytes(4).toString('hex')}.tmp`;
    await writeFile(temp, JSON.stringify(value, null, 2), 'utf8');
    await rename(temp, this.file);
  }
}
