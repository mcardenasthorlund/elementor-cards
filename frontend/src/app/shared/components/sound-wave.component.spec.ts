import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SoundWaveComponent } from './sound-wave.component';

describe('SoundWaveComponent', () => {
  it('solo renderiza las barras cuando el modo crítico está activo', () => {
    const fixture = TestBed.createComponent(SoundWaveComponent);
    fixture.componentRef.setInput('active', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.sound-wave')).toBeNull();

    fixture.componentRef.setInput('active', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.sound-wave')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.sound-wave__bar')).toHaveLength(96);
  });
});
