import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { phaseById, storyWorldFor } from './story-phases';
import { StoryMiniMapComponent } from './story-minimap.component';

function setup() {
  const fixture = TestBed.createComponent(StoryMiniMapComponent);
  fixture.componentRef.setInput('world', storyWorldFor(phaseById('fuego')!));
  fixture.detectChanges();
  return fixture;
}

describe('StoryMiniMapComponent', () => {
  it('dibuja caminos, edificios, NPCs y la puerta del volcán', () => {
    const fixture = setup();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.story-minimap__svg')).toBeTruthy();
    expect(el.querySelectorAll('svg path').length).toBeGreaterThanOrEqual(4);
    expect(el.querySelectorAll('svg rect').length).toBeGreaterThanOrEqual(10);
    expect(el.querySelectorAll('svg circle').length).toBeGreaterThanOrEqual(5);
  });

  it('actualiza la posición y orientación del jugador', () => {
    const fixture = setup();
    fixture.componentInstance.updatePlayer(1500, 980, 'right');
    const player = (fixture.nativeElement as HTMLElement).querySelector('.story-minimap__player')!;
    expect(player.getAttribute('transform')).toBe('translate(1500.0 980.0) rotate(90)');
  });

  it('se pliega y despliega con la tecla M', () => {
    const fixture = setup();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.story-minimap--collapsed')).toBeNull();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    fixture.detectChanges();
    expect(el.querySelector('.story-minimap--collapsed')).toBeTruthy();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'M' }));
    fixture.detectChanges();
    expect(el.querySelector('.story-minimap--collapsed')).toBeNull();
  });
});
