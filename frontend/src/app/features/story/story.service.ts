import { computed, Injectable, signal } from '@angular/core';
import {
  STORY_PHASES,
  STORY_START_PHASE,
  phaseById,
  type StoryPhase,
} from './story-phases';

@Injectable({ providedIn: 'root' })
export class StoryService {
  private readonly completedIds = signal<ReadonlySet<string>>(new Set());
  private readonly currentId = signal<string>(STORY_START_PHASE);

  readonly completed = this.completedIds.asReadonly();
  readonly currentPhaseId = this.currentId.asReadonly();
  readonly progress = computed(() => this.completedIds().size);
  readonly total = STORY_PHASES.length;

  isCompleted(phase: StoryPhase): boolean {
    return this.completedIds().has(phase.id);
  }

  isUnlocked(phase: StoryPhase): boolean {
    return phase.requires.every((required) => this.completedIds().has(required));
  }

  phase(id: string | null): StoryPhase | null {
    return phaseById(id);
  }

  setCurrent(phaseId: string): void {
    if (!phaseById(phaseId)) return;
    this.currentId.set(phaseId);
  }

  /** Marcado temporal mientras no existen batallas ni guardado de progreso. */
  completePhase(phaseId: string): void {
    if (!phaseById(phaseId)) return;
    const completed = new Set(this.completedIds());
    completed.add(phaseId);
    this.completedIds.set(completed);

    const next = this.nextAvailable(completed);
    this.currentId.set(next ?? phaseId);
  }

  snapshot(): { completed: string[]; current: string } {
    return {
      completed: [...this.completedIds()],
      current: this.currentId(),
    };
  }

  setProgress(completedInput: readonly string[], currentInput: string): void {
    const completed = new Set(
      completedInput.filter((id) => phaseById(id) !== null),
    );
    this.completedIds.set(completed);
    const current = phaseById(currentInput);
    this.currentId.set(current?.id ?? this.nextAvailable(completed) ?? STORY_START_PHASE);
  }

  async loadRemote(): Promise<boolean> {
    try {
      const response = await fetch('/api/story/progress', { credentials: 'include' });
      if (!response.ok) return false;
      const data = (await response.json()) as {
        completed?: string[];
        current?: string;
      };
      this.setProgress(data.completed ?? [], data.current ?? STORY_START_PHASE);
      return true;
    } catch {
      return false;
    }
  }

  async saveRemote(): Promise<boolean> {
    try {
      const response = await fetch('/api/story/progress', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.snapshot()),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  reset(): void {
    this.completedIds.set(new Set());
    this.currentId.set(STORY_START_PHASE);
  }

  private nextAvailable(completed: ReadonlySet<string>): string | null {
    const next = STORY_PHASES.find(
      (phase) =>
        !completed.has(phase.id) &&
        phase.requires.every((required) => completed.has(required)),
    );
    return next?.id ?? null;
  }
}
