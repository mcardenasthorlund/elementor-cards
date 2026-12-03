import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TurnTimerComponent } from './turn-timer.component';

describe('TurnTimerComponent', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [TurnTimerComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('cuenta hacia atrás y se marca como crítico', () => {
    const fixture = TestBed.createComponent(TurnTimerComponent);
    fixture.componentRef.setInput('deadline', Date.now() + 15_000);
    fixture.componentRef.setInput('durationMs', 15_000);
    fixture.componentRef.setInput('suddenDeath', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('15s');
    expect(
      fixture.nativeElement.querySelector('.turn-timer--critical'),
    ).toBeTruthy();

    vi.advanceTimersByTime(5_000);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('10s');
  });

  it('se congela cuando el reloj está pausado', () => {
    const fixture = TestBed.createComponent(TurnTimerComponent);
    fixture.componentRef.setInput('deadline', Date.now() + 30_000);
    fixture.componentRef.setInput('durationMs', 30_000);
    fixture.detectChanges();

    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('20s');

    fixture.componentRef.setInput('deadline', null);
    fixture.detectChanges();
    vi.advanceTimersByTime(5_000);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('20s');
    expect(fixture.nativeElement.textContent).toContain('Pausa');
  });
});
