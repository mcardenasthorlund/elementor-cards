# Catálogo de habilidades

Textos normalizados para imprenta y aclaraciones de mesa. Todas las habilidades de las cartas del mazo común salen de esta lista; las habilidades propias y las de Fusión están al final.

## Reglas generales de habilidades

- **Pasiva:** siempre activa mientras la carta esté en campo. No se activa, no gasta turno y no tiene CD.
- **Activa · CD 3:** se usa una vez en tu turno (máximo **una habilidad Activa por turno**, aunque tengas varias cartas con habilidad Activa). Al usarla pon una ficha en 3; al inicio de cada uno de tus turnos baja en 1; con 0 se retira y vuelve a estar disponible.
- **Defensa · CD 3:** solo cuando la carta es atacada (o cuando el texto lo permita), después de ver la tirada del atacante. **Máximo una Defensa por ataque.** No gasta tu turno.
- **"Hasta el final del turno":** el efecto dura todo el turno en curso (del jugador que lo activó) y termina al pasarlo.
- **"Mínimo 0":** un ATQ o un daño nunca baja de 0.
- **"Sin superar su VID máxima":** una carta no puede curarse por encima de su VID impresa (o de la VID con la que entró en juego, para fusiones y efectos de Colapso).
- **Daño directo / daño de habilidad** (Descarga, Sismo, Retumbo, Ocaso total, Aura de muerte): **no es un ataque**. No lleva tirada, no activa contraataque y su sobrante **no** pasa a la vida del Invocador. Sí reduce la VID de la carta y puede derrotarla.
- **ATQ modificado:** si una habilidad suma o resta ATQ, consulta la tabla con el ATQ resultante. Por encima de 12, aplica la fórmula de [tabla-dano.md](../tablas/tabla-dano.md).

---

## Habilidades pasivas

| Habilidad | Texto para imprenta | Aclaración | Cartas |
| --- | --- | --- | --- |
| **Descarga rápida** | Si saca 5 o 6 en el dado de ataque, inflige +1 de daño. | Se suma al daño ya calculado con la tabla (incluido el +1 del propio 6). | RAY-01, HIE-02 |
| **Ventaja elemental** | +2 de daño contra cartas de **[elemento]**. | Se suma al daño del ataque contra ese elemento (no al contraataque). | VIE-02 (Tierra), LUZ-02 (Oscuridad), OSC-02 (Luz), HIE-03 (Fuego), GRA-02 (Viento) |
| **Afinidad elemental** | Contra cartas de **[elemento]**, su dado de ataque nunca baja de 3. | Un 1 o un 2 cuentan como 3 a todos los efectos (tabla incluida). | RAY-02 (Tierra), LUZ-01 (Oscuridad) |
| **Ola envolvente** | Si contraataca con éxito, resta 1 al próximo dado de ataque del atacante (mínimo 1). | El próximo ataque que haga esa misma carta atacante en cualquier turno. | VIE-03 |
| **Contragolpe** | Su contraataque inflige +1 de daño. | Disponible para ampliaciones; sin carta en la caja base. | — |
| **Cimientos sólidos** | +1 de daño en su contraataque si sobrevive al ataque. | Acumulable con Ascua viva si alguna ampliación las junta. | TIE-02, GRA-03 |
| **Ascua viva** | Su contraataque inflige +2 de daño. | El contraataque con éxito de esa carta inflige su CA + 2 (en Brasa Ardiente: 2 + 2 = 4). | FUE-01 |
| **Piel pétrea** | Reduce 1 el daño de cada ataque recibido (mínimo 0). | Se aplica a cada golpe por separado; también reduce el daño excedente. | AGU-03, TIE-03, GRA-01 (como *Campo denso*) |
| **Regeneración** | Recupera 1 de VID al inicio de tu turno (sin superar su VID máxima). | Solo cartas vivas en campo; una carta derrotada ya está en el descarte. | AGU-01 |
| **Furia herida** | +2 de daño mientras esté por debajo de la mitad de su VID. | "Por debajo de la mitad" = VID actual menor que la mitad de su VID inicial (p. ej. 4 o menos en una carta de 9; 3 o menos en una de 6). | LUZ-03, FUE-02 |
| **Sed de batalla** | Recupera 1 de VID cuando inflige daño con un ataque (sin superar su VID máxima). | Solo si el daño del ataque llega a aplicarse (tras bloqueos). No cura con daño de habilidad. | AGU-02, FUE-03 |

---

## Habilidades activas y de defensa (CD 3 salvo indicación)

