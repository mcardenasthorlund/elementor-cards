import { Component } from '@angular/core';
import { createAmbientParticles, type AmbientParticle } from './ambient-backdrop.model';

@Component({
  selector: 'app-ambient-backdrop',
  standalone: true,
  template: `
    <div class="ambient-backdrop" aria-hidden="true">
      <div class="ambient-backdrop__aurora ambient-backdrop__aurora--cyan"></div>
      <div class="ambient-backdrop__aurora ambient-backdrop__aurora--violet"></div>
      <div class="ambient-backdrop__aurora ambient-backdrop__aurora--amber"></div>
      <div class="ambient-backdrop__sweep"></div>

      <div class="ambient-backdrop__particles">
        @for (particle of particles; track particle.id) {
          <span class="ambient-backdrop__particle" [style]="styleFor(particle)"></span>
        }
      </div>
    </div>
  `,
})
export class AmbientBackdropComponent {
  protected readonly particles = createAmbientParticles();

  protected styleFor(particle: AmbientParticle): Record<string, string> {
    return {
      left: `${particle.left}%`,
      top: `${particle.top}%`,
      width: `${particle.size}px`,
      height: `${particle.size}px`,
      'background-color': particle.color,
      '--particle-opacity': String(particle.opacity),
      '--particle-drift': `${particle.drift}px`,
      '--particle-rise': `${particle.rise}vh`,
      'animation-delay': `${particle.delay}s`,
      'animation-duration': `${particle.duration}s`,
      'box-shadow': `0 0 ${particle.size * 3}px ${particle.color}`,
    };
  }
}
