import { Injectable, signal } from '@angular/core';

export type ModeIntroId = 'duel' | 'royale' | 'story' | 'bot' | 'dev' | 'cinema';

export type ModeIntroPhase =
  | 'preparing'
  | 'covering'
  | 'revealed'
  | 'hiding'
  | 'opening';

export interface ModeIntroState {
  mode: ModeIntroId;
  phase: ModeIntroPhase;
}

const COVER_MS = 300;
const REVEAL_HOLD_MS = 620;
const HIDE_MS = 280;
const OPEN_MS = 420;

@Injectable({ providedIn: 'root' })
export class ModeIntroService {
  readonly state = signal<ModeIntroState | null>(null);

  private busy = false;

  async play(
    mode: ModeIntroId,
    action: () => void | Promise<unknown>,
  ): Promise<void> {
    if (this.busy) return;
    this.busy = true;

    if (this.prefersReducedMotion()) {
      try {
        await action();
      } finally {
        this.busy = false;
      }
      return;
    }

    try {
      this.state.set({ mode, phase: 'preparing' });
      await this.wait(30);
      this.state.set({ mode, phase: 'covering' });
      await this.wait(COVER_MS);

      this.state.set({ mode, phase: 'revealed' });
      await this.wait(REVEAL_HOLD_MS);

      this.state.set({ mode, phase: 'hiding' });
      await this.wait(HIDE_MS);

      await action();
      await this.wait(40);

      this.state.set({ mode, phase: 'opening' });
      await this.wait(OPEN_MS);
    } finally {
      this.state.set(null);
      this.busy = false;
    }
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
