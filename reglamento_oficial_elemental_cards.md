# Reglamento Oficial: Elemental Cards

**Elemental Cards** es un juego de duelos tácticos de cartas ambientado en las fuerzas primordiales de la naturaleza (Rayo, Viento, Agua, Luz, Oscuridad, Tierra, Hielo y Fuego). Ambos jugadores compiten en igualdad de condiciones utilizando el mismo repertorio de criaturas y fenómenos elementales, combinando gestión de mano, iniciativa por valoración, tiradas de dado y contraataques.

---

## 1. Componentes y Preparación

* **Mazo Activo (20 cartas por jugador):** Ambos bandos juegan con el **mismo tipo de cartas** provenientes del catálogo común de 20 cartas elementales (cada jugador dispone de su propio mazo barajado de 20 cartas boca abajo).
* **Mazo de Usadas (Descarte / Rotación):** Espacio separado junto al mazo activo de cada jugador donde se depositan las cartas al terminar cada ronda.
* **Vida Elemental del Invocador (30 puntos):** Cada jugador comienza la partida con **30 puntos de vida**. El objetivo es reducir a **0** la vida del rival.
* **Mano inicial y accesorios:** Ambos jugadores roban **3 cartas** de su mazo activo y cuentan con un dado de 6 caras (**d6**) y marcadores para llevar la cuenta de la vida y los enfriamientos (*cooldown*).

---

## 2. Anatomía de la Carta y Enfriamiento (CD 3)

Cada carta elemental presenta cinco atributos clave:

1. **Elemento:** Rayo, Viento, Agua, Luz, Oscuridad, Tierra, Hielo o Fuego. Determina afinidades naturales y bonificaciones contra elementos opuestos (por ejemplo, Luz frente a Oscuridad o Viento frente a Tierra).
2. **Valoración (Val):** Coste energético de la carta (de `1` a `5`). Al descubrir las cartas desplegadas en la ronda, **el jugador con menor suma de Valoración gana la iniciativa** y realiza el primer ataque.
3. **Vida (VID):** Resistencia de la carta durante la ronda. Si llega a `0` o menos, la carta queda disipada en ese turno y el **daño excedente** pasa directamente a la **vida del jugador rival** (salvo que una habilidad lo evite).
4. **Ataque (ATQ) y Contraataque (CA):** Potencia base de ataque que escala según el dado `d6`, además de un valor fijo de contraataque si la carta sobrevive a un golpe y saca `4, 5 o 6`.
5. **Habilidad Elemental y Cooldown (CD 3):** Efecto pasivo o activable (escudos elementales, curaciones, alteraciones de dado o daño extra). Toda habilidad activable tiene un **enfriamiento de 3 turnos (CD 3)**:
   * Al finalizar la ronda en la que se activó la habilidad, la carta pasa al **Mazo de Usadas** con un contador de **3**.
   * Mientras la carta permanezca en el Mazo de Usadas, **el contador no se reduce**.
   * Cuando el Mazo Activo se agota y se barajan todas las cartas del Mazo de Usadas para formar el nuevo Mazo Activo, **al cierre de cada ronda el contador baja en 1** hasta llegar a `0`, momento en que la habilidad vuelve a estar disponible.

---

## 3. Dinámica de Rondas

Cada ronda se desarrolla en **5 fases**:

### Fase 1: Robo y Canalización (Cambio de cartas)
* Cada jugador roba de su mazo activo hasta completar **3 cartas** en mano (si el mazo activo se queda sin cartas, se baraja el mazo de usadas para formar el nuevo mazo activo).
* A continuación, cada jugador puede elegir **cambiar 1, 2 o las 3 cartas** de su mano: devuelve las cartas elegidas al mazo activo, baraja y roba la misma cantidad. *Tras realizar el cambio, el jugador puede desplegar cartas en la mesa con normalidad.*

### Fase 2: Despliegue Elemental (Boca abajo)
* Ambos jugadores seleccionan en secreto **1, 2 o 3 cartas** de su mano y las colocan **boca abajo** en su zona de combate.

