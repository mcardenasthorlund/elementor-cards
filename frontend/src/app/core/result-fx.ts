import type { GameEvent, PlayerId } from '@shared/index';

export interface PlayerDefeatResultFx {
  id: number;
  kind: 'defeat';
  playerId: PlayerId;
  playerName: string;
}

export interface PlayerVictoryResultFx {
  id: number;
  kind: 'victory';
  playerId: PlayerId;
  playerName: string;
}

export type PlayerResultFx = PlayerDefeatResultFx | PlayerVictoryResultFx;

/**
 * Convierte los eventos de una resolución en las cinemáticas de resultado.
 * Las derrotas se encolan antes que la victoria para que la secuencia final
 * sea: cae el último rival y después se corona al ganador.
 */
export function resultFxFromEvents(
  events: readonly GameEvent[],
  players: Partial<Record<PlayerId, { name: string }>>,
  startId = 0,
): PlayerResultFx[] {
  const result: PlayerResultFx[] = [];
  let id = startId;

  const nameOf = (playerId: PlayerId): string => players[playerId]?.name ?? playerId;

  for (const event of events) {
    if (event.type !== 'elimination') continue;
    id += 1;
    result.push({
      id,
      kind: 'defeat',
      playerId: event.playerId,
      playerName: nameOf(event.playerId),
    });
  }

  const gameOver = events.find(
    (event): event is Extract<GameEvent, { type: 'gameover' }> => event.type === 'gameover',
  );
  if (gameOver && gameOver.winner !== 'draw') {
    id += 1;
    result.push({
      id,
      kind: 'victory',
      playerId: gameOver.winner,
      playerName: nameOf(gameOver.winner),
    });
  }

  return result;
}
