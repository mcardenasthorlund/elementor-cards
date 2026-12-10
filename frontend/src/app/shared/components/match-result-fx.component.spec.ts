import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nService } from '../../core/i18n/i18n.service';
import type { PlayerResultFx } from '../../core/result-fx';
import { MatchResultFxComponent } from './match-result-fx.component';

function setFx(fx: PlayerResultFx | null) {
  const fixture = TestBed.createComponent(MatchResultFxComponent);
  fixture.componentRef.setInput('fx', fx);
  fixture.detectChanges();
  return fixture;
}

describe('MatchResultFxComponent', () => {
  afterEach(() => {
    TestBed.inject(I18nService).setLocale('es');
  });

  it('no renderiza nada sin resultado', () => {
    const fixture = setFx(null);
    expect(fixture.nativeElement.querySelector('.result-fx')).toBeNull();
  });

  it('muestra la calavera, la carta partida y el nombre del derrotado', () => {
    TestBed.inject(I18nService).setLocale('es');
    const fixture = setFx({
      id: 1,
      kind: 'defeat',
      playerId: 'P2',
      playerName: 'Luis',
    });

    expect(fixture.nativeElement.querySelector('.result-fx--defeat')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.defeat-fx__skull')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.defeat-fx__half')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Luis ha sido derrotado');
  });

  it('muestra las cartas en círculo, la copa y la victoria', () => {
    TestBed.inject(I18nService).setLocale('es');
    const fixture = setFx({
      id: 2,
      kind: 'victory',
      playerId: 'P1',
      playerName: 'Ana',
    });

    expect(fixture.nativeElement.querySelector('.result-fx--victory')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.victory-fx__card')).toHaveLength(16);
    expect(fixture.nativeElement.querySelector('.victory-fx__trophy')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Ana');
    expect(fixture.nativeElement.textContent).toContain('Victoria');
  });
});
