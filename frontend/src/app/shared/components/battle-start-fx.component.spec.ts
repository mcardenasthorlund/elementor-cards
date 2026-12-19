import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BATTLE_INTRO_MS } from '@shared/index';
import { AudioService } from '../../core/audio.service';
import { BattleStartFxComponent } from './battle-start-fx.component';

describe('BattleStartFxComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('no renderiza nada sin active', () => {
    const fixture = TestBed.createComponent(BattleStartFxComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.battle-start')).toBeNull();
  });

  it('muestra La Muerte y Arcángel, el texto y emite done al terminar', () => {
    vi.useFakeTimers();
    const audio = TestBed.inject(AudioService);
    const fadeSpy = vi.spyOn(audio, 'fadeOutMusic').mockImplementation(() => undefined);
    const playSpy = vi.spyOn(audio, 'playMusic').mockImplementation(() => undefined);
    const battleStartSpy = vi
      .spyOn(audio, 'playBattleStart')
      .mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(BattleStartFxComponent);
    fixture.componentRef.setInput('active', true);
    fixture.detectChanges();

    expect(fadeSpy).toHaveBeenCalledWith(140);
    expect(battleStartSpy).toHaveBeenCalledWith(BATTLE_INTRO_MS);
    expect(playSpy).not.toHaveBeenCalled();

    const cards = fixture.nativeElement.querySelectorAll('.battle-start__card');
    expect(cards).toHaveLength(2);

    const sources = [...fixture.nativeElement.querySelectorAll('img')].map((image: Element) =>
      image.getAttribute('src'),
    );
    expect(sources).toContain('assets/cards/oscuridad-nivel2.webp');
    expect(sources).toContain('assets/cards/luz-nivel2.webp');

    const title = fixture.nativeElement.querySelector('.battle-start__title') as HTMLElement;
    expect(title.textContent?.trim().length).toBeGreaterThan(0);

    let done = false;
    fixture.componentInstance.done.subscribe(() => {
      done = true;
    });

    vi.advanceTimersByTime(BATTLE_INTRO_MS + 60);

    expect(done).toBe(true);
    expect(playSpy).toHaveBeenCalledWith('game-calm', { fadeInMs: 900 });
  });
});
