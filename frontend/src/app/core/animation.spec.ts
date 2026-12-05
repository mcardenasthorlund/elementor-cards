import { describe, expect, it } from 'vitest';
import { createGame, type CardInstance, type GameEvent } from '@shared/index';
import {
  buildDeathFx,
  buildHpFx,
  buildSpawnIds,
  deathHiddenIds,
} from './animation';

function sampleCard(): CardInstance {
  return createGame({ seed: 31 }).players.P1.field[0]!;
}

describe('animación de cambio y muerte', () => {
  it('genera el efecto de vida de una penalización que sobrevive', () => {
    const card = sampleCard();
    const event: GameEvent = {
      type: 'swapPenalty',
      playerId: 'P1',
      outgoingInstanceId: 'out',
      incoming: { ...card, currentHp: 4 },
      amount: 3,
      hpBefore: 7,
      hpAfter: 4,
      died: false,
    };
    const fx = buildHpFx([event], 10);
    expect(fx).toEqual([
      { instanceId: card.instanceId, from: 7, to: 4, amount: 3, seq: 10 },
    ]);
  });

  it('construye la explosión de una carta eliminada en combate', () => {
    const card = sampleCard();
    const events: GameEvent[] = [
      {
        type: 'death',
        playerId: 'P1',
        instanceId: card.instanceId,
        cardName: card.definition.name,
        replacementInstanceId: 'replacement',
      },
      { type: 'life', playerId: 'P1', amount: -1 },
    ];
    const death = buildDeathFx({ P1: [card], P2: [] }, events, 5);
    expect(death).toBeTruthy();
    expect(death?.cards[0]).toMatchObject({
      instanceId: card.instanceId,
      anchorInstanceId: card.instanceId,
      targetInstanceId: 'replacement',
      mode: 'battle',
      amount: 0,
    });
    expect(death?.cards[0]?.card.currentHp).toBe(0);
    expect(death?.lifeLoss).toBe(1);
    expect(deathHiddenIds(death)).toEqual(
      new Set([card.instanceId, 'replacement']),
    );
  });

  it('usa la vista previa de la entrante cuando muere por penalización', () => {
    const card = sampleCard();
    const event: GameEvent = {
      type: 'swapPenalty',
      playerId: 'P1',
      outgoingInstanceId: 'out',
      incoming: { ...card, currentHp: 5 },
      amount: 6,
      hpBefore: 5,
      hpAfter: 0,
      died: true,
      replacementInstanceId: 'free',
    };
    const death = buildDeathFx({ P1: [], P2: [] }, [event], 6);
    expect(death?.cards[0]).toMatchObject({
      instanceId: card.instanceId,
      anchorInstanceId: 'out',
      targetInstanceId: 'free',
      mode: 'penalty',
      amount: 6,
    });
  });

  it('reúne los IDs que deben aparecer con animación', () => {
    const events: GameEvent[] = [
      {
        type: 'swap',
        playerId: 'P1',
        outgoingInstanceIds: ['a'],
        incomingInstanceIds: ['b', 'c'],
      },
      { type: 'replace', playerId: 'P2', instanceId: 'd', cardName: 'D' },
      {
        type: 'swapPenalty',
        playerId: 'P1',
        outgoingInstanceId: 'x',
        incoming: sampleCard(),
        amount: 5,
        hpBefore: 5,
        hpAfter: 0,
        died: true,
        replacementInstanceId: 'e',
      },
    ];
    expect(buildSpawnIds(events)).toEqual(new Set(['b', 'c', 'd', 'e']));
  });
});
