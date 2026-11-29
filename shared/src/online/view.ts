import type { CardInstance } from '../models/card.model';
import type {
  GamePhase,
  GameState,
  LogEntry,
  PendingAttack,
  PlayerId,
} from '../models/game-state.model';
import { MAX_PLAYER_HP } from '../models/game-state.model';

export interface PlayerView {
  id: PlayerId;
  name: string;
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
}

export interface GameView {
  gameId: string;
  turnNumber: number;
  phase: GamePhase;
  players: Record<PlayerId, PlayerView>;
  viewerId: PlayerId;
  activePlayer: PlayerId | null;
  initiativeWinner: PlayerId | null;
  valSums: Record<PlayerId, number> | null;
  pendingAttack: PendingAttack | null;
  winner: PlayerId | 'draw' | null;
  log: LogEntry[];
}

/**
 * Convierte el estado completo del motor en lo que puede ver un jugador.
 *
 * - Su campo es completo y visible durante la preparación.
 * - El campo rival permanece oculto hasta la revelación.
 * - El mazo solo expone su longitud.
 */
export function toGameView(state: GameState, viewerId: PlayerId): GameView {
  const fieldsRevealed = state.phase !== 'PREPARE';
  const players = {} as Record<PlayerId, PlayerView>;

  for (const playerId of ['P1', 'P2'] as const) {
    const player = state.players[playerId];
    const isViewer = playerId === viewerId;
    const showField = isViewer || fieldsRevealed;

    players[playerId] = {
      id: player.id,
      name: player.name,
      hp: player.hp,
      maxHp: MAX_PLAYER_HP,
      field: showField ? structuredClone(player.field) : [],
      fieldCount: player.field.length,
      deckCount: player.deck.length,
      ready: player.ready,
      mulliganUsed: player.mulliganUsed,
      activeUsedThisTurn: player.activeUsedThisTurn,
    };
  }

  return {
    gameId: state.gameId,
    turnNumber: state.turnNumber,
    phase: state.phase,
    players,
    viewerId,
    activePlayer: state.activePlayer,
    initiativeWinner: state.initiativeWinner,
    valSums: state.valSums ? { ...state.valSums } : null,
    pendingAttack: state.pendingAttack ? structuredClone(state.pendingAttack) : null,
    winner: state.winner,
    log: structuredClone(state.log),
  };
}
