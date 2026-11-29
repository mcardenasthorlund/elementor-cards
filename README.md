# Elemental Cards

Duelo táctico 1v1 de cartas elementales. Dos jugadores comparten un dispositivo
(modo *pass-and-play*), gestionan su mano, despliegan cartas boca abajo, ganan la
iniciativa por Valoración y alternan ataques con tiradas de `d6`, bloqueos y
contraataques.

Este repositorio contiene el **MVP local** completo: motor de reglas puro,
catálogo tipado de las 20 cartas, tests y aplicación Angular con PWA.

---

## Estado actual (MVP local)

- Motor determinista en TypeScript, sin dependencias de Angular ni Node.
- Catálogo de las 20 cartas en un único fichero fácil de editar.
- 48 tests del motor + 14 tests de Angular (servicio, efectos y ficha).
- Angular 22 standalone + Signals + Tailwind CSS 4.
- Modo local con pantalla de privacidad entre turnos.
- Tablero responsive, dados animados, historial de combate y tabla de daño.
- Ficha de carta con giro 3D y información completa (habilidad, tabla de daño, CD).
- Rayo y explosión en ataques y contraataques, con acierto/fallo, bloqueo y excedente.
- PWA: manifest, iconos y service worker de producción.

**Fuera de esta entrega:** modo online por salas, reconexión, Capacitor,
sonido/vibración y arte definitivo. La estructura de `shared/` y los
contratos de estado están preparados para añadir online sin reescribir el motor.

---

## Requisitos

- Node.js 24+ (probado con 24.19).
- npm 12+.

El proyecto incluye un `.npmrc` con `ignore-scripts=true` para que la instalación
sea reproducible en entornos donde npm 12 bloquea scripts de dependencias. El
stack no necesita esos scripts para compilar.

```bash
npm install
npm run dev
```

Abre `http://localhost:4200`.

### Comandos

```bash
npm run dev            # Angular en modo desarrollo (http://localhost:4200)
npm run build          # build de producción + service worker
npm test               # tests del motor + Angular
npm run test:shared    # solo tests del motor (Vitest)
npm run test:frontend  # solo tests de Angular
```

---

## Estructura

```text
elemental-cards/
├── shared/
│   ├── src/
│   │   ├── models/           # CardDefinition, CardInstance, GameState, eventos
│   │   ├── data/
│   │   │   └── cards.catalog.ts
│   │   └── engine/
│   │       ├── rng.ts        # PRNG con semilla (mulberry32)
│   │       ├── deck-manager.ts
│   │       ├── abilities.ts  # ATQ/CA efectivos, consulta de habilidades
│   │       ├── game-engine.ts# partida, preparación, iniciativa, rondas
│   │       ├── combat-resolver.ts # ataque, defensa, contraataque, prompts
│   │       └── state-utils.ts# clonado, logs, fin de partida
│   └── tests/
├── frontend/
│   └── src/app/
│       ├── core/
│       │   ├── battle-fx.ts  # constructor puro del impacto visual
│       │   ├── local-game.service.ts
│       │   └── element-theme.ts
│       ├── features/
│       │   ├── home/
│       │   └── game/
│       │       ├── game-board.component.*
│       │       ├── preparation.component.ts
│       │       └── player-panel.component.ts
│       └── shared/components/
│           ├── elemental-card.component.ts
│           ├── element-icon.component.ts
│           ├── battle-fx.component.ts
│           ├── card-inspect.component.ts
│           ├── dice-roller.component.ts
│           ├── combat-log.component.ts
│           ├── privacy-screen.component.ts
│           └── rules-modal.component.ts
└── backend/                  # reservado para la fase online
```

---

## Flujo de una partida local

1. **Inicio:** nombres de los jugadores y `Jugar en local`.
2. **Pantalla privada:** se muestra el nombre del jugador al que le toca.
3. **Preparación:** robo hasta 3, cambio opcional (0-3 cartas) y despliegue de
   1-3 cartas boca abajo.
4. **Pantalla privada** para el segundo jugador.
5. **Revelación e iniciativa:** se suman las Valoraciónes; gana quien tenga
   menos. Empate: `d6` par para el Jugador 1, impar para el Jugador 2.
6. **Combate alterno:** cada carta ataca una vez; el atacante elige objetivo.
   Se lanza `d6`, el defensor puede activar una habilidad defensiva y, si
   sobrevive, contraataca con `4-6`.
7. **Cierre de ronda:** las cartas jugadas pasan al mazo de usadas con la vida
   restaurada. El `CD 3` no baja en usadas; solo al estar en el mazo activo.
8. **Fin:** gana quien deje al rival a 0 de vida.

---

## Editar cartas

Todo el catálogo está en `shared/src/data/cards.catalog.ts`. Cada carta es un
objeto tipado:

```ts
chispa_de_tormenta: {
  id: 'chispa_de_tormenta',
  name: 'Chispa de Tormenta',
  element: 'rayo',
  val: 1,
  hp: 4,
  atk: 3,
  damage: [0, 1, 1, 2, 2, 3], // d6 = 1..6
  ca: 2,
  ability: {
    name: 'Descarga rapida',
    text: 'Pasiva: si saca 5 o 6 en el dado de ataque, inflige +1 de daño.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'bonusDamageIfRoll', rolls: [5, 6], amount: 1 }],
  },
}
```

Cambiar valores o textos no requiere tocar la UI ni el motor. Los tests del
catálogo validan que:

- La tabla `damage` coincide con `max(1, round(atk * porcentaje))`.
- `ca` coincide con `ceil(atk / 2)`.
- Las pasivas no tienen enfriamiento y las habilidades `CD 3` si.
- Hay exactamente 20 cartas y los elementos esperados.

