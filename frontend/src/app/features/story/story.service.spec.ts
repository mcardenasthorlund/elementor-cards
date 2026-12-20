import { describe, expect, it } from 'vitest';
import { STORY_PHASES, phaseById } from './story-phases';
import { StoryService } from './story.service';

function phase(id: string) {
  const found = phaseById(id);
  if (!found) throw new Error(`Fase desconocida: ${id}`);
  return found;
}

describe('StoryService', () => {
  it('solo desbloquea la primera fase al empezar', () => {
    const story = new StoryService();

    expect(story.isUnlocked(phase('fuego'))).toBe(true);
    for (const other of STORY_PHASES.filter((item) => item.id !== 'fuego')) {
      expect(story.isUnlocked(other)).toBe(false);
    }
    expect(story.progress()).toBe(0);
  });

  it('desbloquea en cadena y exige completar las dos ramas', () => {
    const story = new StoryService();

    story.completePhase('fuego');
    expect(story.isUnlocked(phase('agua'))).toBe(true);
    expect(story.currentPhaseId()).toBe('agua');

    story.completePhase('agua');
    expect(story.isUnlocked(phase('tierra'))).toBe(true);
    expect(story.isUnlocked(phase('viento'))).toBe(true);

    story.completePhase('tierra');
    expect(story.isUnlocked(phase('rayo'))).toBe(false);

    story.completePhase('viento');
    expect(story.isUnlocked(phase('rayo'))).toBe(true);
    expect(story.progress()).toBe(4);
  });

  it('desbloquea la fase final tras las dos ramas de luz y oscuridad', () => {
    const story = new StoryService();

    for (const id of ['fuego', 'agua', 'tierra', 'viento', 'rayo', 'hielo', 'luz']) {
      story.completePhase(id);
    }
    expect(story.isUnlocked(phase('gravedad'))).toBe(false);

    story.completePhase('oscuridad');
    expect(story.isUnlocked(phase('gravedad'))).toBe(true);

    story.completePhase('gravedad');
    expect(story.isUnlocked(phase('arcoiris'))).toBe(true);
  });

  it('marca el regreso desde una fase para saltar la intro una sola vez', () => {
    const story = new StoryService();
    expect(story.consumeReturnFromWorld()).toBe(false);

    story.markOpeningPhase();
    expect(story.consumeReturnFromWorld()).toBe(true);
    expect(story.consumeReturnFromWorld()).toBe(false);
  });

  it('reinicia el progreso en memoria', () => {
    const story = new StoryService();
    story.completePhase('fuego');
    story.reset();

    expect(story.progress()).toBe(0);
    expect(story.currentPhaseId()).toBe('fuego');
    expect(story.isUnlocked(phase('agua'))).toBe(false);
  });
});