### Fase 3: Revelación e Iniciativa
* Se descubren las cartas simultáneamente y se suma la **Valoración (Val)** de las cartas desplegadas por cada bando.
* **Quien tenga la suma de Valoración MENOR gana la iniciativa** y ataca primero (en caso de empate, se lanza `1d6`: resultado par para el Jugador 1, impar para el Jugador 2).

### Fase 4: Combate Alterno
* **Turnos intercalados:** Los jugadores **alternan sus ataques de una carta en una**, comenzando por el jugador con iniciativa. Cada carta desplegada puede atacar **una única vez por ronda** contra una carta rival (o directamente contra la vida del rival si este no tiene cartas activas en juego).
* **Tirada de ataque (`1d6`):** Para cada ataque se lanza un dado de 6 caras y se aplica el daño correspondiente según el porcentaje de su `ATQ` base:
  * **1:** `0%` (el ataque falla y no hace daño).
  * **2:** `20%` del daño.
  * **3:** `40%` del daño.
  * **4:** `60%` del daño.
  * **5:** `80%` del daño.
  * **6:** `100%` del daño.
* **Defensa y Contraataque:** El defensor puede activar habilidades de bloqueo si están disponibles. Si la carta defensora **sobrevive** al ataque (`VID > 0`), realiza automáticamente un **contraataque** lanzando `1d6`:
  * Con **4, 5 o 6:** Inflige su daño de **Contraataque (CA)** (equivalente al `50%` de su `ATQ` base redondeado hacia arriba).
  * Con **1, 2 o 3:** El contraataque falla.
* **Continuación alterna:** Una vez resuelto el golpe y su posible contraataque, el turno de ataque pasa al otro jugador para que actúe con una de sus cartas supervivientes que aún no haya atacado. Si a un jugador ya no le quedan cartas sin atacar (o fueron eliminadas antes de actuar), el oponente realiza los ataques restantes de sus cartas una a una.

### Fase 5: Cierre y Reciclaje Elemental
* Todas las cartas jugadas en la ronda (hayan sobrevivido o caído) pasan al **Mazo de Usadas** con su vida restaurada para futuros ciclos.
* Se reduce en `1` el contador de *cooldown* de las cartas que ya se encuentren dentro del Mazo Activo.

---

## 4. Tabla Rápida de Daño por Dado (d6) y Contraataque

| ATQ Base | Dado 1 (0%) | Dado 2 (20%) | Dado 3 (40%) | Dado 4 (60%) | Dado 5 (80%) | Dado 6 (100%) | Contraataque (d6: 4, 5 o 6 → 50% arriba) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **ATQ 2** | 0 | 1 | 1 | 1 | 2 | 2 | **1 daño** |
| **ATQ 3** | 0 | 1 | 1 | 2 | 2 | 3 | **2 daño** |
| **ATQ 4** | 0 | 1 | 2 | 2 | 3 | 4 | **2 daño** |
| **ATQ 5** | 0 | 1 | 2 | 3 | 4 | 5 | **3 daño** |
| **ATQ 6** | 0 | 1 | 2 | 4 | 5 | 6 | **3 daño** |
| **ATQ 7** | 0 | 1 | 3 | 4 | 6 | 7 | **4 daño** |
| **ATQ 8** | 0 | 2 | 3 | 5 | 6 | 8 | **4 daño** |

---

## 5. Catálogo Oficial de Cartas Elementales (20 Cartas Comunes)

> **Leyenda:** `Val` = Valoración · `VID` = Vida · `[1/2/3/4/5/6]` = Daño según el resultado del dado · `CA` = Contraataque · `CD 3` = Enfriamiento de 3 turnos al volver al mazo activo.

