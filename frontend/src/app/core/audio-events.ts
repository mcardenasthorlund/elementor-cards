import type { GameEvent } from '@shared/index';
import type { AudioService, SfxId } from './audio.service';

/**
 * Traduce los eventos de una resolución a efectos de sonido.
 * Los dados se omiten aquí porque suenan sincronizados con DiceRollerComponent.
 */
export interface GameAudioContext {
  /** Jugador cuya perspectiva se está mostrando; define victoria o derrota. */
  viewerId?: string | null;
}

export function playGameEvents(
  audio: AudioService,
  events: readonly GameEvent[],
  context: GameAudioContext = {},
): void {
  const cues = new Set<SfxId>();
  let damage = 0;

  for (const event of events) {
    switch (event.type) {
      case 'damage':
        damage += event.amount;
        break;
      case 'life':
        cues.add('swap-penalty');
        break;
      case 'heal':
        cues.add('heal');
        break;
      case 'curse':
        cues.add('curse');
        break;
      case 'death':
        cues.add('death');
        break;
      case 'swapPenalty':
        cues.add('swap-penalty');
        break;
      case 'replace':
      case 'reveal':
        cues.add('card-draw');
        break;
      case 'swap':
        cues.add('card-draw');
        break;
      case 'ability':
        cues.add('ability');
        break;
      case 'freeze':
        cues.add('freeze');
        break;
      case 'fusion':
        cues.add('fusion');
        break;
      case 'turn':
        cues.add('turn');
        break;
      case 'skipTurn':
        cues.add('ui-cancel');
        break;
      case 'timeout':
        cues.add('timeout');
        break;
      case 'elimination':
        cues.add('elimination');
        break;
      case 'gameover':
        if (event.winner === 'draw') cues.add('draw');
        else if (context.viewerId && event.winner !== context.viewerId) cues.add('defeat');
        else cues.add('victory');
        break;
      case 'dice':
        break;
    }
  }

  if (damage > 0) cues.add(damage >= 3 ? 'hit-heavy' : 'hit');

  for (const cue of cues) audio.playSfx(cue);
}
