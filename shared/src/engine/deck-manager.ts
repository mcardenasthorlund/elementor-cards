import type { CardInstance } from '../models/card.model';
import type { GameState, PlayerState } from '../models/game-state.model';
import { shuffleInPlace } from './rng';

export function shuffleDeck(state: GameState, deck: CardInstance[]): void {
  shuffleInPlace(state, deck);
}

/** Roba la primera carta del mazo (la última del array). */
export function drawOne(player: PlayerState): CardInstance | null {
  return player.deck.pop() ?? null;
}

/**
 * Prepara una carta para entrar en mesa a plena vida.
 * Si todavía le queda agotamiento, entra marcada como agotada.
 */
export function resetCardForField(card: CardInstance, turnNumber = 0): void {
  card.currentHp = card.maxHp;
  card.atkModifier = 0;
  card.nextRollModifier = 0;
  card.actedThisTurn = turnNumber < card.exhaustedUntilTurn;
  card.attacksReceived = 0;
  card.survivedAttack = false;
  card.revealed = true;
}

/** Prepara una carta que vuelve al mazo. Conserva su enfriamiento. */
export function resetCardForDeck(card: CardInstance): void {
  card.currentHp = card.maxHp;
  card.atkModifier = 0;
  card.nextRollModifier = 0;
  card.actedThisTurn = false;
  card.attacksReceived = 0;
  card.survivedAttack = false;
  card.revealed = false;
}

/** Devuelve cartas al mazo, las baraja y las deja listas para volver a salir. */
export function returnCardsToDeck(
  state: GameState,
  player: PlayerState,
  cards: CardInstance[],
): void {
  for (const card of cards) {
    resetCardForDeck(card);
    player.deck.push(card);
  }
  shuffleDeck(state, player.deck);
}

/** Baja el CD de todas las cartas propias al inicio del turno. */
export function tickCooldowns(player: PlayerState): void {
  for (const card of [...player.field, ...player.deck]) {
    if (card.cooldownRemaining > 0) {
      card.cooldownRemaining -= 1;
    }
  }
}

/** Limpia modificadores temporales al cerrar un turno. */
export function clearTurnModifiers(player: PlayerState): void {
  for (const card of player.field) {
    card.atkModifier = 0;
    card.attacksReceived = 0;
    card.survivedAttack = false;
  }
}

export function allPlayerCards(player: PlayerState): CardInstance[] {
  return [...player.field, ...player.deck];
}
