# Elemental Cards

Duelo táctico 1v1 de cartas elementales con **cartas generadas al azar**. Dos
jugadores pueden compartir un dispositivo (*pass-and-play*) o jugar **online por
salas** desde navegadores distintos, con el servidor como autoridad de reglas,
dados y barajados.

Este repositorio contiene el **MVP local y online** completo: motor de reglas
puro, generador de cartas, tests, aplicación Angular con PWA, servidor
Node/Socket.IO y Docker listo para desplegar.

---

## Estado actual

- Motor determinista en TypeScript, sin dependencias de Angular ni Node.
- **Generación aleatoria de mazos**: vida 5-10, ATQ 2-7, VAL 1-5, pasivas y
  activas CD 3.
- **Carta especial Prisma Arcoíris** con un 1 % de probabilidad por mazo.
- **Modo tablero sin rondas**: 3 cartas en mesa, 10 puntos de vida y turnos
  alternos.
- **31 tests del motor + 31 de Angular + 18 del backend**.
- Angular 22 standalone + Signals + Tailwind CSS 4.
- Modo local con pantalla de privacidad en la preparación.
- **Modo online por salas** `ELM-XXX`, servidor autoritativo y vistas saneadas.
- Reconexión por token, revancha por votación y desempate de iniciativa
  automático.
- Tablero responsive, dados animados, historial de combate y tabla de daño.
- Ficha de carta con giro 3D y información completa (pasiva, activa, tabla de
  daño, CD).
- Rayo y explosión en ataques y contraataques, con acierto/fallo y bloqueo.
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
en `http://localhost:4200`.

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
│   │   │   └── card-factory.ts   # generación de mazos y habilidades
│   │   ├── engine/
│   │   │   ├── damage.ts     # tablas de daño y CA
│   │   │   ├── rng.ts        # PRNG con semilla (mulberry32)
│   │   │   ├── deck-manager.ts
│   │   │   ├── abilities.ts  # ATQ/CA efectivos, pasivas y activas
│   │   │   ├── game-engine.ts# partida, preparación, iniciativa, turnos
│   │   │   ├── combat-resolver.ts # ataque, defensa, contraataque
│   │   │   ├── battle-fx.ts  # efecto visual compartido por local y online
│   │   │   └── state-utils.ts# clonado, logs, fin de partida
│   │   ├── online/
│   │   │   ├── view.ts       # GameView/PlayerView y saneado por jugador
│   │   │   └── events.ts     # contratos tipados de Socket.IO
│   │   └── tests/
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

## Reglas del modo tablero

### Preparación

1. Cada jugador recibe **20 cartas generadas**: 3 en mesa y 17 en el mazo.
2. Puede cambiar **1-3 cartas** de su mesa una sola vez. Las devueltas se
   barajan y se roban reemplazos.
3. Ambos confirman y se revela la mesa.

### Iniciativa

- Se suman las **VAL** de las 3 cartas de cada jugador.
- Empieza quien tenga la suma **más baja**.
- Empate: `d6` par para el Jugador 1, impar para el Jugador 2.

### Turno

En tu turno eliges **una** de estas acciones:

- **Cambiar cartas**: seleccionas 1-3 cartas de tu mesa, vuelven al mazo y robas
  la misma cantidad.
- **Atacar**: seleccionas una carta lista y un objetivo rival. La carta atacante
  tira `d6`, aplica su tabla de daño y queda **agotada** durante el turno del
  rival y durante tu siguiente turno. Se reactiva en tu turno posterior.

Las habilidades activas de soporte son gratuitas, pero solo puedes usar **una
por turno**. Las defensivas se ofrecen al ser atacada.

### Selección y objetivo

- Para atacar: tocá una carta propia, después una rival y confirmá con
  **Confirmar ataque**.
- La carta atacante muestra el badge **ATACANTE**; la rival, **OBJETIVO**, y una
  flecha une ambas cartas.
- Al cambiar cartas, las seleccionadas muestran el badge **CAMBIO**.
- En online, el rival ve en vivo el atacante, el objetivo y las cartas marcadas
  para cambio. Es información efímera: no se guarda en el estado de la partida.

### Muerte y reemplazo

- Cuando una carta llega a 0 de VID, su dueño pierde **1 punto de vida**.
- La carta eliminada vuelve al mazo con la vida restaurada y se roba un
  **reemplazo inmediato**.
- No hay daño excedente ni daño directo a la vida del jugador.
- La partida termina cuando un jugador llega a **0 de vida**.

