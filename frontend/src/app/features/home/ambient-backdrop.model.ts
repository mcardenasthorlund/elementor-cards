import type { Element } from '@shared/models/card.model';
import { themeFor } from '../../core/element-theme';

const PARTICLE_ELEMENTS: Element[] = [
  'rayo',
  'viento',
  'agua',
  'luz',
  'oscuridad',
  'tierra',
  'hielo',
  'fuego',
  'gravedad',
];

export interface AmbientParticle {
  id: number;
  /** Posicion horizontal en porcentaje del viewport. */
  left: number;
  /** Posicion vertical inicial en porcentaje del viewport. */
  top: number;
  /** Tamano en pixeles. */
  size: number;
  /** Retardo negativo en segundos para que la animacion ya este en marcha. */
  delay: number;
  /** Duracion del ciclo en segundos. */
  duration: number;
  /** Desplazamiento horizontal en pixeles. */
  drift: number;
  /** Altura que asciende en vh. */
  rise: number;
  color: string;
  opacity: number;
}

/**
 * Genera las particulas decorativas de la home.
 * La funcion aleatoria es inyectable para que los tests sean reproducibles.
 */
export function createAmbientParticles(
  count = 20,
  random: () => number = Math.random,
): AmbientParticle[] {
  return Array.from({ length: count }, (_, index) => {
    const element =
      PARTICLE_ELEMENTS[Math.floor(random() * PARTICLE_ELEMENTS.length)] ?? PARTICLE_ELEMENTS[0]!;

    return {
      id: index,
      left: 2 + random() * 96,
      top: 18 + random() * 82,
      size: 1 + random() * 2.5,
      delay: -(random() * 18),
      duration: 9 + random() * 11,
      drift: (random() * 2 - 1) * 40,
      rise: 18 + random() * 34,
      color: themeFor(element).color,
      opacity: 0.18 + random() * 0.32,
    };
  });
}
