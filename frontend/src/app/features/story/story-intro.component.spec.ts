import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { StoryIntroComponent } from './story-intro.component';

function createAudioStub(sfxEnabled = false) {
  return {
    sfxEnabled: signal(sfxEnabled),
    musicTrack: signal<string | null>(null),
    transitionMusic: vi.fn(),
    playMusic: vi.fn(),
  };
}

function setup(sfxEnabled = false, locale: 'es' | 'en' = 'es') {
  const audio = createAudioStub(sfxEnabled);
  TestBed.configureTestingModule({
    imports: [StoryIntroComponent],
    providers: [{ provide: AudioService, useValue: audio }],
  });
  TestBed.inject(I18nService).setLocale(locale);
  return { audio, fixture: TestBed.createComponent(StoryIntroComponent) };
}

describe('StoryIntroComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    TestBed.inject(I18nService).setLocale('es');
  });

  it('muestra fondo, personaje, primera frase y botón de saltar', () => {
    const { audio, fixture } = setup();
    TestBed.inject(I18nService).setLocale('es');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.story-intro__background')).toBeTruthy();
    const character = fixture.nativeElement.querySelector(
      '.story-intro__character',
    ) as HTMLImageElement;
    expect(character.getAttribute('src')).toBe('assets/story/intro/intro-personaje.webp');
    expect(fixture.nativeElement.textContent).toContain(
      'Eres el elegido de una historia aún no contada...',
    );
    expect(fixture.nativeElement.textContent).toContain('Saltar introducción');
    expect(audio.transitionMusic).toHaveBeenCalledWith('story-intro', {
      fadeOutMs: 300,
      fadeInMs: 700,
    });
  });

  it('avanza por las tres frases y emite finished al terminar', () => {
    vi.useFakeTimers();
    const { audio, fixture } = setup(false);
    TestBed.inject(I18nService).setLocale('es');
    fixture.detectChanges();
    let done = false;
    fixture.componentInstance.finished.subscribe(() => {
      done = true;
    });

    vi.advanceTimersByTime(4200);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Tienes que salvar a la gente de los pueblos elementales',
    );
    const scenery = fixture.nativeElement.querySelector(
      '.story-intro__scenery',
    ) as HTMLElement | null;
    expect(scenery?.style.backgroundImage).toContain('intro-elementos.webp');
    expect(
      fixture.nativeElement.querySelector('.story-intro__character--compact'),
    ).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro--scenery')).toBeTruthy();

    vi.advanceTimersByTime(6800);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Tu historia comienza aquí...');
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.story-intro__character--compact'),
    ).toBeNull();
    expect(fixture.nativeElement.querySelector('.story-intro--scenery')).toBeNull();

    vi.advanceTimersByTime(3200);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro--leaving')).toBeTruthy();
    expect(done).toBe(false);

    vi.advanceTimersByTime(300);
    expect(done).toBe(true);
    expect(audio.transitionMusic).toHaveBeenLastCalledWith('menu', {
      fadeOutMs: 300,
      fadeInMs: 500,
    });
  });

  it('salta al mapa inmediatamente y restaura la música del menú', () => {
    vi.useFakeTimers();
    const { audio, fixture } = setup(false);
    fixture.detectChanges();
    let done = false;
    fixture.componentInstance.finished.subscribe(() => {
      done = true;
    });

    const skip = fixture.nativeElement.querySelector(
      '.story-intro__skip',
    ) as HTMLButtonElement;
    skip.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro--leaving')).toBeTruthy();
    expect(audio.transitionMusic).toHaveBeenLastCalledWith('menu', {
      fadeOutMs: 300,
      fadeInMs: 500,
    });

    vi.advanceTimersByTime(300);
    expect(done).toBe(true);
  });

  it('reproduce la locución del idioma activo y avanza al terminar', () => {
    vi.useFakeTimers();
    const created: string[] = [];
    class FakeAudio {
      preload = '';
      volume = 1;
      currentTime = 0;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public src: string) {
        created.push(src);
      }
      play(): Promise<void> {
        return Promise.resolve();
      }
      pause(): void {}
    }
    vi.stubGlobal('Audio', FakeAudio);

    const { fixture } = setup(true, 'en');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'You are the chosen one of a story yet to be told...',
    );
    expect(created[0]).toBe('assets/story/intro/voice/line-1-en.mp3');

    const firstVoice = (fixture.componentInstance as unknown as {
      voice: FakeAudio | null;
    }).voice;
    firstVoice?.onended?.();
    vi.advanceTimersByTime(700);
    fixture.detectChanges();
    expect(created[1]).toBe('assets/story/intro/voice/line-2-en.mp3');
    expect(fixture.nativeElement.textContent).toContain(
      'You must save the people of the elemental villages',
    );
  });
});
