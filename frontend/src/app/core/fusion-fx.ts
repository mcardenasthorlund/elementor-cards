import type { CardInstance, GameEvent, PlayerId } from '@shared/index';

export { FUSION_ANIMATION_MS } from '@shared/index';

export interface FusionFxData {
  playerId: PlayerId;
  sources: [CardInstance, CardInstance];
  fused: CardInstance;
  drawn: CardInstance | null;
}

export function fusionFxFromEvent(
  event: Extract<GameEvent, { type: 'fusion' }>,
): FusionFxData {
  return {
    playerId: event.playerId,
    sources: event.sources,
    fused: event.fused,
    drawn: event.drawn,
  };
}
