# Elemental Cards

Duelo táctico 1v1 de cartas elementales. Dos jugadores pueden compartir un
dispositivo (*pass-and-play*) o jugar **online por salas** desde navegadores
distintos, con el servidor como autoridad de reglas, dados y barajados.

Este repositorio contiene el **MVP local y online** completo: motor de reglas
puro, catálogo tipado de las 20 cartas, tests, aplicación Angular con PWA,
servidor Node/Socket.IO y Docker listo para desplegar.

---

## Estado actual

- Motor determinista en TypeScript, sin dependencias de Angular ni Node.
- Catálogo de las 20 cartas en un único fichero fácil de editar.
- 51 tests del motor + 19 de Angular + 16 del backend.
- Angular 22 standalone + Signals + Tailwind CSS 4.
- Modo local con pantalla de privacidad entre turnos.
- **Modo online por salas** `ELM-XXX`, servidor autoritativo y vistas saneadas.
- Reconexión por token, revancha por votación y desempate de iniciativa automático.
- Tablero responsive, dados animados, historial de combate y tabla de daño.
- Ficha de carta con giro 3D y información completa (habilidad, tabla de daño, CD).
- Rayo y explosión en ataques y contraataques, con acierto/fallo, bloqueo y excedente.
- Duelo ambiental sutil en la home: dos cartas entran desde lados aleatorios y una
  destruye a la otra con un rayo tenue, sin bloquear la interfaz.
- PWA: manifest, iconos y service worker de producción.
- `Dockerfile` multi-stage y `docker-compose.yml`.

**Fuera de esta entrega:** Capacitor, sonido/vibración y arte definitivo.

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

`npm run dev` levanta **Angular en `http://localhost:4200`** y el **servidor de
salas en `http://localhost:3000`**. Para jugar online en local, abre dos pestañas
en `http://localhost:4200/online`.

### Comandos

