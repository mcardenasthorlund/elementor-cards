import { describe, expect, it, vi } from 'vitest';
import type { GameEvent } from '@shared/index';
import { playGameEvents } from './audio-events';
import type { AudioService, SfxId } from './audio.service';

function fakeAudio(): {
  audio: AudioService;
  played: SfxId[];
  impacts: Array<{ element: string; heavy: boolean }>;
} {
  const played: SfxId[] = [];
  const impacts: Array<{ element: string; heavy: boolean }> = [];
  const audio = {
    playSfx: vi.fn((id: SfxId) => played.push(id)),
    playCardImpact: vi.fn((element: string, heavy = false) => impacts.push({ element, heavy })),
  } as unknown as AudioService;
  return { audio, played, impacts };
}

describe('playGameEvents', () => {
  it('ignores dice events because DiceRoller handles them', () => {
    const { audio, played } = fakeAudio();
    playGameEvents(audio, [{ type: 'dice', purpose: 'attack', value: 4 }]);
    expect(played).toEqual([]);
  });

  it('maps small and heavy damage to different impacts', () => {
    const light = fakeAudio();
    playGameEvents(light.audio, [
      { type: 'damage', target: 'card', playerId: 'P1', instanceId: 'c1', amount: 1, blocked: 0 },
    ]);
    expect(light.played).toContain('hit');
    expect(light.played).not.toContain('hit-heavy');

    const heavy = fakeAudio();
    playGameEvents(heavy.audio, [
      { type: 'damage', target: 'card', playerId: 'P1', instanceId: 'c1', amount: 4, blocked: 0 },
    ]);
    expect(heavy.played).toContain('hit-heavy');
  });

  it('mapea efectos básicos y deja victoria, derrota y fusión a sus animaciones', () => {
    const win = fakeAudio();
    playGameEvents(
      win.audio,
      [
        { type: 'heal', playerId: 'P1', amount: 2 },
        { type: 'fusion', playerId: 'P1', sourceInstanceIds: ['a', 'b'], sources: [] as never, fused: {} as never, drawn: null },
        { type: 'gameover', winner: 'P1' },
      ],
      { viewerId: 'P1' },
    );
    expect(win.played).toEqual(['heal']);

    const lose = fakeAudio();
    playGameEvents(lose.audio, [{ type: 'gameover', winner: 'P2' }], { viewerId: 'P1' });
    expect(lose.played).toEqual([]);

    const draw = fakeAudio();
    playGameEvents(draw.audio, [{ type: 'gameover', winner: 'draw' }], { viewerId: 'P1' });
    expect(draw.played).toEqual(['draw']);
  });

  it('usa el impacto elemental cuando se conoce el elemento atacante', () => {
    const light = fakeAudio();
    playGameEvents(
      light.audio,
      [{ type: 'damage', target: 'card', playerId: 'P2', instanceId: 'c1', amount: 1, blocked: 0 }],
      { attackElement: 'agua' },
    );
    expect(light.impacts).toEqual([{ element: 'agua', heavy: false }]);
    expect(light.played).not.toContain('hit');

    const heavy = fakeAudio();
    playGameEvents(
      heavy.audio,
      [{ type: 'damage', target: 'card', playerId: 'P2', instanceId: 'c1', amount: 4, blocked: 0 }],
      { attackElement: 'tierra' },
    );
    expect(heavy.impacts).toEqual([{ element: 'tierra', heavy: true }]);
    expect(heavy.played).not.toContain('hit-heavy');
  });

  it('plays one impact even if several damage events happen together', () => {
    const { audio, played } = fakeAudio();
    const events: GameEvent[] = [
      { type: 'damage', target: 'card', playerId: 'P1', instanceId: 'c1', amount: 1, blocked: 0 },
      { type: 'damage', target: 'card', playerId: 'P2', instanceId: 'c2', amount: 2, blocked: 0 },
    ];
    playGameEvents(audio, events);
    expect(played.filter((id) => id === 'hit' || id === 'hit-heavy')).toEqual(['hit-heavy']);
  });
});
