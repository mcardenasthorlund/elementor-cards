import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '@shared/index';
import type { CardInstance } from '@shared/models/card.model';
import { ElementalCardComponent } from './elemental-card.component';

function sampleCard(): CardInstance {
  return createGame({ seed: 41 }).players.P1.field[0]!;
}

describe('ElementalCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ElementalCardComponent],
    }).compileComponents();
  });

  it('muestra el sprite y los datos de vida, ataque y CA', () => {
    const card = sampleCard();
    card.definition.element = 'hielo';
    const fixture = TestBed.createComponent(ElementalCardComponent);
    fixture.componentRef.setInput('card', card);
    fixture.detectChanges();

    const art = fixture.nativeElement.querySelector(
      '.card-art img',
    ) as HTMLImageElement | null;
    expect(art).toBeTruthy();
    expect(art?.getAttribute('src')).toBe('assets/cards/hielo.png');

    const artBox = fixture.nativeElement.querySelector('.card-art') as HTMLElement | null;
    expect(artBox?.classList.contains('aspect-square')).toBe(true);

    const circles = fixture.nativeElement.querySelectorAll('.stat-circle');
    expect(circles).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('.stat-circle--atk')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.stat-circle--ca')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.stat-circle--val')).toBeTruthy();
    for (const circle of Array.from(circles) as HTMLElement[]) {
      expect(circle.querySelector('.stat-circle__icon')).toBeTruthy();
    }

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('VID');
    expect(text).not.toContain('ATQ');
    expect(text).not.toContain('VAL');
  });

  it('usa los sprites propios de cada elemento', () => {
    const cases = [
      { element: 'agua', path: 'assets/cards/agua.png' },
      { element: 'gravedad', path: 'assets/cards/gravedad.png' },
      { element: 'rayo', path: 'assets/cards/rayo.png' },
      { element: 'luz', path: 'assets/cards/luz.png' },
      { element: 'oscuridad', path: 'assets/cards/oscuridad.png' },
      { element: 'viento', path: 'assets/cards/aire.png' },
      { element: 'tierra', path: 'assets/cards/tierra.png' },
      { element: 'hielo', path: 'assets/cards/hielo.png' },
    ] as const;

    for (const { element, path } of cases) {
      const card = sampleCard();
      card.definition.element = element;
      const fixture = TestBed.createComponent(ElementalCardComponent);
      fixture.componentRef.setInput('card', card);
      fixture.detectChanges();

      const art = fixture.nativeElement.querySelector(
        '.card-art img',
      ) as HTMLImageElement | null;
      expect(art?.getAttribute('src')).toBe(path);
    }
  });

  it('usa el sprite correspondiente a las cartas fusionadas', () => {
    const cases = [
      { element: 'fuego', name: 'Magma', path: 'assets/cards/fuego-nivel2.png' },
      { element: 'gravedad', name: 'Galaxia', path: 'assets/cards/gravedad-nivel2.png' },
      { element: 'hielo', name: 'Permafrost', path: 'assets/cards/hielo-nivel2.png' },
      { element: 'viento', name: 'Tornado', path: 'assets/cards/aire-nivel2.png' },
      { element: 'rayo', name: 'Tormenta', path: 'assets/cards/rayo-nivel2.png' },
      { element: 'agua', name: 'Tsunami', path: 'assets/cards/agua-nivel2.png' },
      { element: 'oscuridad', name: 'La Muerte', path: 'assets/cards/oscuridad-nivel2.png' },
      { element: 'luz', name: 'Arcángel', path: 'assets/cards/luz-nivel2.png' },
      { element: 'tierra', name: 'Bosque', path: 'assets/cards/tierra-nivel2.png' },
    ] as const;

    for (const { element, name, path } of cases) {
      const card = sampleCard();
      card.definition.element = element;
      card.definition.tier = 2;
      card.definition.name = name;
      const fixture = TestBed.createComponent(ElementalCardComponent);
      fixture.componentRef.setInput('card', card);
      fixture.detectChanges();

      const art = fixture.nativeElement.querySelector(
        '.card-art img',
      ) as HTMLImageElement | null;
      expect(art?.getAttribute('src')).toBe(path);
      expect(fixture.nativeElement.textContent).toContain('Nv.2');
    }
  });

  it('solo muestra iconos de habilidad cuando existen', () => {
    const card = sampleCard();
    card.definition.passive = {
      name: 'Pasiva X',
      text: 'Texto pasivo',
      timing: 'passive',
      cooldown: 0,
      effects: [],
    };
    card.definition.active = {
      name: 'Activa Y',
      text: 'Texto activo',
      timing: 'active',
      cooldown: 3,
      effects: [],
    };
    card.cooldownRemaining = 2;

    const fixture = TestBed.createComponent(ElementalCardComponent);
    fixture.componentRef.setInput('card', card);
    fixture.detectChanges();

    const passive = fixture.nativeElement.querySelector(
      '.ability-icon--passive',
    ) as HTMLElement | null;
    const active = fixture.nativeElement.querySelector(
      '.ability-icon--active',
    ) as HTMLElement | null;
    expect(passive).toBeTruthy();
    expect(active).toBeTruthy();
    expect(passive?.getAttribute('title')).toContain('Pasiva X');
    expect(active?.getAttribute('title')).toContain('Activa Y');
    expect(active?.getAttribute('title')).toContain('CD 2');
    expect(fixture.nativeElement.querySelector('.ability-icon__dot')).toBeTruthy();
    // El nombre de la habilidad ya no se pinta como texto en la carta.
    expect(fixture.nativeElement.textContent).not.toContain('Pasiva X');
    expect(fixture.nativeElement.textContent).not.toContain('Activa Y');

    card.definition.passive = null;
    card.definition.active = null;
    fixture.componentRef.setInput('card', { ...card });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ability-icon--passive')).toBeNull();
    expect(fixture.nativeElement.querySelector('.ability-icon--active')).toBeNull();
  });

  it('abre el detalle solo desde el botón del pie', () => {
    const card = sampleCard();
    const fixture = TestBed.createComponent(ElementalCardComponent);
    fixture.componentRef.setInput('card', card);
    fixture.detectChanges();

    const inspected = vi.fn();
    const clicked = vi.fn();
    fixture.componentInstance.inspect.subscribe(inspected);
    fixture.componentInstance.cardClick.subscribe(clicked);

    const detail = fixture.nativeElement.querySelector('.detail-btn') as HTMLButtonElement;
    expect(detail).toBeTruthy();
    detail.click();

    expect(inspected).toHaveBeenCalledTimes(1);
    expect(inspected.mock.calls[0]?.[0]).toBe(card);
    expect(clicked).not.toHaveBeenCalled();
  });
});
