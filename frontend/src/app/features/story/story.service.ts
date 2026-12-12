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

    const next = STORY_PHASES.find(
      (phase) =>
        !completed.has(phase.id) &&
        phase.requires.every((required) => completed.has(required)),
    );
    this.currentId.set(next?.id ?? phaseId);
  }

  reset(): void {
    this.completedIds.set(new Set());
    this.currentId.set(STORY_START_PHASE);
  }
}