```bash
npm run dev            # Angular + API en desarrollo
npm run build          # build de producción (frontend + backend)
npm start              # sirve el build y Socket.IO desde Node (puerto 3000)
npm test               # motor + Angular + backend
npm run test:shared    # solo motor (Vitest)
npm run test:frontend  # solo Angular
npm run test:backend   # solo backend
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
│       ├── engine/
│       │   ├── rng.ts        # PRNG con semilla (mulberry32)
│       │   ├── deck-manager.ts
│       │   ├── abilities.ts  # ATQ/CA efectivos, consulta de habilidades
│       │   ├── game-engine.ts# partida, preparación, iniciativa, rondas
│       │   ├── combat-resolver.ts # ataque, defensa, contraataque, prompts
│       │   ├── battle-fx.ts # efecto visual compartido por local y online
│       │   └── state-utils.ts# clonado, logs, fin de partida
│       ├── online/
│       │   ├── view.ts       # GameView/PlayerView y saneado por jugador
│       │   └── events.ts     # contratos tipados de Socket.IO
│       └── tests/
├── frontend/
│   └── src/app/
│       ├── core/
│       │   ├── battle-fx.ts  # re-export del constructor compartido
│       │   ├── local-game.service.ts
│       │   ├── online-game.service.ts
│       │   └── element-theme.ts
│       ├── features/
│       │   ├── home/
│       │   ├── game/
│       │   │   ├── game-board.component.*
│       │   │   ├── preparation.component.ts
│       │   │   └── player-panel.component.ts
│       │   └── online/
│       │       ├── online-lobby.component.ts
│       │       └── online-game-board.component.*
│       └── shared/components/
│           ├── elemental-card.component.ts
│           ├── element-icon.component.ts
│           ├── battle-fx.component.ts
│           ├── card-inspect.component.ts
│           ├── dice-roller.component.ts
│           ├── combat-log.component.ts
│           ├── privacy-screen.component.ts
│           └── rules-modal.component.ts
├── backend/
│   ├── src/
│   │   ├── server.ts         # arranque HTTP
│   │   ├── create-server.ts  # Express + Socket.IO + estáticos
│   │   ├── room-manager.ts   # salas, tokens, TTL, reconexión
│   │   └── match-controller.ts # validación y ejecución autoritativa
│   └── tests/
├── Dockerfile
├── docker-compose.yml
└── README.md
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

## Modo online

### Flujo

1. Un jugador entra en **Jugar online** y crea una sala.
2. Comparte el código `ELM-XXX` con el segundo jugador.
3. Al entrar el segundo, el servidor crea la partida y reparte.
4. Ambos preparan a la vez desde sus dispositivos.
5. Al confirmar los dos, se revela; si hay empate de Valoración, el servidor
   tira el `d6` automáticamente.
6. El combate alterna con los mismos prompts y animaciones en ambos clientes.
7. En fin de ronda, cualquiera de los dos puede pulsar **Siguiente ronda**.
8. Al terminar, la revancha se activa cuando votan los dos.

### Privacidad y autoridad

- El servidor ejecuta el motor, tira los dados y baraja.
- Cada jugador recibe una vista saneada:
  - Su mano completa; la rival solo como contador.
  - Su campo completo; el rival oculto hasta la revelación.
  - Mazos activo/usado solo como contadores.
- Solo el jugador correspondiente puede atacar, tirar, defender o activar una
  habilidad.
- La sesión se guarda en `sessionStorage` para que dos pestañas del mismo equipo
  no compartan token. Recargar la pestaña reconecta; cerrarla libera el token.
- Las salas viven en memoria y expiran tras 2 horas sin actividad (solo se
  eliminan si no queda ningún jugador conectado).

### Códigos y reconexión

- Código `ELM-` + 3 caracteres sin `0/O/1/I`.
- Token de sesión aleatorio; el rival nunca lo recibe.
- Al reconectar, el servidor reenvía la vista actual y la partida continúa.
- Si un jugador se desconecta, el otro ve el aviso y espera.

---

## Docker

La imagen sirve la PWA y Socket.IO desde el mismo origen.

```bash
docker compose up -d --build
```

o:

```bash
docker build -t elemental-cards .
docker run -d --name elemental-cards -p 3000:3000 elemental-cards
```

Abre `http://IP-DEL-SERVIDOR:3000` en los dos dispositivos.

- `PORT` (por defecto `3000`) y `ROOM_TTL_MS` (por defecto 2 horas) son
  configurables.
- Healthcheck en `/api/health`.
- Las salas están en memoria: reiniciar el contenedor cierra las partidas
  activas. Para persistencia futura se puede añadir Redis.
- Si hay un reverse proxy (Traefik/nginx), debe permitir WebSocket en
  `/socket.io`.

---

## Siguientes fases

1. **Capacitor:** `npx cap add android`, apuntando a `dist/frontend/browser`.
2. **Pulido:** sonido/vibración opcionales, arte definitivo y ajustes de balance.
3. **Persistencia opcional:** Redis para salas y reconexión tras reinicio.
4. **Escalado:** varios procesos Node con adaptador Redis de Socket.IO.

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
- Saneado online: mano y campo rival ocultos antes de revelar.

Cobertura de la interfaz:

- Constructor puro de `BattleFx`: acierto, fallo, bloqueo, excedente,
  contraataque exitoso/fallido y daño directo.
- Estado diferido del servicio y cancelación de la animación al reiniciar.
- Apertura, giro y cierre de la ficha de carta.
- Modelo y componente del duelo ambiental: lados distintos, posiciones válidas,
  rayo, respeto a `prefers-reduced-motion` y retraso inicial.
- Componente raíz.

Cobertura del backend:

- Códigos de sala, unión, límite de dos jugadores y normalización.
- Tokens, reconexión y limpieza por inactividad.
- Integración Socket.IO: crear/unirse, ocultar la mano rival, revelar el campo,
  rechazar acciones fuera de turno, reconectar y validar payloads.
- Avance de ronda, bloqueo durante animaciones y revancha por votación.
