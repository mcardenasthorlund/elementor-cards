import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '@shared/index';
import { CardInspectComponent } from './card-inspect.component';

function sampleCard() {
  const card = createGame({ seed: 21 }).players.P1.field[0]!;
  card.definition.element = 'fuego';
  return card;
}

describe('CardInspectComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CardInspectComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.style.overflow = '';
  });

  it('abre, gira automáticamente y muestra la ficha completa', () => {
    vi.useFakeTimers();
    const card = sampleCard();
    const fixture = TestBed.createComponent(CardInspectComponent);
    fixture.componentRef.setInput('card', card);
    fixture.detectChanges();

    const scene = fixture.nativeElement.querySelector('.inspect-scene') as HTMLElement;
    expect(scene).toBeTruthy();
    expect(scene.classList.contains('is-flipped')).toBe(false);
    expect(document.body.style.overflow).toBe('hidden');

    const artBox = fixture.nativeElement.querySelector('.inspect-art') as HTMLElement | null;
    expect(artBox?.classList.contains('aspect-square')).toBe(true);
    const art = fixture.nativeElement.querySelector(
      '.inspect-art img',
    ) as HTMLImageElement | null;
    expect(art).toBeTruthy();
    expect(art?.getAttribute('src')).toBe('assets/cards/fuego.webp');
    expect(fixture.nativeElement.textContent).not.toContain('Toca la carta para girarla');

    vi.advanceTimersByTime(180);
    fixture.detectChanges();

    expect(scene.classList.contains('is-flipped')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Ficha completa');
    expect(fixture.nativeElement.textContent).toContain('Daño por d6');
    expect(fixture.nativeElement.textContent).toContain(card.definition.name);
  });

  it('emite close desde la X y desde el botón inferior', () => {
    const fixture = TestBed.createComponent(CardInspectComponent);
    fixture.componentRef.setInput('card', sampleCard());
    fixture.detectChanges();
    const close = vi.fn();
    fixture.componentInstance.close.subscribe(close);

    const closeX = fixture.nativeElement.querySelector(
      'button[aria-label="Cerrar información de la carta"]',
    ) as HTMLButtonElement;
    closeX.click();
    expect(close).toHaveBeenCalledTimes(1);

    const closeButtons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const closeBottom = closeButtons.find((button) => button.textContent?.trim() === 'Cerrar');
    expect(closeBottom).toBeTruthy();
    closeBottom?.click();
    expect(close).toHaveBeenCalledTimes(2);
  });

  it('restaura el scroll del body al cerrar', () => {
    const fixture = TestBed.createComponent(CardInspectComponent);
    fixture.componentRef.setInput('card', sampleCard());
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('hidden');
    fixture.componentRef.setInput('card', null);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('');
  });
});
