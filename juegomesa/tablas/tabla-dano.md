# Tabla de daño (d6) y contraataque

Tabla oficial del juego de mesa. Coincide con el motor actual (`shared/src/engine/damage.ts`) y sustituye a la tabla del reglamento antiguo (0/20/40/60/80/100 %).

## Fórmula

- **Ataque:** `daño = max(1, redondear(ATQ × porcentaje))`, donde el porcentaje depende del dado:

| Dado | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| Porcentaje | 50 % | 60 % | 75 % | 90 % | 100 % | 100 % **+1** |

- **Dado 6:** se calcula el 100 % del ATQ (redondeado, aunque es exacto) y **se suma 1** de daño.
- **Redondeo:** normal, las mitades suben (4,5 → 5; 2,5 → 3).
- **Contraataque (CA):** `CA = techo(ATQ / 2)` (mitad del ATQ redondeada hacia arriba). El CA no depende del dado: si el contraataque acierta (4, 5 o 6), inflige el CA completo más sus modificadores.

## Tabla para la Ayuda de Invocador (ATQ 2 a 12)

| ATQ | Dado 1 (50 %) | Dado 2 (60 %) | Dado 3 (75 %) | Dado 4 (90 %) | Dado 5 (100 %) | Dado 6 (100 % +1) | **CA** |
| :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 2 | 1 | 1 | 2 | 2 | 2 | 3 | **1** |
| 3 | 2 | 2 | 2 | 3 | 3 | 4 | **2** |
| 4 | 2 | 2 | 3 | 4 | 4 | 5 | **2** |
| 5 | 3 | 3 | 4 | 5 | 5 | 6 | **3** |
| 6 | 3 | 4 | 5 | 5 | 6 | 7 | **3** |
| 7 | 4 | 4 | 5 | 6 | 7 | 8 | **4** |
| 8 | 4 | 5 | 6 | 7 | 8 | 9 | **4** |
| 9 | 5 | 5 | 7 | 8 | 9 | 10 | **5** |
| 10 | 5 | 6 | 8 | 9 | 10 | 11 | **5** |
| 11 | 6 | 7 | 8 | 10 | 11 | 12 | **6** |
| 12 | 6 | 7 | 9 | 11 | 12 | 13 | **6** |

**Filas que necesitarás en la caja base:**

- ATQ 2–7: todas las criaturas del mazo común.
- ATQ 10: Prisma Arcoíris.
- ATQ 8–9: Ímpetu (+2) sobre cartas de ATQ 6–7 y Prisma Arcoíris entumecido (−2).
- ATQ 11–12: Ímpetu (+2) sobre cartas de ATQ 9–10; Prisma Arcoíris con Ímpetu (12).
- ATQ 0–1: un ataque con ATQ 0 no hace daño; con ATQ 1 usa la fórmula (dado 1–2 → 1; 3–5 → 1; 6 → 2).

**ATQ mayores de 12** (solo por combinación de modificadores en ampliaciones): aplica la fórmula con la calculadora o amplía la tabla con la misma regla.

## Contraataque: tabla rápida

| ATQ | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **CA** | 1 | 2 | 2 | 3 | 3 | 4 | 4 | 5 | 5 | 6 | 6 |

**Tirada de contraataque:** si la carta objetivo sobrevive al ataque, tira 1d6: **4, 5 o 6** → inflige su CA; **1, 2 o 3** → no hace nada.

## Ejemplos

- **ATQ 5, dado 4:** 90 % de 5 = 4,5 → redondeo 5 de daño.
- **ATQ 7, dado 6:** 100 % de 7 = 7, +1 → 8 de daño. Su CA es 4.
- **ATQ 3, dado 1:** 50 % de 3 = 1,5 → 2 de daño.
- **ATQ 4 con Ímpetu (+2 → ATQ 6), dado 3:** fila ATQ 6, dado 3 → 5 de daño.
- **ATQ 5 con Entumecer (−2 → ATQ 3), dado 6:** fila ATQ 3, dado 6 → 4 de daño.

## Modificadores de daño (no de ATQ)

Los bonos "+X de daño" (Descarga rápida, Ventaja elemental, Furia herida, Ascua viva, Cimientos sólidos) **se suman después** de consultar la tabla. Los bloqueos ("bloquea 2", "reduce 1") **se restan después** de sumar los bonos. El resultado nunca baja de 0.
