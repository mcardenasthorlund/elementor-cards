import type { ArenaModifierId } from '../models/arena-modifier.model';
import type { CardInstance } from '../models/card.model';
import { normalizeAvatar, type AvatarConfig } from '../models/avatar.model';
import type {
  GamePhase,
  GameState,
  PendingAttack,
  PlayerId,
} from '../models/game-state.model';
import { MAX_PLAYER_HP } from '../models/game-state.model';

export interface PlayerView {
  id: PlayerId;
  name: string;
  avatar: AvatarConfig;
  hp: number;
  maxHp: number;
  /** Campo propio completo; el rival se oculta hasta la revelación. */
  field: CardInstance[];
  fieldCount: number;
  /** El mazo rival solo expone su longitud. */
  deckCount: number;
  ready: boolean;
  mulliganUsed: boolean;
  activeUsedThisTurn: boolean;
  eliminated: boolean;
  placement?: number;
}

export interface GameView {
  gameId: string;
  turnNumber: number;
  phase: GamePhase;
  players: Record<PlayerId, PlayerView>;
  playerOrder: PlayerId[];
  viewerId: PlayerId;
  activePlayer: PlayerId | null;
  initiativeWinner: PlayerId | null;
  valSums: Record<PlayerId, number> | null;
  pendingAttack: PendingAttack | null;
  winner: PlayerId | 'draw' | null;
  modifier: ArenaModifierId | null;
}

/**
 * Convierte el estado completo del motor en lo que puede ver un jugador.
 *
 * - Su campo es completo y visible durante la preparación.
 * - El campo rival permanece oculto hasta la revelación.
 * - El mazo solo expone su longitud.
 */
export function toGameView(
  state: GameState,
  viewerId: PlayerId,
  avatars: Partial<Record<PlayerId, AvatarConfig>> = {},
): GameView {
  const fieldsRevealed = state.phase !== 'PREPARE';
  const players = {} as Record<PlayerId, PlayerView>;

  for (const playerId of state.playerOrder) {
    const player = state.players[playerId]!;
    const isViewer = playerId === viewerId;
    const showField = isViewer || fieldsRevealed;

    players[playerId] = {
      id: player.id,
      name: player.name,
      avatar: normalizeAvatar(avatars[playerId]),
      hp: player.hp,
      maxHp: MAX_PLAYER_HP,
      field: showField ? structuredClone(player.field) : [],
      fieldCount: player.field.length,
      deckCount: player.deck.length,
      ready: player.ready,
      mulliganUsed: player.mulliganUsed,
      activeUsedThisTurn: player.activeUsedThisTurn,
      eliminated: player.eliminated,
      placement: player.placement,
    };
  }

  return {
    gameId: state.gameId,
    turnNumber: state.turnNumber,
    phase: state.phase,
    players,
    playerOrder: [...state.playerOrder],
    viewerId,
    activePlayer: state.activePlayer,
    initiativeWinner: state.initiativeWinner,
    valSums: state.valSums ? { ...state.valSums } : null,
    pendingAttack: state.pendingAttack ? structuredClone(state.pendingAttack) : null,
    winner: state.winner,
    modifier: state.modifier,
  };
}
