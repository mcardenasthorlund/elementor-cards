import { TestBed } from '@angular/core/testing';
import { createGame } from '@shared/index';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerPanelComponent, type PlayerPanelData } from './player-panel.component';

function basePlayer(overrides: Partial<PlayerPanelData> = {}): PlayerPanelData {
  const card = createGame({ seed: 4 }).players.P1.field[0]!;
  return {
    id: 'P2',
    name: 'Bravo',
    hp: 0,
    maxHp: 10,
    field: [card],
    eliminated: true,
    placement: 3,
    ...overrides,
  };
}

function setup(player: PlayerPanelData, options: { targetable?: boolean; current?: boolean } = {}) {
  const fixture = TestBed.createComponent(PlayerPanelComponent);
  fixture.componentRef.setInput('player', player);
  fixture.componentRef.setInput('phase', 'PLAY');
  fixture.componentRef.setInput('isCurrent', options.current ?? true);
  fixture.componentRef.setInput('controllable', true);
  if (options.targetable) {
    fixture.componentRef.setInput('targetableIds', new Set(player.field.map((card) => card.instanceId)));
  }
  fixture.detectChanges();
  return fixture;
}

describe('PlayerPanelComponent: jugador eliminado', () => {
  afterEach(() => {
    TestBed.inject(I18nService).setLocale('es');
  });

  it('oculta las cartas, muestra la calavera y el puesto', () => {
    const fixture = setup(basePlayer());
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.player-panel--eliminated')).toBeTruthy();
    expect(el.querySelector('.player-panel__eliminated')).toBeTruthy();
    expect(el.querySelector('.player-panel__skull')).toBeTruthy();
    expect(el.querySelector('.player-panel__skull svg')).toBeTruthy();
    expect(el.querySelector('app-elemental-card')).toBeNull();
    expect(el.querySelector('.field-abilities')).toBeNull();
    expect(el.querySelector('.player-panel__eliminated-label')?.textContent).toContain('Eliminado');
    expect(el.querySelector('.player-panel__placement')?.textContent).toContain('3');
  });

  it('nunca permite seleccionar ni marcar como objetivo a un eliminado', () => {
    const player = basePlayer();
    const fixture = setup(player, { targetable: true, current: true });
    const card = player.field[0]!;

    expect(fixture.componentInstance.isSelectable(card)).toBe(false);
    expect(fixture.componentInstance.isTargetable(card)).toBe(false);
    expect(fixture.componentInstance.isHighlighted(card)).toBe(false);
    expect(fixture.componentInstance.activeCards()).toEqual([]);
  });

  it('un jugador vivo conserva sus cartas y no muestra la calavera', () => {
    const fixture = setup(basePlayer({ hp: 6, eliminated: false, placement: undefined }));
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.player-panel--eliminated')).toBeNull();
    expect(el.querySelector('.player-panel__skull')).toBeNull();
    expect(el.querySelector('app-elemental-card')).toBeTruthy();
  });
});
