import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SelectionArrowComponent } from './selection-arrow.component';

function rect(left: number, top: number): DOMRect {
  return {
    left,
    top,
    width: 100,
    height: 140,
    right: left + 100,
    bottom: top + 140,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

describe('SelectionArrowComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectionArrowComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('dibuja la flecha entre el atacante y el objetivo', () => {
    vi.useFakeTimers();
    const attacker = document.createElement('div');
    attacker.setAttribute('data-card-id', 'attacker');
    attacker.getBoundingClientRect = () => rect(100, 100);
    const target = document.createElement('div');
    target.setAttribute('data-card-id', 'target');
    target.getBoundingClientRect = () => rect(400, 100);
    document.body.append(attacker, target);

    const fixture = TestBed.createComponent(SelectionArrowComponent);
    fixture.componentRef.setInput('attackerId', 'attacker');
    fixture.componentRef.setInput('targetId', 'target');
    fixture.detectChanges();

    vi.advanceTimersByTime(20);
    fixture.detectChanges();

    const path = fixture.nativeElement.querySelector(
      '.selection-arrow__path',
    ) as SVGPathElement | null;
    expect(path).toBeTruthy();
    expect(path?.getAttribute('d')).toContain('M ');
    expect(fixture.nativeElement.querySelector('.selection-arrow__head')).toBeTruthy();
  });

  it('no dibuja nada si falta el objetivo', () => {
    const fixture = TestBed.createComponent(SelectionArrowComponent);
    fixture.componentRef.setInput('attackerId', 'attacker');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.selection-arrow')).toBeNull();
  });
});
