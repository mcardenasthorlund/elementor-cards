import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AmbientDuelComponent } from './ambient-duel.component';

const originalMatchMedia = window.matchMedia;

function mockMatchMedia(matches: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

describe('AmbientDuelComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AmbientDuelComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    } else {
      delete (window as { matchMedia?: unknown }).matchMedia;
    }
  });

  it('no se activa con prefers-reduced-motion', () => {
    vi.useFakeTimers();
    mockMatchMedia(true);
    const fixture = TestBed.createComponent(AmbientDuelComponent);
    fixture.detectChanges();

    vi.advanceTimersByTime(10000);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ambient-duel')).toBeNull();
    fixture.destroy();
  });

  it('muestra un duelo después del primer retraso', () => {
    vi.useFakeTimers();
    mockMatchMedia(false);
    const fixture = TestBed.createComponent(AmbientDuelComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ambient-duel')).toBeNull();

    vi.advanceTimersByTime(3000);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ambient-duel')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.ambient-card')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.card-shell')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.ambient-bolt__path')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.ambient-shard')).toHaveLength(5);

    fixture.destroy();
  });
});
