import type { CardInstance, GameEvent, PlayerId } from '@shared/index';

export interface HpFx {
  instanceId: string;
  from: number;
  to: number;
  amount: number;
  seq: number;
}

export interface DeathFxCard {
  instanceId: string;
  card: CardInstance;
  /** Carta que ocupa el hueco en el DOM y sirve de ancla para la animación. */
  anchorInstanceId: string | null;
  targetInstanceId: string | null;
  amount: number;
  mode: 'battle' | 'penalty';
}

export interface DeathFx {
  id: number;
  playerId: PlayerId;
  cards: DeathFxCard[];
  lifeLoss: number;
}

/**
 * Construye la información de animación de muerte a partir del campo previo
 * (para conservar la cara de la carta eliminada) y los eventos del motor.
 */
export function buildDeathFx(
  previousField: Partial<Record<PlayerId, CardInstance[]>>,
  events: GameEvent[],
  id: number,
): DeathFx | null {
  const cards: DeathFxCard[] = [];
  let playerId: PlayerId | null = null;

  for (const event of events) {
    if (event.type === 'death') {
      playerId ??= event.playerId;
      const card = previousField[event.playerId]?.find(
        (candidate) => candidate.instanceId === event.instanceId,
      );
      if (!card) continue;
      cards.push({
        instanceId: event.instanceId,
        card: { ...card, currentHp: 0 },
        anchorInstanceId: event.instanceId,
        targetInstanceId: event.replacementInstanceId ?? null,
        amount: 0,
        mode: 'battle',
      });
    }

    if (event.type === 'swapPenalty' && event.died) {
      playerId ??= event.playerId;
      cards.push({
        instanceId: event.incoming.instanceId,
        card: { ...event.incoming, currentHp: 0 },
        anchorInstanceId: event.outgoingInstanceId,
        targetInstanceId: event.replacementInstanceId ?? null,
        amount: event.amount,
        mode: 'penalty',
      });
    }
  }

  if (cards.length === 0) return null;

  const lifeLoss = events.reduce(
    (total, event) =>
      event.type === 'life' && event.amount < 0 ? total + Math.abs(event.amount) : total,
    0,
  );

  return {
    id,
    playerId: playerId ?? 'P1',
    cards,
    lifeLoss,
  };
}

/** Efectos de vida para cartas que entran con penalización y sobreviven. */
export function buildHpFx(events: GameEvent[], seqStart: number): HpFx[] {
  return events
    .filter(
      (event): event is Extract<GameEvent, { type: 'swapPenalty' }> =>
        event.type === 'swapPenalty' && !event.died && event.amount > 0,
    )
    .map((event, index) => ({
      instanceId: event.incoming.instanceId,
      from: event.hpBefore,
      to: event.hpAfter,
      amount: event.amount,
      seq: seqStart + index,
    }));
}

/** IDs que deben animarse al aparecer. */
export function buildSpawnIds(events: GameEvent[]): Set<string> {
  const ids = new Set<string>();
  for (const event of events) {
    if (event.type === 'swap') {
      for (const id of event.incomingInstanceIds) ids.add(id);
    }
    if (event.type === 'replace') {
      ids.add(event.instanceId);
    }
    if (event.type === 'swapPenalty' && event.replacementInstanceId) {
      ids.add(event.replacementInstanceId);
    }
  }
  return ids;
}

/**
 * IDs que deben permanecer ocultos durante la animación de muerte: la carta
 * que sale (o muere) y la que la reemplaza en el mismo hueco.
 */
export function deathHiddenIds(death: DeathFx | null): Set<string> {
  const ids = new Set<string>();
  if (!death) return ids;
  for (const card of death.cards) {
    if (card.anchorInstanceId) ids.add(card.anchorInstanceId);
    if (card.targetInstanceId) ids.add(card.targetInstanceId);
  }
  return ids;
}
