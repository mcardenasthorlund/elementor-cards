import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioService } from '../../core/audio.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { StoryService } from './story.service';
import { StoryVolcanoComponent } from './story-volcano.component';

function setup() {
  const audio = {
    musicTrack: signal<string | null>(null),
    transitionMusic: vi.fn(),
    playMusic: vi.fn(),
    playSfx: vi.fn(),
    playAttack: vi.fn(),
  };
  const story = {
    isUnlocked: () => true,
    completePhase: vi.fn(),
    saveRemote: vi.fn().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    imports: [StoryVolcanoComponent],
    providers: [
      provideRouter([]),
      { provide: AudioService, useValue: audio },
      { provide: AuthService, useValue: { user: signal({ id: 'u1', username: 'Tester', avatar: {} }) } },
      { provide: StoryService, useValue: story },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'fuego' } } } },
    ],
  });
  TestBed.inject(I18nService).setLocale('es');
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const fixture = TestBed.createComponent(StoryVolcanoComponent);
  fixture.detectChanges();
  return { fixture, audio, story };
}

function selectedIndex(fixture: ReturnType<typeof setup>['fixture']): number {
  const cards = Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll('.practice-card'),
  );
  return cards.findIndex((card) => card.classList.contains('practice-card--selected'));
}

describe('StoryVolcanoComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(I18nService).setLocale('es');
  });

  it('renderiza el canvas, HUD, vida, cartas y la pista de controles', () => {
    const { fixture, audio } = setup();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('canvas.volcano-canvas')).toBeTruthy();
    expect(el.querySelectorAll('.practice-card')).toHaveLength(3);
    expect(selectedIndex(fixture)).toBe(1);
    expect(el.querySelector('.practice-hud__hp-value')?.textContent).toContain('10');
    expect(el.textContent).toContain('WASD');
    expect(audio.transitionMusic).toHaveBeenCalledWith('game-calm', {
      fadeOutMs: 300,
      fadeInMs: 700,
    });
    fixture.destroy();
  });

  it('cambia de carta con 1, 2 y 3 y pide confirmación al salir', () => {
    const { fixture } = setup();
    const el = fixture.nativeElement as HTMLElement;

    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    fixture.detectChanges();
    expect(selectedIndex(fixture)).toBe(0);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }));
    fixture.detectChanges();
    expect(selectedIndex(fixture)).toBe(2);

    el.querySelector<HTMLButtonElement>('.practice-hud__exit')!.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('¿Salir del volcán?');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.textContent).not.toContain('¿Salir del volcán?');
    fixture.destroy();
  });
});
