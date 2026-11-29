import { CARD_IDS, getCardDefinition } from '../data/cards.catalog';
import type { CardInstance } from '../models/card.model';
import type { GameState, PlayerId, PlayerState } from '../models/game-state.model';
import { shuffleInPlace } from './rng';

export function createCardInstance(
  cardId: string,
  playerId: PlayerId,
  instanceId = `${playerId}:${cardId}`,
): CardInstance {
  const definition = getCardDefinition(cardId);
  return {
    instanceId,
    cardId: definition.id,
    currentHp: definition.hp,
    maxHp: definition.hp,
    cooldownRemaining: 0,
    atkModifier: 0,
    nextRollModifier: 0,
    attackedThisRound: false,
    attacksReceivedThisRound: 0,
    abilityUsedThisRound: false,
    survivedAttackThisRound: false,
    revealed: false,
  };
}

export function createPlayerDeck(playerId: PlayerId): CardInstance[] {
  return CARD_IDS.map((cardId) => createCardInstance(cardId, playerId));
}

export function shuffleDeck(state: GameState, deck: CardInstance[]): void {
  shuffleInPlace(state, deck);
}

export function drawOne(state: GameState, player: PlayerState): CardInstance | null {
  if (player.activeDeck.length === 0) {
    recycleUsedDeck(state, player);
  }
  const card = player.activeDeck.pop() ?? null;
  if (card && player.hand.length < 10) {
    player.hand.push(card);
    return card;
  }
  return null;
}

export function drawUpTo(state: GameState, player: PlayerState, target: number): void {
  while (player.hand.length < target) {
    const drawn = drawOne(state, player);
    if (!drawn) return;
  }
}

export function recycleUsedDeck(state: GameState, player: PlayerState): void {
  if (player.usedDeck.length === 0) return;
  player.activeDeck = player.usedDeck;
  player.usedDeck = [];
  for (const card of player.activeDeck) {
    card.currentHp = card.maxHp;
    card.revealed = false;
  }
  shuffleDeck(state, player.activeDeck);
}

export function moveFieldToUsed(player: PlayerState): void {
  for (const card of player.field) {
    card.currentHp = card.maxHp;
    card.revealed = false;
    resetCardRoundFlags(card);
    player.usedDeck.push(card);
  }
  player.field = [];
}

/** Solo baja el CD de las cartas que estan en el mazo activo, según el reglamento. */
export function tickActiveDeckCooldowns(player: PlayerState): void {
  for (const card of player.activeDeck) {
    if (card.cooldownRemaining > 0) {
      card.cooldownRemaining -= 1;
    }
  }
}

export function resetCardRoundFlags(card: CardInstance): void {
  card.atkModifier = 0;
  card.attackedThisRound = false;
  card.attacksReceivedThisRound = 0;
  card.abilityUsedThisRound = false;
  card.survivedAttackThisRound = false;
}

export function allPlayerCards(player: PlayerState): CardInstance[] {
  return [...player.hand, ...player.activeDeck, ...player.usedDeck, ...player.field];
}

export function resetPlayerRoundState(player: PlayerState): void {
  player.ready = false;
  player.mulliganUsed = false;
  player.attacksThisRound = 0;
  for (const card of allPlayerCards(player)) {
    card.attackedThisRound = false;
    card.attacksReceivedThisRound = 0;
    card.abilityUsedThisRound = false;
    card.survivedAttackThisRound = false;
    card.atkModifier = 0;
  }
}

export function returnCardsToActiveDeck(
  state: GameState,
  player: PlayerState,
  cards: CardInstance[],
): void {
  const ids = new Set(cards.map((card) => card.instanceId));
  const kept = player.hand.filter((card) => !ids.has(card.instanceId));
  const returned = player.hand.filter((card) => ids.has(card.instanceId));
  player.hand = kept;
  player.activeDeck.push(...returned);
  shuffleDeck(state, player.activeDeck);
}
