import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { STORY_INTRO_SLIDES, StoryIntroComponent } from './story-intro.component';

function createAudioStub() {
  return {
    musicTrack: signal<string | null>(null),
    transitionMusic: vi.fn(),
    playMusic: vi.fn(),
  };
}

function setup(locale: 'es' | 'en' = 'es') {
  const audio = createAudioStub();
  TestBed.configureTestingModule({
    imports: [StoryIntroComponent],
    providers: [{ provide: AudioService, useValue: audio }],
  });
  TestBed.inject(I18nService).setLocale(locale);
  vi.useFakeTimers();
  return { audio, fixture: TestBed.createComponent(StoryIntroComponent) };
}

function nextButton(fixture: ReturnType<typeof setup>['fixture']): HTMLButtonElement {
  return fixture.nativeElement.querySelector('.story-intro__next') as HTMLButtonElement;
}

describe('StoryIntroComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    TestBed.inject(I18nService).setLocale('es');
  });

  it('muestra fondo, personaje entrando desde la izquierda, texto escribiéndose y botones', () => {
    const { audio, fixture } = setup();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.story-intro__background')).toBeTruthy();
    const character = fixture.nativeElement.querySelector(
      '.story-intro__character',
    ) as HTMLImageElement;
    expect(character.getAttribute('src')).toBe('assets/story/intro/intro-personaje.webp');
    expect(character.classList).toContain('story-intro__character--enter-left');
    expect(fixture.nativeElement.querySelector('.story-intro__skip').textContent).toContain(
      'Saltar introducción',
    );
    expect(nextButton(fixture).textContent).toContain('Siguiente');
    expect(audio.transitionMusic).toHaveBeenCalledWith('story-intro', {
      fadeOutMs: 300,
      fadeInMs: 700,
    });

    expect(fixture.nativeElement.querySelector('.story-intro__line').textContent.trim()).toBe('');
    vi.advanceTimersByTime(28 * 4);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Eres');
    expect(fixture.nativeElement.textContent).not.toContain('historia aún no contada');
  });

  it('reduce un segundo el tiempo automático de cada diapositiva', () => {
    expect(STORY_INTRO_SLIDES.map((slide) => slide.autoAdvanceMs)).toEqual([2600, 4200, 2200]);
  });

  it('la segunda sale hacia abajo con fade y la tercera entra y sale por la izquierda', () => {
    const { audio, fixture } = setup();
    fixture.detectChanges();
    let done = false;
    fixture.componentInstance.finished.subscribe(() => {
      done = true;
    });

    nextButton(fixture).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__line').textContent).toContain(
      'Eres el elegido de una historia aún no contada...',
    );
    expect(fixture.nativeElement.querySelector('.story-intro__cursor--done')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeNull();

    nextButton(fixture).click();
    fixture.detectChanges();
    const scenery = fixture.nativeElement.querySelector(
      '.story-intro__scenery',
    ) as HTMLElement | null;
    const ambient = fixture.nativeElement.querySelector(
      '.story-intro__scenery-ambient',
    ) as HTMLElement | null;
    expect(scenery?.style.backgroundImage).toContain('intro-elementos.webp');
    expect(ambient?.style.backgroundImage).toContain('intro-elementos.webp');
    expect(fixture.nativeElement.querySelector('.story-intro__scenery-stack')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro--elements-danger')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro__character--compact')).toBeTruthy();
    expect(nextButton(fixture).textContent).toContain('Siguiente');

    // Completar la segunda frase y pedir el avance: primero sale hacia abajo.
    nextButton(fixture).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__line').textContent).toContain(
      'Tienes que salvar a la gente',
    );
    nextButton(fixture).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro--slide-exiting')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('.story-intro__character--exit-down'),
    ).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro__character--compact')).toBeTruthy();
    expect(done).toBe(false);

    // Sigue visible durante la salida; al terminar los 480 ms pasa a la tercera.
    vi.advanceTimersByTime(479);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro--slide-exiting')).toBeTruthy();

    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeNull();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery-stack')).toBeNull();
    expect(fixture.nativeElement.querySelector('.story-intro--elements-danger')).toBeNull();
    expect(fixture.nativeElement.querySelector('.story-intro--slide-exiting')).toBeNull();
    expect(fixture.nativeElement.querySelector('.story-intro__character--exit-down')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.story-intro__character--enter-left'),
    ).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro__character--compact')).toBeNull();
    expect(fixture.nativeElement.querySelector('.story-intro--enter-exit-left')).toBeTruthy();
    expect(nextButton(fixture).textContent).toContain('Comenzar');
    expect(fixture.nativeElement.querySelector('.story-intro__line').textContent.trim()).toBe('');

    nextButton(fixture).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__line').textContent).toContain(
      'Tu historia comienza aquí...',
    );

    // Al finalizar, el personaje sale por la misma izquierda por la que entró.
    nextButton(fixture).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__character--exit-left')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro--slide-exiting')).toBeTruthy();
    expect(done).toBe(false);

    vi.advanceTimersByTime(480);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro--leaving')).toBeTruthy();
    vi.advanceTimersByTime(260);
    expect(done).toBe(true);
    expect(audio.transitionMusic).toHaveBeenLastCalledWith('menu', {
      fadeOutMs: 300,
      fadeInMs: 500,
    });
  });

  it('avanza automáticamente con los nuevos tiempos y la salida incluida en la segunda', () => {
    const { fixture } = setup();
    fixture.detectChanges();
    let done = false;
    fixture.componentInstance.finished.subscribe(() => {
      done = true;
    });

    // Primera: 2,6 s desde que termina el texto.
    nextButton(fixture).click();
    fixture.detectChanges();
    vi.advanceTimersByTime(2599);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeNull();
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro--elements-danger')).toBeTruthy();

    // Segunda: 4,2 s totales; la salida hacia abajo empieza a los 3,72 s.
    nextButton(fixture).click();
    fixture.detectChanges();
    vi.advanceTimersByTime(3719);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro--slide-exiting')).toBeNull();
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro--slide-exiting')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('.story-intro__character--exit-down'),
    ).toBeTruthy();
    vi.advanceTimersByTime(479);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeTruthy();
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.story-intro__character--enter-left'),
    ).toBeTruthy();

    // Tercera: 2,2 s, salida por la izquierda y cierre.
    nextButton(fixture).click();
    fixture.detectChanges();
    vi.advanceTimersByTime(2199);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro--slide-exiting')).toBeNull();
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__character--exit-left')).toBeTruthy();
    vi.advanceTimersByTime(480);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro--leaving')).toBeTruthy();
    expect(done).toBe(false);
    vi.advanceTimersByTime(260);
    expect(done).toBe(true);
  });

  it('salta toda la introducción y restaura la música del menú', () => {
    const { audio, fixture } = setup();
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

  it('usa los textos y botones en inglés', () => {
    const { fixture } = setup('en');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__skip').textContent).toContain(
      'Skip intro',
    );
    expect(nextButton(fixture).textContent).toContain('Next');

    nextButton(fixture).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'You are the chosen one of a story yet to be told...',
    );
  });
});