| # | Carta | Elemento | Val | VID | Daño [1/2/3/4/5/6] · CA | Habilidad Elemental |
| :-: | :--- | :--- | :---: | :---: | :--- | :--- |
| 1 | **Chispa de Tormenta** | Rayo | 1 | 4 | `[0/1/1/2/2/3]` · **CA 2** | **Descarga rápida (Pasiva):** Si saca 5 o 6 en el dado de ataque, inflige +1 punto de daño adicional. |
| 2 | **Centella de Cielo** | Rayo | 3 | 6 | `[0/1/2/4/5/6]` · **CA 3** | **Cortocircuito (CD 3):** Bloquea 2 de daño y reduce en 1 el ATQ del objetivo durante este turno. |
| 3 | **Furia del Trueno** | Rayo | 5 | 7 | `[0/2/3/5/6/8]` · **CA 4** | **Retumbo (CD 3):** Si derrota a una carta rival, hace +2 puntos de daño extra a la vida general del rival. |
| 4 | **Brisa Errante** | Viento | 1 | 4 | `[0/1/1/1/2/2]` · **CA 1** | **Corriente esquiva (CD 3):** Bloquea por completo el primer ataque que reciba esta carta en la ronda. |
| 5 | **Ráfaga Cortante** | Viento | 2 | 5 | `[0/1/2/2/3/4]` · **CA 2** | **Tajo de aire (Pasiva):** Si ataca a una carta de Tierra, gana +2 puntos de daño base en ese golpe. |
| 6 | **Vendaval de Cumbre** | Viento | 4 | 6 | `[0/1/2/4/5/6]` · **CA 3** | **Torbellino (CD 3):** Obliga al atacante rival a repetir el dado si saca un 5 o un 6 contra esta carta. |
| 7 | **Gota de Manantial** | Agua | 1 | 5 | `[0/1/1/1/2/2]` · **CA 1** | **Remanso curativo (CD 3):** Cura +2 VID a otra carta aliada en juego o +2 puntos a la vida del jugador. |
| 8 | **Marea Creciente** | Agua | 3 | 6 | `[0/1/2/3/4/5]` · **CA 3** | **Ola envolvente (Pasiva):** Si contraataca con éxito, resta 1 punto al dado del atacante en su próximo golpe. |
| 9 | **Abismo Marino** | Agua | 4 | 7 | `[0/1/3/4/6/7]` · **CA 4** | **Presión abisal (CD 3):** Bloquea hasta 3 puntos de daño dirigidos a esta carta en un ataque. |
| 10 | **Destello del Alba** | Luz | 2 | 5 | `[0/1/2/2/3/4]` · **CA 2** | **Rayo purificador (Pasiva):** Si ataca a una carta de Oscuridad, su dado nunca baja de 3 (1 o 2 cuenta como 3). |
| 11 | **Aurora Radiante** | Luz | 3 | 6 | `[0/1/2/3/4/5]` · **CA 3** | **Velo de luz (CD 3):** Bloquea 2 de daño y cura +2 VID a una carta aliada desplegada en esta ronda. |
| 12 | **Sol del Cenit** | Luz | 5 | 7 | `[0/2/3/5/6/8]` · **CA 4** | **Resplandor cegador (CD 3):** Evita que el daño excedente de esta carta pase a la vida rival, pero resta 2 ATQ al objetivo. |
| 13 | **Sombra Susurrante** | Oscuridad | 1 | 4 | `[0/1/1/2/2/3]` · **CA 2** | **Manto sombrío (CD 3):** No puede ser elegida como primer objetivo de ataque rival en esta ronda. |
| 14 | **Eco Nocturno** | Oscuridad | 3 | 6 | `[0/1/2/3/4/5]` · **CA 3** | **Robo de sombra (Pasiva):** Si ataca a una carta de Luz, suma +2 puntos de daño base en ese combate. |
| 15 | **Eclipse Profundo** | Oscuridad | 5 | 7 | `[0/2/3/5/6/8]` · **CA 4** | **Ocaso total (CD 3):** Si saca un 6 en el dado de ataque, inflige +2 puntos de daño extra directo a la vida rival. |
| 16 | **Guijarro Firme** | Tierra | 2 | 6 | `[0/1/1/2/2/3]` · **CA 2** | **Coraza de piedra (CD 3):** Bloquea hasta 3 puntos de daño y evita que el daño excedente pase a su jugador. |
| 17 | **Muralla de Granito** | Tierra | 4 | 8 | `[0/1/2/4/5/6]` · **CA 3** | **Cimientos sólidos (Pasiva):** Si sobrevive a un ataque, gana +1 punto de daño en su contraataque de esta ronda. |
| 18 | **Escarcha Cortante** | Hielo | 2 | 5 | `[0/1/2/2/3/4]` · **CA 2** | **Entumecer (CD 3):** Reduce en 2 el ATQ del objetivo de su ataque durante el resto de esta ronda. |
| 19 | **Ventisca Glaciar** | Hielo | 4 | 6 | `[0/1/2/4/5/6]` · **CA 3** | **Bloque de hielo (CD 3):** Bloquea 2 de daño y evita que el daño excedente pase a la vida del jugador. |
| 20 | **Brasa Ardiente** | Fuego | 3 | 5 | `[0/1/2/4/5/6]` · **CA 3** | **Ascua viva (Pasiva):** Si contraataca con éxito, añade +2 puntos de daño de quemadura al atacante. |