### Combate

- Tabla de daño: `d6 = 1` → 50 %; 2 → 60 %; 3 → 75 %; 4 → 90 %; 5 → 100 %;
  6 → 100 % del ATQ **+ 1**. El resultado se redondea al entero más cercano y
  nunca baja de 1 en los resultados 1-5.
- CA = `ceil(ATQ efectivo / 2)`.
- Si el defensor sobrevive, contraataca con `d6`: 4, 5 o 6 aplican su CA.
- Las pasivas y activas se resuelven en `shared/src/engine/combat-resolver.ts`.

---

## Generación aleatoria

Todo el catálogo se genera en `shared/src/data/card-factory.ts`:

| Atributo | Distribución |
| --- | --- |
| Vida | 5 → 10 %, 6 → 25 %, 7 → 35 %, 8 → 20 %, 9 → 6 %, 10 → 3 % |
| ATQ | Uniforme entre 2 y 7 |
| VAL | Uniforme entre 1 y 5 |
| Elemento | Uniforme entre los 9 elementos |
| Pasiva | Siempre una, sorteada del pool |
| Activa CD 3 | ~35 % de las cartas |
| Prisma Arcoíris | 1 % por mazo (11 VID, ATQ 10, sin habilidad) |

Los nombres de las cartas normales son exactamente su elemento: **Agua, Fuego,
Luz, Oscuridad, Hielo, Viento, Tierra, Gravedad y Rayo**. Cada mazo garantiza al
menos una carta de cada uno de los 9 elementos; el resto se reparte al azar. Se
permiten nombres repetidos: cada carta mantiene sus propios atributos, pasiva y
activa.

Las cartas especiales no están garantizadas: el 1 % decide si el Prisma existe
en ese mazo y, si sale, ocupa una posición aleatoria entre las 20.

### Habilidades

**Pasivas:** bonus por tirada, ventaja contra elemento, dado mínimo contra
elemento, penalización al próximo dado, intocable mientras tenga aliadas,
bonus al contraataque, reducción de daño, regeneración, furia por vida baja y
robo de vida.

**Activas CD 3:** curar aliado o a sí misma, buff/debuff de ATQ, daño directo a
una carta, bloqueo, bloqueo total y repetición del dado.

---

## Modo online

### Flujo

1. En la home, el bloque **Jugar online** es el principal: nombre, crear sala o
   unirse con código.
2. Comparte el código `ELM-XXX` con el segundo jugador.
3. Al entrar el segundo, el servidor crea la partida y reparte.
4. Ambos preparan a la vez desde sus dispositivos.
5. Al confirmar los dos, se revela; si hay empate de Valoración, el servidor
   tira el `d6` automáticamente.
6. Los turnos alternan con los mismos prompts y animaciones en ambos clientes.
7. Al terminar, la revancha se activa cuando votan los dos.

### Privacidad y autoridad

- El servidor ejecuta el motor, tira los dados y baraja.
- Cada jugador recibe una vista saneada:
  - Su mesa completa; la rival oculta hasta la revelación.
  - El mazo activo solo como contador.
- Solo el jugador del turno puede atacar, cambiar cartas o usar una activa.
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

- Generación determinista por semilla y distribución de vida/ATQ.
- Carta especial, pasivas y activas CD 3.
- Preparación, cambio inicial, revelación, iniciativa y desempate.
- Turnos alternos, cambio de 1-3 cartas y agotamiento tras atacar.
- Muerte, pérdida de 1 vida y reemplazo inmediato.
- Tablas de daño, contraataques, bloqueos y reducción.
- Pasivas nuevas (regeneración, robo de vida, intocable, furia).
- Fin de partida y empate.
- Simulación de partidas completas aleatorias sin bloqueos.

Cobertura de la interfaz:

- Constructor puro de `BattleFx`: acierto, fallo, bloqueo y contraataque.
- Estado diferido del servicio y cancelación de la animación.
- Apertura, giro y cierre de la ficha de carta.
- Duelo ambiental de la home.
- Componente raíz.

Cobertura del backend:

- Códigos de sala, unión, límite de dos jugadores y normalización.
- Tokens, reconexión y limpieza por inactividad.
- Integración Socket.IO: preparar, revelar, ocultar el campo rival, rechazar
  acciones fuera de turno, cambiar cartas, atacar y reconectar.
- Validación de payloads, bloqueo durante animaciones y revancha por votación.
