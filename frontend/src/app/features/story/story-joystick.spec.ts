import { describe, expect, it } from 'vitest';
import {
  clampMoveVector,
  combineMoveVectors,
  computeJoystick,
  movementFacing,
  normalizeMoveVector,
} from './story-joystick';

describe('story joystick vectors', () => {
  it('normaliza diagonales para no ir más rápido que en cardinal', () => {
    const diagonal = normalizeMoveVector(1, 1);
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1, 5);
    expect(diagonal.x).toBeCloseTo(Math.SQRT1_2, 5);
    expect(diagonal.y).toBeCloseTo(Math.SQRT1_2, 5);
  });

  it('limita la combinación de teclado y joystick a magnitud 1', () => {
    const combined = combineMoveVectors({ x: 1, y: 0 }, { x: 0.8, y: 0.8 });
    expect(Math.hypot(combined.x, combined.y)).toBeLessThanOrEqual(1.00001);
    expect(Math.hypot(combined.x, combined.y)).toBeCloseTo(1, 5);
  });

  it('aplica zona muerta y movimiento analógico proporcional', () => {
    const dead = computeJoystick(5, 0, 100, 0.2);
    expect(dead.vector).toEqual({ x: 0, y: 0 });

    const half = computeJoystick(60, 0, 100, 0.2);
    expect(half.vector.x).toBeCloseTo(0.5, 5);
    expect(half.vector.y).toBe(0);

    const clamped = computeJoystick(200, 0, 100, 0.2);
    expect(clamped.knobX).toBe(100);
    expect(clamped.vector.x).toBeCloseTo(1, 5);
  });

  it('calcula dirección libre en cualquier ángulo', () => {
    const upperRight = computeJoystick(70, -70, 100, 0.1);
    expect(upperRight.vector.x).toBeGreaterThan(0);
    expect(upperRight.vector.y).toBeLessThan(0);
    expect(Math.abs(upperRight.vector.x)).toBeCloseTo(Math.abs(upperRight.vector.y), 5);
  });

  it('elige la orientación del sprite según el eje dominante', () => {
    expect(movementFacing({ x: 0.8, y: 0.3 })).toBe('right');
    expect(movementFacing({ x: 0.2, y: -0.9 })).toBe('up');
    expect(movementFacing({ x: 0, y: 0 })).toBe('right');
  });

  it('clampMoveVector conserva vectores cortos y recorta los largos', () => {
    expect(clampMoveVector(0.3, 0.4)).toEqual({ x: 0.3, y: 0.4 });
    const long = clampMoveVector(3, 4);
    expect(Math.hypot(long.x, long.y)).toBeCloseTo(1, 5);
  });
});
