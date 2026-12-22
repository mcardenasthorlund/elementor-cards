import { afterEach, describe, expect, it, vi } from 'vitest';
import { spawnShotFx } from './story-shot-fx';

describe('spawnShotFx', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('rota el contenedor exterior hacia el objetivo y anima solo los hijos', () => {
    vi.useFakeTimers();
    const layer = document.createElement('div');
    document.body.appendChild(layer);
    spawnShotFx(layer, { x: 120, y: 500 }, { x: 420, y: 200 }, 'fuego');

    const ray = layer.querySelector<HTMLElement>('.shot-ray')!;
    expect(ray).toBeTruthy();
    expect(ray.style.left).toBe('120px');
    expect(ray.style.top).toBe('500px');
    // Del punto (120,500) al (420,200): 300 px en horizontal y -300 en vertical.
    expect(ray.dataset['angle']).toBe('-45.00');
    expect(ray.style.transform).toBe('rotate(-45deg)');
    expect(Number.parseFloat(ray.style.width)).toBeCloseTo(424.26, 1);
    expect(ray.querySelectorAll('.shot-ray__beam, .shot-ray__core, .shot-ray__glow')).toHaveLength(3);

    const muzzle = layer.querySelector<HTMLElement>('.shot-muzzle')!;
    expect(muzzle.style.left).toBe('120px');
    expect(muzzle.querySelectorAll('i')).toHaveLength(10);

    const impact = layer.querySelector<HTMLElement>('.shot-impact')!;
    expect(impact.style.left).toBe('420px');
    expect(impact.querySelector('.shot-impact__ring')).toBeTruthy();
    expect(impact.querySelectorAll('i')).toHaveLength(12);

    vi.advanceTimersByTime(600);
    expect(layer.querySelector('.shot-ray')).toBeNull();
    expect(layer.querySelector('.shot-impact')).toBeNull();
    layer.remove();
  });
});
