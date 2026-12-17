export interface MoveVector {
  x: number;
  y: number;
}

export interface JoystickResult {
  /** Vector de movimiento normalizado (magnitud 0..1 según el desplazamiento). */
  vector: MoveVector;
  /** Desplazamiento visual del knob en píxeles. */
  knobX: number;
  knobY: number;
}

export const JOYSTICK_DEADZONE = 0.18;

export function normalizeMoveVector(x: number, y: number): MoveVector {
  const length = Math.hypot(x, y);
  if (length <= 0.0001) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
}

export function clampMoveVector(x: number, y: number, maxLength = 1): MoveVector {
  const length = Math.hypot(x, y);
  if (length <= maxLength || length <= 0.0001) return { x, y };
  const scale = maxLength / length;
  return { x: x * scale, y: y * scale };
}

export function combineMoveVectors(
  keyboard: MoveVector,
  joystick: MoveVector,
): MoveVector {
  return clampMoveVector(keyboard.x + joystick.x, keyboard.y + joystick.y, 1);
}

export function computeJoystick(
  dx: number,
  dy: number,
  radius: number,
  deadzone = JOYSTICK_DEADZONE,
): JoystickResult {
  if (radius <= 0) return { vector: { x: 0, y: 0 }, knobX: 0, knobY: 0 };
  const distance = Math.hypot(dx, dy);
  if (distance <= 0.0001) return { vector: { x: 0, y: 0 }, knobX: 0, knobY: 0 };

  const clamped = Math.min(distance, radius);
  const nx = dx / distance;
  const ny = dy / distance;
  const knobX = nx * clamped;
  const knobY = ny * clamped;
  const ratio = clamped / radius;

  if (ratio <= deadzone) {
    return { vector: { x: 0, y: 0 }, knobX, knobY };
  }

  const strength = (ratio - deadzone) / (1 - deadzone);
  return {
    vector: { x: nx * strength, y: ny * strength },
    knobX,
    knobY,
  };
}

export function movementFacing(
  vector: MoveVector,
): 'up' | 'down' | 'left' | 'right' {
  if (Math.abs(vector.x) >= Math.abs(vector.y)) {
    return vector.x >= 0 ? 'right' : 'left';
  }
  return vector.y >= 0 ? 'down' : 'up';
}
