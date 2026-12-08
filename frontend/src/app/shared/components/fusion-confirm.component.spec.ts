import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '@shared/index';
import { FusionConfirmComponent } from './fusion-confirm.component';

function pair(element: 'luz' | 'fuego' | 'tierra') {
  const game = createGame({ seed: 91 });
  const first = game.players.P1.field[0]!;
  const second = game.players.P1.field[1]!;
  const names = { luz: 'Luz', fuego: 'Fuego', tierra: 'Tierra' } as const;
  for (const card of [first, second]) {
    card.definition.element = element;
    card.definition.name = names[element];
    card.definition.tier = 1;
  }
  return { first, second };
}

describe('FusionConfirmComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FusionConfirmComponent],
    }).compileComponents();
  });

  it('muestra Arcángel al fusionar dos cartas de luz', () => {
    const { first, second } = pair('luz');
    const fixture = TestBed.createComponent(FusionConfirmComponent);
    fixture.componentRef.setInput('first', first);
    fixture.componentRef.setInput('second', second);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Arcángel');
    expect(text).not.toContain('Magma');
    const images = Array.from(
      fixture.nativeElement.querySelectorAll('img'),
    ) as HTMLImageElement[];
    expect(images.some((img) => img.getAttribute('src') === 'assets/cards/luz-nivel2.png')).toBe(
      true,
    );
  });

  it('muestra Bosque al fusionar dos cartas de tierra', () => {
    const { first, second } = pair('tierra');
    const fixture = TestBed.createComponent(FusionConfirmComponent);
    fixture.componentRef.setInput('first', first);
    fixture.componentRef.setInput('second', second);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Bosque');
    expect(text).not.toContain('Magma');
    const images = Array.from(
      fixture.nativeElement.querySelectorAll('img'),
    ) as HTMLImageElement[];
    expect(images.some((img) => img.getAttribute('src') === 'assets/cards/tierra-nivel2.png')).toBe(
      true,
    );
  });

  it('mantiene Magma al fusionar dos cartas de fuego', () => {
    const { first, second } = pair('fuego');
    const fixture = TestBed.createComponent(FusionConfirmComponent);
    fixture.componentRef.setInput('first', first);
    fixture.componentRef.setInput('second', second);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Magma');
  });
});
