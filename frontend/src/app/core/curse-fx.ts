import type { GameEvent, PlayerId } from '@shared/index';

export interface CurseFxData {
  id: number;
  playerId: PlayerId;
  instanceId: string;
  amount: number;
  sourceName: string;
}

export const CURSE_FX_MS = 1400;
export const CURSE_FX_REDUCED_MS = 450;

export function buildCurseFx(events: GameEvent[], id: number): CurseFxData | null {
  const event = events.find(
    (item): item is Extract<GameEvent, { type: 'curse' }> => item.type === 'curse',
  );
  if (!event) return null;
  return {
    id,
    playerId: event.playerId,
    instanceId: event.instanceId,
    amount: event.amount,
    sourceName: event.sourceName,
  };
}
