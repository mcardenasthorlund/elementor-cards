import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssetPreloadService } from '../../core/asset-preload.service';
import { AudioService } from '../../core/audio.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { StoryPracticeComponent } from './story-practice.component';
import { StoryService } from './story.service';

function setup() {
  const audio = {
    musicTrack: signal<string | null>(null),
    transitionMusic: vi.fn(),
    playMusic: vi.fn(),
    playSfx: vi.fn(),
    playAttack: vi.fn(),
  };
  TestBed.configureTestingModule({
    imports: [StoryPracticeComponent],
    providers: [
      provideRouter([]),
      { provide: AudioService, useValue: audio },
      {
        provide: AuthService,
        useValue: { user: signal({ id: 'u1', username: 'Tester', avatar: {} }) },
      },
      { provide: StoryService, useValue: { isUnlocked: () => true } },
      { provide: AssetPreloadService, useValue: { ensureImagesLoaded: vi.fn().mockResolvedValue(undefined) } },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: { get: () => 'fuego' } } },
      },
    ],
  });
  TestBed.inject(I18nService).setLocale('es');
  const fixture = TestBed.createComponent(StoryPracticeComponent);
  fixture.detectChanges();
  return { fixture, audio };
}

function selectedIndex(fixture: ReturnType<typeof setup>['fixture']): number {
  const cards = Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll('.practice-card'),
  );
  return cards.findIndex((card) => card.classList.contains('practice-card--selected'));
}

describe('StoryPracticeComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(I18nService).setLocale('es');
  });

  it('muestra tres cartas, la central seleccionada y el HUD de vida', () => {
    const { fixture, audio } = setup();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelectorAll('.practice-card')).toHaveLength(3);
    expect(selectedIndex(fixture)).toBe(1);
    expect(el.querySelector('.practice-hud__hp-value')?.textContent).toContain('10');
    expect(el.querySelector('.practice-crosshair')).toBeTruthy();
    expect(el.querySelector('img.practice-backdrop__image')).toBeTruthy();
    expect(audio.transitionMusic).toHaveBeenCalledWith('game-calm', {
      fadeOutMs: 300,
      fadeInMs: 700,
    });
    fixture.destroy();
  });

  it('cambia de carta con las teclas 1, 2 y 3 y con clic', () => {
    const { fixture } = setup();
    const el = fixture.nativeElement as HTMLElement;

    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    fixture.detectChanges();
    expect(selectedIndex(fixture)).toBe(0);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }));
    fixture.detectChanges();
    expect(selectedIndex(fixture)).toBe(2);

    const cards = el.querySelectorAll<HTMLButtonElement>('.practice-card');
    cards[1]!.click();
    fixture.detectChanges();
    expect(selectedIndex(fixture)).toBe(1);
    fixture.destroy();
  });

  it('pide confirmación antes de salir con el botón o Escape', () => {
    const { fixture } = setup();
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('.practice-hud__exit')!.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('¿Salir de la práctica?');
    expect(el.textContent).toContain('Volver al campamento');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.textContent).not.toContain('¿Salir de la práctica?');
    fixture.destroy();
  });
});
