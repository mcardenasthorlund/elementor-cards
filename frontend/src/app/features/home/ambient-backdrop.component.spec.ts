import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AmbientBackdropComponent } from './ambient-backdrop.component';

describe('AmbientBackdropComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AmbientBackdropComponent],
    }).compileComponents();
  });

  it('renderiza la capa decorativa oculta a accesibilidad', () => {
    const fixture = TestBed.createComponent(AmbientBackdropComponent);
    fixture.detectChanges();

    const backdrop = fixture.nativeElement.querySelector('.ambient-backdrop') as HTMLElement;
    expect(backdrop).toBeTruthy();
    expect(backdrop.getAttribute('aria-hidden')).toBe('true');
    expect(backdrop.querySelectorAll('.ambient-backdrop__aurora')).toHaveLength(3);
    expect(backdrop.querySelector('.ambient-backdrop__sweep')).toBeTruthy();
    expect(backdrop.querySelectorAll('.ambient-backdrop__particle').length).toBeGreaterThan(0);
  });
});
