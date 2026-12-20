import { Injectable, computed, signal } from '@angular/core';
import { START_CARD_SPRITES } from './start-showcase';

export type PreloadAssetKind = 'image' | 'media';

export interface PreloadAsset {
  url: string;
  kind: PreloadAssetKind;
}

const STICKER_FILES = [
  'animo.jpg',
  'boom.jpg',
  'buena.jpg',
  'casi.jpg',
  'critico.jpg',
  'fusion.jpg',
  'gg.jpg',
  'ko.jpg',
  'mmm.jpg',
  'respeto.jpg',
  'te-veo.jpg',
  'ups.jpg',
];

const STORY_INTRO_IMAGES: readonly string[] = [
  'assets/story/intro/intro-fondo.webp',
  'assets/story/intro/intro-personaje.webp',
  'assets/story/intro/intro-elementos.webp',
];

const STORY_INTRO_VOICES: readonly string[] = [
  'assets/story/intro/voice/line-1-es.mp3',
  'assets/story/intro/voice/line-2-es.mp3',
  'assets/story/intro/voice/line-3-es.mp3',
  'assets/story/intro/voice/line-1-en.mp3',
  'assets/story/intro/voice/line-2-en.mp3',
  'assets/story/intro/voice/line-3-en.mp3',
];

const STORY_FIRE_IMAGES: readonly string[] = [
  'assets/story/fuego/world-background.webp',
  ...[
    'volcano',
    'house-fire-a',
    'house-fire-b',
    'market-stall-a',
    'market-stall-b',
    'tent-a',
    'tent-b',
    'campfire',
    'palisade',
    'dead-tree',
    'rock-lava',
    'npc-elder',
    'npc-blacksmith',
    'npc-merchant',
    'npc-explorer',
    'npc-enemy-scout',
  ].map((name) => `assets/story/fuego/sprites/${name}.webp`),
];

const IMAGE_URLS: readonly string[] = [
  ...START_CARD_SPRITES.map((sprite) => sprite.art),
  ...STORY_INTRO_IMAGES,
  ...STORY_FIRE_IMAGES,
  'assets/logo.webp',
  'assets/logo-maniac.webp',
  'assets/modes/casual.webp',
  'assets/modes/royale.webp',
  'assets/modes/story.webp',
  'assets/modes/bot.webp',
  ...STICKER_FILES.map((file) => `assets/stickers/${file}`),
  'assets/video/how-to-play-es.webp',
  'assets/video/how-to-play-en.webp',
];

const MEDIA_URLS: readonly string[] = [
  ...STORY_INTRO_VOICES,
  'assets/audios/menu.mp3',
  'assets/audios/juego-tranquilo.mp3',
  'assets/audios/juego.mp3',
  'assets/video/how-to-play-es.mp4',
  'assets/video/how-to-play-en.mp4',
];

export const START_PRELOAD_ASSETS: readonly PreloadAsset[] = [
  ...Array.from(new Set(IMAGE_URLS)).map((url) => ({ url, kind: 'image' as const })),
  ...Array.from(new Set(MEDIA_URLS)).map((url) => ({ url, kind: 'media' as const })),
];

const ASSET_TIMEOUT_MS = 15_000;

function withTimeout<T>(promise: Promise<T>, url: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout cargando ${url}`)), ASSET_TIMEOUT_MS);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function loadImage(url: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('Image no está disponible'));
      return;
    }
    const image = new Image();
    image.decoding = 'async';
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      const decoded =
        typeof image.decode === 'function' ? image.decode().catch(() => undefined) : Promise.resolve();
      void decoded.then(() => resolve());
    };
    image.onload = finish;
    image.onerror = () => {
      if (settled) return;
      settled = true;
      reject(new Error(`No se pudo cargar la imagen ${url}`));
    };
    image.src = url;
    if (image.complete && image.naturalWidth > 0) finish();
  });
}

async function loadMedia(url: string): Promise<void> {
  if (typeof fetch !== 'function') {
    throw new Error('fetch no está disponible');
  }
  const response = await fetch(url, { cache: 'force-cache' });
  if (!response.ok) {
    throw new Error(`No se pudo cargar ${url} (${response.status})`);
  }
  await response.arrayBuffer();
}

function loadAsset(asset: PreloadAsset): Promise<void> {
  const task = asset.kind === 'image' ? loadImage(asset.url) : loadMedia(asset.url);
  return withTimeout(task, asset.url);
}

@Injectable({ providedIn: 'root' })
export class AssetPreloadService {
  private readonly loadedCount = signal(0);
  private readonly totalCount = signal(0);
  private readonly failures = signal<readonly string[]>([]);
  private readonly finished = signal(false);
  private loadPromise: Promise<void> | null = null;
  private readonly assetCache = new Map<string, Promise<void>>();

  readonly loaded = this.loadedCount.asReadonly();
  readonly total = this.totalCount.asReadonly();
  readonly failed = this.failures.asReadonly();
  readonly done = this.finished.asReadonly();
  readonly progress = computed(() => {
    const total = this.totalCount();
    if (total === 0) return 0;
    return Math.round((this.loadedCount() / total) * 100);
  });

  ensureLoaded(): Promise<void> {
    if (this.loadPromise) return this.loadPromise;

    const assets = START_PRELOAD_ASSETS;
    this.totalCount.set(assets.length);
    this.loadedCount.set(0);
    this.failures.set([]);
    this.finished.set(false);

    this.loadPromise = Promise.all(
      assets.map(async (asset) => {
        try {
          await this.cachedAsset(asset);
        } catch (error) {
          console.warn('[precarga]', error);
          this.failures.update((list) => [...list, asset.url]);
        } finally {
          this.loadedCount.update((count) => count + 1);
        }
      }),
    ).then(() => {
      this.finished.set(true);
    });

    return this.loadPromise;
  }

  /**
   * Carga y decodifica un conjunto de imágenes reutilizando las que ya estén
   * en curso o completadas. Se usa para garantizar que un mundo está listo
   * antes de mostrarlo.
   */
  ensureImagesLoaded(urls: readonly string[]): Promise<void> {
    const unique = Array.from(new Set(urls.filter((url) => url.length > 0)));
    return Promise.all(
      unique.map((url) =>
        this.cachedAsset({ url, kind: 'image' }).catch((error) => {
          console.warn('[precarga mundo]', error);
        }),
      ),
    ).then(() => undefined);
  }

  private cachedAsset(asset: PreloadAsset): Promise<void> {
    const existing = this.assetCache.get(asset.url);
    if (existing) return existing;
    const promise = loadAsset(asset);
    this.assetCache.set(asset.url, promise);
    promise.catch(() => {
      if (this.assetCache.get(asset.url) === promise) {
        this.assetCache.delete(asset.url);
      }
    });
    return promise;
  }
}