---

## 6. Ronda de Ejemplo Paso a Paso

Ambos jugadores comienzan la Ronda 1 con **30 puntos de vida** y **3 cartas en mano**.

1. **Robo, Cambio y Despliegue:**
   * **Jugador A** conserva su mano y despliega 2 cartas boca abajo: *Chispa de Tormenta* (Rayo, Val 1) y *Furia del Trueno* (Rayo, Val 5).
   * **Jugador B** cambia 1 carta de su mano, roba una nueva y despliega 2 cartas boca abajo: *Ráfaga Cortante* (Viento, Val 2) y *Muralla de Granito* (Tierra, Val 4).
2. **Revelación e Iniciativa:**
   * Se descubren las cartas y se suman sus Valoraciones:
     * **Jugador A:** `1 + 5 = 6` puntos de Valoración.
     * **Jugador B:** `2 + 4 = 6` puntos de Valoración.
   * Al haber empate a `6`, se lanza `1d6` y sale **4 (par)**: **Jugador A gana la iniciativa** y realiza el primer ataque.
3. **Combate Alterno:**
   * **Ataque 1 (Jugador A — Furia del Trueno):** *Furia del Trueno* (VID 7) ataca a *Ráfaga Cortante* (VID 5) y saca un **4 (`60%`)**, infligiendo **5 puntos de daño**. *Ráfaga Cortante* baja a `0` VID y queda disipada antes de poder actuar (sin daño excedente). Además, *Furia del Trueno* activa su habilidad **Retumbo (CD 3)** al derrotar a una carta rival, infligiendo **+2 puntos de daño extra** directos a la vida del Jugador B (baja de `30` a `28` de vida).
   * **Ataque 2 (Jugador B — Muralla de Granito):** Ahora alterna el turno al Jugador B. Como *Ráfaga Cortante* cayó antes de su turno, ataca *Muralla de Granito* (VID 8) contra *Chispa de Tormenta* (VID 4) y saca un **5 (`80%`)**, infligiendo **5 puntos de daño**. *Chispa de Tormenta* recibe 5 de daño, llega a `0` VID y queda derrotada; **1 punto de daño excedente** pasa a la vida del Jugador A (baja de `30` a `29` de vida).
   * **Fin del combate:** Como a ninguno de los dos jugadores le quedan cartas activas sin atacar, termina la Fase de Combate.
4. **Cierre de Ronda:**
   * Las 4 cartas utilizadas pasan a sus respectivos **Mazos de Usadas**. *Furia del Trueno* lleva un marcador de **CD 3** que comenzará a descontar turnos cuando el mazo del Jugador A se recicle.