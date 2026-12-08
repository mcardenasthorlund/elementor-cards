import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CurseFxComponent } from './curse-fx.component';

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

describe('CurseFxComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CurseFxComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('muestra la calavera, Muerte y el daño', () => {
    vi.useFakeTimers();
    const target = document.createElement('div');
    target.setAttribute('data-card-id', 'P1-0');
    target.getBoundingClientRect = () => rect(100, 100);
    document.body.append(target);

    const fixture = TestBed.createComponent(CurseFxComponent);
    fixture.componentRef.setInput('fx', {
      id: 1,
      playerId: 'P1',
      instanceId: 'P1-0',
      amount: 1,
      sourceName: 'La Muerte',
    });
    fixture.detectChanges();

    vi.advanceTimersByTime(20);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.curse-fx__skull')).toBeTruthy();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Muerte');
    expect(text).toContain('-1');
  });

  it('no renderiza nada sin efecto', () => {
    const fixture = TestBed.createComponent(CurseFxComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.curse-fx')).toBeNull();
  });
});
