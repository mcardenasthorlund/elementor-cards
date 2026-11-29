import type { CardInstance } from '../models/card.model';
import type {
  GamePhase,
  GameState,
  LogEntry,
  PendingAttack,
  PlayerId,
} from '../models/game-state.model';

export interface PlayerView {
  id: PlayerId;
  name: string;
  hp: number;
  /** Solo la mano propia. La del rival llega vacia. */
  hand: CardInstance[];
  handCount: number;
  activeDeckCount: number;
  usedDeckCount: number;
  /** Campo propio completo; el rival solo despues de la revelacion. */
  field: CardInstance[];
  fieldCount: number;
  ready: boolean;
  mulliganUsed: boolean;
  attacksThisRound: number;
}

export interface GameView {
  gameId: string;
  round: number;
  phase: GamePhase;
  players: Record<PlayerId, PlayerView>;
  viewerId: PlayerId;
  currentAttacker: PlayerId | null;
  initiativeWinner: PlayerId | null;
  valSums: Record<PlayerId, number> | null;
  pendingAttack: PendingAttack | null;
  winner: PlayerId | 'draw' | null;
  log: LogEntry[];
}

/**
 * Convierte el estado completo del motor en lo que puede ver un jugador.
 *
 * - Su mano y su campo son completos.
 * - La mano rival solo expone el numero de cartas.
 * - El campo rival permanece oculto hasta la revelacion.
 * - Los mazos solo exponen longitudes.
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
      hand: isViewer ? structuredClone(player.hand) : [],
      handCount: player.hand.length,
      activeDeckCount: player.activeDeck.length,
      usedDeckCount: player.usedDeck.length,
      field: showField ? structuredClone(player.field) : [],
      fieldCount: player.field.length,
      ready: player.ready,
      mulliganUsed: player.mulliganUsed,
      attacksThisRound: player.attacksThisRound,
    };
  }

  return {
    gameId: state.gameId,
    round: state.round,
    phase: state.phase,
    players,
    viewerId,
    currentAttacker: state.currentAttacker,
    initiativeWinner: state.initiativeWinner,
    valSums: state.valSums ? { ...state.valSums } : null,
    pendingAttack: state.pendingAttack ? structuredClone(state.pendingAttack) : null,
    winner: state.winner,
    log: structuredClone(state.log),
  };
}
