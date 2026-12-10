import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@shared/index';
import { resultFxFromEvents } from './result-fx';

const players = {
  P1: { name: 'Ana' },
  P2: { name: 'Luis' },
  P3: { name: 'Eva' },
};

describe('resultFxFromEvents', () => {
  it('encola una derrota por cada eliminación', () => {
    const events: GameEvent[] = [
      { type: 'elimination', playerId: 'P3' },
      { type: 'elimination', playerId: 'P2' },
    ];

    const result = resultFxFromEvents(events, players);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ kind: 'defeat', playerName: 'Eva' });
    expect(result[1]).toMatchObject({ kind: 'defeat', playerName: 'Luis' });
  });

  it('añade la victoria después de la última derrota', () => {
    const events: GameEvent[] = [
      { type: 'elimination', playerId: 'P2' },
      { type: 'gameover', winner: 'P1' },
    ];

    const result = resultFxFromEvents(events, players);

    expect(result.map((item) => item.kind)).toEqual(['defeat', 'victory']);
    expect(result[1]).toMatchObject({ kind: 'victory', playerName: 'Ana' });
  });

  it('no crea victoria en un empate', () => {
    const result = resultFxFromEvents(
      [
        { type: 'elimination', playerId: 'P1' },
        { type: 'elimination', playerId: 'P2' },
        { type: 'gameover', winner: 'draw' },
      ],
      players,
    );

    expect(result.every((item) => item.kind === 'defeat')).toBe(true);
  });
});
