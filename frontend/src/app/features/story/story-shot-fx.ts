import type { Element } from '@shared/models/card.model';
import { themeFor } from '../../core/element-theme';

export interface ShotPoint {
  x: number;
  y: number;
}

/**
 * Crea el efecto completo de un disparo desde el origen (carta) hasta el
 * objetivo. La rotación vive en el contenedor exterior; las animaciones solo
 * actúan sobre los hijos para no sobrescribir el ángulo.
 */
export function spawnShotFx(
  layer: HTMLElement,
  origin: ShotPoint,
  target: ShotPoint,
  element: Element,
): void {
  const theme = themeFor(element);
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

  const ray = document.createElement('span');
  ray.className = `shot-ray shot-ray--${element}`;
  ray.style.left = `${origin.x}px`;
  ray.style.top = `${origin.y}px`;
  ray.style.width = `${length}px`;
  ray.style.transform = `rotate(${angle}deg)`;
  ray.style.setProperty('--shot-color', theme.color);
  ray.style.setProperty('--shot-soft', theme.soft);
  ray.dataset['angle'] = angle.toFixed(2);
  for (const className of ['shot-ray__beam', 'shot-ray__core', 'shot-ray__glow']) {
    const part = document.createElement('span');
    part.className = className;
    ray.appendChild(part);
  }
  layer.appendChild(ray);

  const muzzle = document.createElement('span');
  muzzle.className = 'shot-muzzle';
  muzzle.style.left = `${origin.x}px`;
  muzzle.style.top = `${origin.y}px`;
  muzzle.style.setProperty('--shot-color', theme.color);
  const flash = document.createElement('span');
  flash.className = 'shot-muzzle__flash';
  muzzle.appendChild(flash);
  for (let index = 0; index < 10; index += 1) {
    const spark = document.createElement('i');
    spark.style.setProperty('--spark-index', String(index));
    spark.style.setProperty('--spark-distance', `${26 + (index % 3) * 14}px`);
    muzzle.appendChild(spark);
  }
  layer.appendChild(muzzle);

  const impact = document.createElement('span');
  impact.className = 'shot-impact';
  impact.style.left = `${target.x}px`;
  impact.style.top = `${target.y}px`;
  impact.style.setProperty('--shot-color', theme.color);
  const ring = document.createElement('span');
  ring.className = 'shot-impact__ring';
  const burst = document.createElement('span');
  burst.className = 'shot-impact__flash';
  impact.append(ring, burst);
  for (let index = 0; index < 12; index += 1) {
    const spark = document.createElement('i');
    spark.style.setProperty('--spark-index', String(index));
    spark.style.setProperty('--spark-distance', `${30 + (index % 4) * 16}px`);
    impact.appendChild(spark);
  }
  layer.appendChild(impact);

  window.setTimeout(() => ray.remove(), 300);
  window.setTimeout(() => muzzle.remove(), 480);
  window.setTimeout(() => impact.remove(), 520);
}
