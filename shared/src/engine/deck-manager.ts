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
 * Prepara una carta para entrar en mesa conservando su vida actual.
 * Las cartas nuevas ya vienen a plena vida; las que estuvieron en el mazo
 * mantienen el daño retenido por un cambio anterior.
 */
export function resetCardForField(card: CardInstance, turnNumber = 0): void {
  card.currentHp = Math.max(1, Math.min(card.maxHp, card.currentHp));
  card.atkModifier = 0;
  card.nextRollModifier = 0;
  card.actedThisTurn = turnNumber < card.exhaustedUntilTurn;
  card.attacksReceived = 0;
  card.survivedAttack = false;
  card.revealed = true;
}

/**
 * Prepara una carta que vuelve al mazo. Conserva su enfriamiento.
 * `preserveHp` se usa al cambiar cartas: el daño viaja con la carta.
 */
export function resetCardForDeck(card: CardInstance, preserveHp = false): void {
  if (!preserveHp) card.currentHp = card.maxHp;
  card.currentHp = Math.max(1, Math.min(card.maxHp, card.currentHp));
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
  preserveHp = false,
): void {
  for (const card of cards) {
    resetCardForDeck(card, preserveHp);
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
    card.chainReady = false;
  }
}

export function allPlayerCards(player: PlayerState): CardInstance[] {
  return [...player.field, ...player.deck];
}
