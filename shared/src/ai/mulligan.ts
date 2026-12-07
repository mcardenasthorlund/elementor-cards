import type { GameState, PlayerId } from '../models/game-state.model';
import { cardValue } from './evaluate';
import type { BotDifficulty } from './types';

/**
 * Elige hasta dos cartas para cambiar al empezar. Es determinista: puntúa las
 * cartas con información pública y cambia las más débiles. Un VAL bajo es
 * valioso porque da la iniciativa, así que resta en la puntuación.
 */
export function chooseMulligan(
  state: GameState,
  playerId: PlayerId,
  difficulty: BotDifficulty,
): string[] {
  if (difficulty === 'easy') return [];

  const field = state.players[playerId].field;
  if (field.length <= 1) return [];

  const threshold =
    difficulty === 'normal' ? 16 : difficulty === 'hard' ? 18 : 19;

  const ranked = [...field]
    .map((card) => ({
      instanceId: card.instanceId,
      score: cardValue(card) - card.definition.val * 1.5,
    }))
    .sort((first, second) => first.score - second.score);

  const selected = ranked
    .filter((entry) => entry.score < threshold)
    .slice(0, 2)
    .map((entry) => entry.instanceId);

  // Nunca cambia toda la mesa: deja siempre al menos una carta.
  if (selected.length >= field.length) selected.pop();
  return selected;
}
