/** Porcentajes del daño para cada cara del d6. */
export const DAMAGE_PERCENTAGES = [0.5, 0.6, 0.75, 0.9, 1, 1] as const;

/**
 * Daño para un ATQ y una tirada de d6.
 * El 6 aplica el 100 % del ATQ y suma 1 punto extra.
 */
export function damageForAtk(atk: number, roll: number): number {
  if (roll < 1 || roll > 6) return 0;
  if (atk <= 0) return 0;
  const percentage = DAMAGE_PERCENTAGES[roll - 1] ?? 0;
  const base = Math.max(1, Math.round(atk * percentage));
  return roll === 6 ? base + 1 : base;
}

/** CA fijo: mitad del ATQ redondeada hacia arriba. */
export function caForAtk(atk: number): number {
  return Math.max(0, Math.ceil(atk / 2));
}

/** Tabla completa [d6=1..6] derivada de un ATQ. */
export function damageTableForAtk(atk: number): readonly [number, number, number, number, number, number] {
  return [
    damageForAtk(atk, 1),
    damageForAtk(atk, 2),
    damageForAtk(atk, 3),
    damageForAtk(atk, 4),
    damageForAtk(atk, 5),
    damageForAtk(atk, 6),
  ];
}