| Habilidad | Tipo | Texto para imprenta | Aclaración | Cartas |
| --- | --- | --- | --- | --- |
| **Remanso curativo** | Activa · CD 3 | Cura 2 de VID a una carta aliada en campo (puede ser ella misma). | "Aliada" = cualquier carta de tu campo (en 2v2 también las de tu compañero). | AGU-01 |
| **Bendición** | Activa · CD 3 | Cura 2 de VID a esta carta (sin superar su VID máxima). | — | LUZ-02 |
| **Ímpetu** | Activa · CD 3 | +2 de ATQ a esta carta hasta el final del turno. | Afecta a todos sus ataques y contraataques de este turno. | RAY-03, LUZ-03, FUE-03, GRA-01 |
| **Entumecer** | Activa · CD 3 | −2 de ATQ a una carta rival hasta el final del turno (mínimo 0). | Reduce su ataque y su contraataque; con ATQ 0 no hace daño con ataques normales. | OSC-03, HIE-01, GRA-02 |
| **Descarga** | Activa · CD 3 | Inflige 2 de daño a una carta rival en campo. | Daño de habilidad (ver reglas generales). | OSC-02, GRA-03; TIE-03 como *Sismo* |
| **Bloqueo firme** | Defensa · CD 3 | Bloquea 2 de daño cuando esta carta es atacada. | Se aplica tras la tirada y antes del excedente. | RAY-02 (*Cortocircuito*), TIE-01 (*Coraza de piedra*), HIE-03 (*Bloque de hielo*) |
| **Presión abisal** | Defensa · CD 3 | Bloquea 3 de daño cuando esta carta es atacada. | — | AGU-03 |
| **Corriente esquiva** | Defensa · CD 3 | Bloquea por completo el ataque que recibe. | Bloquea todo el daño (incluidos bonificadores). La carta sigue viva y contraataca con normalidad. | VIE-01 |
| **Torbellino** | Defensa · CD 3 | Si el atacante saca 5 o 6, le obliga a repetir el dado. | Se usa después de ver la tirada; vale el resultado nuevo aunque vuelva a ser 5 o 6. Una repetición por ataque. | VIE-03 |

---

## Habilidades propias del mazo común (★)

| Habilidad | Carta | Tipo | Texto para imprenta | Aclaración |
| --- | --- | --- | --- | --- |
| **Retumbo** | RAY-03 Furia del Trueno | Pasiva | Si su ataque derrota a una carta rival, su dueño recibe además 2 de daño directo a su vida. | Daño directo: no es ataque ni pasa por bloqueos. Aplica también si la derrota por el excedente de un ataque. |
| **Manto sombrío** | OSC-01 Sombra Susurrante | Pasiva | Los rivales no pueden elegirla como objetivo de su primer ataque de cada turno. | Sí puede ser objetivo del segundo ataque o posterior. Si el rival solo tiene un ataque y es su primer ataque del turno, no puede atacarla. Las habilidades que no son ataques (Descarga, Sismo) sí pueden dañarla. |
| **Ocaso total** | OSC-03 Eclipse Profundo | Pasiva | Cuando saca un 6 en el dado de ataque, inflige 2 de daño directo a la vida del Invocador rival (además del daño normal). | Daño directo: no lo evita el bloqueo de la carta objetivo. Sí se evita si el ataque no llega a declararse. |

---

## Habilidades de Fusión

Detalle completo, texto de imprenta y aclaraciones en [fusiones.md](fusiones.md).

| Habilidad | Carta | Tipo | Resumen |
| --- | --- | --- | --- |
| **Ataque dividido** | Permafrost, Tornado, Tormenta, Tsunami, Arcángel, Isla, Galaxia, La Muerte | Pasiva | Reparte el daño del ataque entre dos objetivos (mínimo 1 a cada uno). |
| **Fusión ígnea** | Magma | Pasiva | Ataque dividido fijo: 100 % al primer objetivo y 50 % al segundo. |
| **Fusión gravitatoria** | Galaxia | Pasiva | Recibe la mitad del daño de ataques; los contraataques sufridos +50 %; su contraataque acierta con 3–6; ataque dividido. |
| **Aura de muerte** | La Muerte | Pasiva | Cada carta rival que ataca recibe 1 de daño tras resolverse el ataque; ataque dividido. |
| **Colapso** | Isla | Pasiva | Ataque dividido y, una vez por partida, golpea a todas las cartas rivales al 100 % y se sacrifica. |
| **Congelación ártica** | Permafrost | Activa · CD 3 | Congela una carta rival (no ataca ni activa habilidades en su próximo turno). |
| **Encadenación eléctrica** | Tormenta | Activa · CD 3 | El próximo ataque golpea en cadena al 100 / 75 / 50 % a tres cartas. |
| **Regeneración acuática** | Tsunami | Activa · CD 3 | Cura 3 de VID a tu equipo y termina el turno. |
| **Castigo Divino** | Arcángel | Activa · **CD 4** | El rival pierde su próximo turno. |
| **Reflectación ventosa** | Tornado | Defensa · CD 3 | Devuelve el daño del ataque a la carta atacante. |
