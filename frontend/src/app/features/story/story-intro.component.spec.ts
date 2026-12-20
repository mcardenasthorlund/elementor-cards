import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { StoryIntroComponent } from './story-intro.component';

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

  it('el primer clic completa el texto y el segundo pasa a la siguiente diapositiva', () => {
    vi.useFakeTimers();
    const { audio, fixture } = setup();
    fixture.detectChanges();
    let done = false;
    fixture.componentInstance.finished.subscribe(() => {
      done = true;
    });

    nextButton(fixture).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Eres el elegido de una historia aún no contada...',
    );
    expect(fixture.nativeElement.querySelector('.story-intro__cursor--done')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeNull();

    nextButton(fixture).click();
    fixture.detectChanges();
    const scenery = fixture.nativeElement.querySelector(
      '.story-intro__scenery',
    ) as HTMLElement | null;
    expect(scenery?.style.backgroundImage).toContain('intro-elementos.webp');
    expect(fixture.nativeElement.querySelector('.story-intro--elements-danger')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro__character--compact')).toBeTruthy();
    expect(nextButton(fixture).textContent).toContain('Siguiente');

    // Completar y avanzar a la tercera frase
    nextButton(fixture).click();
    nextButton(fixture).click();
    nextButton(fixture).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Tu historia comienza aquí...');
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeNull();
    expect(fixture.nativeElement.querySelector('.story-intro--enter-exit-left')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('.story-intro__character--enter-left'),
    ).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro__character--compact')).toBeNull();
    expect(nextButton(fixture).textContent).toContain('Comenzar');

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

  it('avanza automáticamente tras completar el texto y la pausa', () => {
    const { fixture } = setup();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeNull();
    vi.advanceTimersByTime(28 * 60 + 3600);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.story-intro__scenery')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.story-intro--elements-danger')).toBeTruthy();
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
