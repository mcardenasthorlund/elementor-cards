# Elemental Cards — Juego de mesa

Diseño del juego físico: **2–4 jugadores · 10+ años · 15–45 min**.
Duelos entre personas o equipos con un **mazo común** del que todos roban.

## Índice

| Archivo | Contenido |
| --- | --- |
| [reglamento.md](reglamento.md) | Reglamento completo: preparación, turno, combate, fusión, arena y modos 1v1 / todos contra todos / 2v2. |
| [componentes.md](componentes.md) | Lista completa de la caja, cantidades, dados y fichas. |
| [cartas/catalogo-base.md](cartas/catalogo-base.md) | Las **27 criaturas** del mazo común (9 elementos × 3 niveles). |
| [cartas/fusiones.md](cartas/fusiones.md) | Las **9 cartas de Fusión** Nv.2, una por elemento. |
| [cartas/prisma-arcoiris.md](cartas/prisma-arcoiris.md) | **Prisma Arcoíris**, carta especial de un solo elemento. |
| [cartas/habilidades.md](cartas/habilidades.md) | Catálogo de habilidades (pasivas, activas, defensa y exclusivas). |
| [tablas/tabla-dano.md](tablas/tabla-dano.md) | Tabla d6 → daño para ATQ 2–12 y valor de CA. |
| [tablas/glosario.md](tablas/glosario.md) | Glosario de términos para la ayuda de jugador. |
| [plantillas/carta-anverso.svg](plantillas/carta-anverso.svg) | Plantilla de anverso 63 × 88 mm, sin VAL. |

## Decisiones de diseño cerradas

- **Carta a una cara, dorso con logo.** El dorso es idéntico para todas las cartas del mazo común (barajar, robar a ciegas y mano oculta). Nada variable en el dorso.
- **Tamaño 63 × 88 mm** (póker), 300–350 g/m², núcleo negro, esquinas redondeadas de 3 mm.
- **Sin VAL (Valoración).** No hay iniciativa por valoración ni desempates: el turno es alterno en sentido horario.
- **Un ataque por turno.** Sin agotamiento de 3 turnos ni marcadores por carta.
- **Mano de hasta 4 cartas** + campo de 3 casillas. La mano es la reserva privada que sustituye al mazo privado del juego digital.
- **Fusiones y Cartas de Arena en la caja base.**
- **9 elementos:** Rayo, Viento, Agua, Luz, Oscuridad, Tierra, Hielo, Fuego y **Gravedad**.
- **Español, 10+ años.**

## Diferencia con el reglamento oficial antiguo

El `reglamento_oficial_elemental_cards.md` de la raíz describe la primera versión (mazos privados de 20 cartas, 30 de vida, rondas con VAL y tabla de daño 0/20/40/60/80/100 %). Este diseño físico sigue al **motor actual** en la tabla de daño y en el catálogo de habilidades:

| Dado | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| % del ATQ | 50 % | 60 % | 75 % | 90 % | 100 % | 100 % **+1** |

`CA = mitad del ATQ redondeada hacia arriba`. El detalle está en [tablas/tabla-dano.md](tablas/tabla-dano.md).