### Habilidades y momentos de activacion

`timing` define cuando se ofrece la habilidad:

| timing | Comportamiento |
| --- | --- |
| `passive` | Siempre activa mientras la carta esta en mesa. |
| `preAttack` | Se ofrece al declarar ataque, antes del `d6`. |
| `onRoll6` | Se ofrece si el ataque saca un 6. |
| `onKill` | Se ofrece si el ataque derrota una carta. |
| `onDefend` | Se ofrece al ser atacada, después de ver el `d6`. |
| `active` | El dueño puede usarla durante el combate (curas/buffs). |

Las habilidades con `cooldown: 3` son manuales: la UI muestra un aviso con
`Activar habilidad` / `No usar`. Al usarlas, el contador pasa a 3. Las pasivas
con `cooldown: 0` se aplican solas.

Tipos de efecto disponibles en `shared/src/models/card.model.ts`:

- Bonos de daño: `bonusDamageIfRoll`, `bonusDamageVsElement`, `minRollVsElement`.
- Defensa: `blockDamage`, `blockAllDamage`, `preventOverflow`, `forceRerollIfRoll`.
- Soporte: `heal`, `modifyAtk`, `modifyNextRoll`.
- Disparos: `directDamageOnKill`, `directDamageOnRoll`.
- Contraataque: `bonusCounterIfSurvived`, `bonusCounterDamage`.
- Objetivos: `untargetableFirst`.

Para una mecanica nueva: se añade un tipo a `AbilityEffect`, se implementa su
handler en `combat-resolver.ts` / `game-engine.ts` y se usa desde el catálogo.

---

## Reglas implementadas con criterio

El reglamento oficial deja algunos bordes abiertos. El MVP aplica estas
decisiones (documentadas tambien en el código):

- **ATQ base:** no aparece en el reglamento; se deduce de la tabla de daño y del
  CA. Esta explícito en el catálogo.
- **Modificadores de ATQ:** cambian el daño de la tabla y el CA efectivo
  (`ceil(ATQ efectivo / 2)`), y se limpian al cerrar la ronda.
- **Daño excedente:** solo pasa al jugador cuando la carta llega a 0 o menos,
  salvo bloqueo que lo impida.
- **Contraataque:** golpea a la carta atacante; su excedente tambien pasa al
  jugador de esa carta.
- **Habilidades:** no consumen el ataque. Las activas pueden usarse durante el
  combate; las de ataque/defensa se ofrecen en su ventana.
- **Brisa Errante:** solo puede bloquear el primer ataque que recibe en la ronda.
- **Sombra Susurrante:** no puede ser objetivo del primer ataque rival si hay
  otra carta viva.
- **CD 3:** se fija al usar la habilidad; no baja en el mazo de usadas; baja al
  cierre de cada ronda solo si la carta esta en el mazo activo.
- **Empate de iniciativa:** `d6` par = Jugador 1, impar = Jugador 2.
- **Fin de partida:** al llegar a 0 de vida; si ambos caen en el mismo golpe,
  empate.

---

## Interacciones de carta y combate

### Ficha de carta

Cada carta visible tiene dos accesos: el botón **i** de la habilidad y el botón
**↻** del pie. Ambos abren una ficha grande con giro 3D:

- Anverso: aspecto de la carta y datos actuales.
- Reverso: habilidad completa, tabla de daño `[1..6]`, ATQ/CA efectivos y CD.
- Se cierra con la X, el fondo o `Escape`.
- Respeta `prefers-reduced-motion`.

La ficha se renderiza en la raíz de la pantalla, no dentro de la carta, para
evitar que el `transform` de la carta rompa el `position: fixed`.

### Ataques y contraataques

- El rayo sale de la carta origen y llega a la carta o zona de vida objetivo.
- La explosión indica `¡Acierto!`, `¡Fallo!`, `¡Bloqueado!`,
  `¡Contraataque!` o `Contraataque fallido`.
- El daño excedente y el daño directo se muestran como avisos adicionales.
- La vida se actualiza después del impacto: el servicio retiene el estado
  resultante durante ~1 segundo y bloquea acciones mientras dura la animación.
- El rayo usa el color del elemento de la carta origen.

---

## Siguientes fases

1. **Online:** `backend/` con Socket.IO, salas por código `ELM-XXX`, tokens de
   reconexión y servidor autoritativo reutilizando `shared/engine`.
2. **Privacidad online:** estado saneado por jugador; nunca enviar mano ni
   despliegue rival antes de la revelación.
3. **Capacitor:** `npx cap add android`, apuntando a `dist/frontend/browser`.
4. **Pulido:** sonido/vibración opcionales, arte definitivo y ajustes de balance.

---

## Tests

```bash
npm test
```

Cobertura actual del motor:

- Reparto inicial, determinismo por semilla y mulligan.
- Despliegue, revelación, iniciativa y desempate.
- Tablas de daño, `d6` 1-6, contraataques, excedente y bloqueos.
- Habilidades pasivas, de ataque, defensa, activas y disparos.
- Objetivos especiales (Sombra), Torbellino, Marea, Muralla, Brasa.
- Ciclo de mazos, reciclaje y `CD 3`.
- Fin de partida y empate.

Cobertura de la interfaz:

- Constructor puro de `BattleFx`: acierto, fallo, bloqueo, excedente,
  contraataque exitoso/fallido y daño directo.
- Estado diferido del servicio y cancelación de la animación al reiniciar.
- Apertura, giro y cierre de la ficha de carta.
- Componente raíz.
