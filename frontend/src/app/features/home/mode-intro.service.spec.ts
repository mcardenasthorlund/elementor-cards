import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModeIntroService } from './mode-intro.service';

describe('ModeIntroService', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('recorre todas las fases y ejecuta la acción entre el cierre y la apertura', async () => {
    vi.useFakeTimers();
    const service = TestBed.inject(ModeIntroService);
    const action = vi.fn();

    const done = service.play('duel', action);

    expect(service.state()?.phase).toBe('preparing');

    await vi.advanceTimersByTimeAsync(30);
    expect(service.state()?.phase).toBe('covering');

    await vi.advanceTimersByTimeAsync(300);
    expect(service.state()?.phase).toBe('revealed');

    await vi.advanceTimersByTimeAsync(620);
    expect(service.state()?.phase).toBe('hiding');

    await vi.advanceTimersByTimeAsync(280);
    expect(action).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(40);
    expect(service.state()?.phase).toBe('opening');

    await vi.advanceTimersByTimeAsync(420);
    await done;

    expect(service.state()).toBeNull();
  });

  it('ignora una segunda transición mientras la primera está activa', async () => {
    vi.useFakeTimers();
    const service = TestBed.inject(ModeIntroService);
    const first = vi.fn();
    const second = vi.fn();

    const done = service.play('duel', first);
    void service.play('royale', second);

    await vi.advanceTimersByTimeAsync(30 + 300 + 620 + 280 + 40 + 420);
    await done;

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });
});
