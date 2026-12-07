import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BattleFx, BattleFxOutcome } from '../../core/battle-fx';
import type { Element } from '@shared/models/card.model';
import { BattleFxComponent } from './battle-fx.component';

function battleFor(
  element: Element,
  outcome: BattleFxOutcome = 'hit',
  extraTargets: BattleFx['extraTargets'] = [],
): BattleFx {
  return {
    id: 7,
    kind: 'attack',
    sourceInstanceId: 'P1-1-agua',
    targetInstanceId: 'P2-1-fuego',
    targetPlayerId: 'P2',
    sourceElement: element,
    roll: 5,
    outcome,
    damage: outcome === 'hit' ? 3 : 0,
    blocked: 0,
    extraTargets,
  };
}

function render(element: Element, outcome: BattleFxOutcome = 'hit') {
  const fixture = TestBed.createComponent(BattleFxComponent);
  fixture.componentRef.setInput('battle', battleFor(element, outcome));
  fixture.detectChanges();
  vi.advanceTimersByTime(0);
  fixture.detectChanges();
  return fixture;
}

describe('BattleFxComponent', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [BattleFxComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('elige un efecto distinto para cada elemento', () => {
    const cases: Array<[Element, string]> = [
      ['fuego', '.fx-fire-arrow'],
      ['agua', '.fx-water-wave'],
      ['luz', '.fx-light-beam'],
      ['oscuridad', '.fx-darkness-mass'],
      ['gravedad', '.fx-gravity-ring'],
      ['viento', '.fx-cloud'],
      ['tierra', '.fx-rock'],
      ['rayo', '.fx-beam--core'],
      ['hielo', '.fx-ice-shard'],
      ['arcoiris', '.fx-rainbow-beam'],
    ];

    for (const [element, selector] of cases) {
      const fixture = render(element);
      const root = fixture.nativeElement.querySelector('.battle-fx') as HTMLElement | null;
      expect(root?.getAttribute('data-effect')).toBe(element);
      expect(fixture.nativeElement.querySelector(selector)).toBeTruthy();
      fixture.destroy();
    }
  });

  it('orienta la trayectoria con el ángulo entre cartas', () => {
    const fixture = render('fuego');
    expect(fixture.nativeElement.querySelectorAll('.fx-lane')).toHaveLength(1);
    const lane = fixture.nativeElement.querySelector('.fx-lane') as HTMLElement | null;
    expect(lane?.style.transform).toMatch(/rotate\(-?[\d.]+deg\)/);
  });

  it('duplica la trayectoria a cada objetivo extra con un desfase mínimo', () => {
    const fixture = TestBed.createComponent(BattleFxComponent);
    fixture.componentRef.setInput(
      'battle',
      battleFor('rayo', 'hit', [
        { targetInstanceId: 'P2-2-agua', targetPlayerId: 'P2', damage: 2, blocked: 0 },
        { targetInstanceId: 'P2-3-fuego', targetPlayerId: 'P2', damage: 1, blocked: 0 },
      ]),
    );
    fixture.detectChanges();
    vi.advanceTimersByTime(0);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.fx-lane')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.fx-beam--core')).toHaveLength(1);

    vi.advanceTimersByTime(80);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.fx-lane')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.fx-beam--core')).toHaveLength(2);

    vi.advanceTimersByTime(80);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.fx-lane')).toHaveLength(3);
    expect(fixture.nativeElement.querySelectorAll('.fx-beam--core')).toHaveLength(3);
  });

  it('oculta el impacto cuando el ataque falla', () => {
    const hit = render('tierra');
    expect(hit.nativeElement.querySelector('.battle-fx--miss')).toBeNull();
    hit.destroy();

    const miss = render('tierra', 'miss');
    expect(miss.nativeElement.querySelector('.battle-fx--miss')).toBeTruthy();
  });

  it('muestra el resultado del combate', () => {
    const fixture = render('rayo');
    expect(fixture.nativeElement.textContent).toContain('¡Acierto!');
    expect(fixture.nativeElement.textContent).toContain('-3');
  });
});
