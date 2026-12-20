import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssetPreloadService, START_PRELOAD_ASSETS } from './asset-preload.service';

describe('AssetPreloadService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('incluye las imágenes y locuciones de la intro en la precarga', () => {
    const urls = START_PRELOAD_ASSETS.map((asset) => asset.url);
    expect(urls).toContain('assets/story/intro/intro-fondo.webp');
    expect(urls).toContain('assets/story/intro/intro-personaje.webp');
    expect(urls).toContain('assets/story/intro/intro-elementos.webp');
    expect(urls).toContain('assets/story/intro/voice/line-2-es.mp3');
    expect(urls).toContain('assets/story/intro/voice/line-2-en.mp3');
  });

  it('carga y decodifica cada imagen una sola vez', async () => {
    const created: string[] = [];
    const decoded: string[] = [];

    class FakeImage {
      decoding = '';
      complete = false;
      naturalWidth = 0;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private source = '';

      get src(): string {
        return this.source;
      }

      set src(value: string) {
        this.source = value;
        created.push(value);
        queueMicrotask(() => {
          this.complete = true;
          this.naturalWidth = 1;
          this.onload?.();
        });
      }

      decode(): Promise<void> {
        decoded.push(this.source);
        return Promise.resolve();
      }
    }

    vi.stubGlobal('Image', FakeImage);
    const service = new AssetPreloadService();
    await service.ensureImagesLoaded(['assets/a.webp', 'assets/a.webp', 'assets/b.webp']);

    expect(created).toEqual(['assets/a.webp', 'assets/b.webp']);
    expect(decoded).toEqual(['assets/a.webp', 'assets/b.webp']);
  });
});
