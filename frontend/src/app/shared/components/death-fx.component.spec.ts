import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '@shared/index';
import type { DeathFx } from '../../core/animation';
import { DeathFxComponent } from './death-fx.component';

function rect(left: number, top: number): DOMRect {
  return {
    left,
    top,
    width: 100,
    height: 140,
    right: left + 100,
    bottom: top + 140,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

describe('DeathFxComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeathFxComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('parte la carta, explota y lanza el rayo con un -1 gigante', () => {
    vi.useFakeTimers();
    const card = createGame({ seed: 7 }).players.P1.field[0]!;
    const target = document.createElement('div');
    target.setAttribute('data-card-id', 'replacement');
    target.getBoundingClientRect = () => rect(100, 100);
    const panel = document.createElement('div');
    panel.setAttribute('data-player-panel', 'P1');
    panel.getBoundingClientRect = () => rect(50, 50);
    const hp = document.createElement('div');
    hp.setAttribute('data-player-hp', 'P1');
    hp.getBoundingClientRect = () => rect(180, 40);
    document.body.append(target, panel, hp);

    const death: DeathFx = {
      id: 1,
      playerId: 'P1',
      lifeLoss: 1,
      cards: [
        {
          instanceId: card.instanceId,
          card: { ...card, currentHp: 0 },
          anchorInstanceId: 'replacement',
          targetInstanceId: 'replacement',
          amount: 5,
          mode: 'penalty',
        },
      ],
    };

    const fixture = TestBed.createComponent(DeathFxComponent);
    fixture.componentRef.setInput('death', death);
    fixture.detectChanges();

    vi.advanceTimersByTime(20);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.death-ghost')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelectorAll('.death-ghost__half'),
    ).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('.death-ghost__burst')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.death-bolt')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.death-fx__life')).toBeTruthy();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain(card.definition.name);
    expect(text).toContain('¡Destruida!');
    expect(text).toContain('-5');
    expect(text).toContain('-1');
  });

  it('no renderiza nada sin muerte', () => {
    const fixture = TestBed.createComponent(DeathFxComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.death-ghost')).toBeNull();
  });
});
