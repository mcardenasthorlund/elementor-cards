/** Fondo compartido entre el mundo abierto y la animación de entrada. */
export function storyWorldBackground(color: string): string {
  return [
    `radial-gradient(circle at 28% 22%, ${color}33, transparent 42%)`,
    `radial-gradient(circle at 76% 74%, ${color}22, transparent 48%)`,
    'linear-gradient(160deg, #0b1220, #050912 58%, #070b14)',
  ].join(', ');
}
