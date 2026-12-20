/** Modificadores aleatorios que pueden activarse al quedar dos supervivientes. */
export const ARENA_MODIFIER_IDS = [
  'fury',
  'ascension',
  'relentless',
  'burning-dice',
] as const;

export type ArenaModifierId = (typeof ARENA_MODIFIER_IDS)[number];
