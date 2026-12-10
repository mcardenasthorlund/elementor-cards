/**
 * Duraciones de las cinemáticas de resultado de partida.
 * Cliente y servidor deben compartirlas para pausar el reloj durante la derrota.
 */
export const PLAYER_DEFEAT_MS = 3_200;
export const PLAYER_VICTORY_MS = 5_400;
/** Bloqueo del servidor: incluye margen para el dado/animaciones previas. */
export const PLAYER_DEFEAT_LOCK_MS = 4_400;
