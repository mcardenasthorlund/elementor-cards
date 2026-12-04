import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DiceRollerComponent } from './dice-roller.component';

function mockReducedMotion(reduced: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) =>
      ({
        matches: reduced && query.includes('prefers-reduced-motion'),
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  });
}

describe('DiceRollerComponent', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(async () => {
    vi.useFakeTimers();
    mockReducedMotion(false);
    await TestBed.configureTestingModule({
      imports: [DiceRollerComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
  });

  it('monta un cubo de seis caras y oculta el valor mientras gira', () => {
    const fixture = TestBed.createComponent(DiceRollerComponent);
    fixture.componentRef.setInput('value', 6);
    fixture.componentRef.setInput('seq', 1);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.die-face')).toHaveLength(6);

    vi.advanceTimersByTime(10);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.die-cube--rolling')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('···');
    expect(fixture.nativeElement.textContent).not.toContain('6');
  });

  it('aterriza mostrando la cara correcta', () => {
    const fixture = TestBed.createComponent(DiceRollerComponent);
    fixture.componentRef.setInput('value', 6);
    fixture.componentRef.setInput('seq', 1);
    fixture.detectChanges();

    vi.advanceTimersByTime(10);
    vi.advanceTimersByTime(1180);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.die-cube--rolling')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('6');
    expect(fixture.nativeElement.querySelector('.dice-value--landed')).toBeTruthy();

    const cube = fixture.nativeElement.querySelector('.die-cube') as HTMLElement;
    expect(cube.style.transform).toContain('rotateY(180deg)');
  });

  it('con movimiento reducido no usa la animación larga', () => {
    mockReducedMotion(true);
    const fixture = TestBed.createComponent(DiceRollerComponent);
    fixture.componentRef.setInput('value', 3);
    fixture.componentRef.setInput('seq', 1);
    fixture.detectChanges();

    vi.advanceTimersByTime(10);
    vi.advanceTimersByTime(200);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.die-cube--rolling')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('3');
  });
});
