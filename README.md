# Elemental Cards

Duelo táctico 1v1 de cartas elementales con **cartas generadas al azar**. Juega
contra el **Bot Sistema** en solitario, comparte el dispositivo en **Modo DEV**
(*pass-and-play*) o juega **online por salas** desde navegadores distintos, con el
servidor como autoridad de reglas, dados y barajados.

Este repositorio contiene el **MVP local y online** completo: motor de reglas
puro, generador de cartas, tests, aplicación Angular con PWA, servidor
Node/Socket.IO y Docker listo para desplegar.

---

## Estado actual

- Motor determinista en TypeScript, sin dependencias de Angular ni Node.
- **Generación aleatoria de mazos**: vida 5-10, ATQ 2-7, VAL 1-5, pasivas y
  activas CD 3.
- **Carta especial Prisma Arcoíris** con un 1 % de probabilidad por mazo.
- **Fusiones**: Fuego → **Magma**, Gravedad → **Galaxia**, Hielo → **Permafrost**,
  Viento → **Tornado**, Rayo → **Tormenta**, Agua → **Tsunami** y Oscuridad → **La
  Muerte**. Todas con 11 VID, ATQ alto, pasiva heredada y ataque dividido entre dos
  rivales.
- **Modo tablero sin rondas**: 3 cartas en mesa, 10 puntos de vida y turnos
  alternos.
- **Cambios con daño retenido**: la carta que sale conserva su daño y penaliza a
  la entrante; animaciones de vida, explosión y reemplazo.
- **Temporizador de turno**: 30 s para decidir, pausa al tirar el dado y modo
  crítico de 15 s con ondas de sonido cuando ambos jugadores están a 5 o menos.
- Suite de tests del motor e IA, Angular y backend.
- **Menú Superadmin** de pruebas: triple clic en «Turno» para vida 4/4, eliminar
  cartas, forzar el Prisma Arcoíris, cambiar por un elemento elegido o hacer
  perder a un jugador.
- Angular 22 standalone + Signals + Tailwind CSS 4.
- **Modo Bot** en solitario con cuatro dificultades (Fácil, Normal, Difícil y
  Experto), IA determinista y búsqueda sobre el motor real.
- **Modo DEV** para pass-and-play y pruebas, con el menú Superadmin.
- **Modo online por salas** `ELM-XXX`, servidor autoritativo y vistas saneadas.
- Reconexión por token, revancha por votación y desempate de iniciativa
  automático.
- Tablero responsive, dado 3D con salto y rebotes, historial de combate y tabla
  de daño.
- Ficha de carta con giro 3D y información completa (pasiva, activa, tabla de
  daño, CD).
- Ataques y contraataques con un efecto propio por elemento (flecha de fuego,
  ola, luz, masa oscura, ondas de gravedad, nube, roca, hielo y arcoíris), con
  acierto/fallo y bloqueo.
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

### Panel de administración y ajustes del servidor

El backend sirve un panel de administración en **`/admin`** para consultar y
gestionar usuarios, avatares, progreso de historia, salas activas y métricas del
servidor.

Variables de entorno:

- `ADMIN_USERNAME` (por defecto `admin`) y `ADMIN_PASSWORD`: credenciales del
  panel. Si `ADMIN_PASSWORD` no está definida, `/admin` queda deshabilitado.
- `MAX_ROOMS` (por defecto `20`): máximo inicial de salas activas simultáneas.
- `MAINTENANCE_MODE` (`true`/`false`, por defecto `false`): mantenimiento inicial.
  En mantenimiento se bloquean crear sala, unirse, iniciar y la revancha; las
  partidas ya en curso continúan.

El límite de salas y el modo mantenimiento se pueden cambiar en caliente desde
`/admin`; los valores se guardan en `<DATA_DIR>/settings.json` y prevalecen tras
reiniciar. Las salas en espera o en partida ocupan cupo; las terminadas lo
liberan. El frontend del juego muestra avisos de mantenimiento o de salas
completas en Inicio y en el lobby online.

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
│   │   ├── ai/
│   │   │   ├── legal-actions.ts # acciones legales del bot
│   │   │   ├── evaluate.ts      # valoración de estado y cartas
│   │   │   ├── search.ts        # expectimax con dados y defensa
│   │   │   ├── mulligan.ts      # cambio inicial del bot
│   │   │   └── policy.ts        # decisión determinista por dificultad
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

- **Cambiar cartas**: seleccionas 1-3 cartas de tu mesa, vuelven al mazo con el
  daño que tengan y robas la misma cantidad.
- **Atacar**: seleccionas una carta lista y un objetivo rival. La carta atacante
  tira `d6`, aplica su tabla de daño y queda **agotada** durante el turno del
  rival y durante tu siguiente turno. Se reactiva en tu turno posterior.

Las habilidades activas de soporte son gratuitas, pero solo puedes usar **una
por turno**. Las defensivas se ofrecen al ser atacada.

### Tiempo

- Cada turno tiene **30 segundos** para decidir.
- El reloj corre mientras eliges atacante, objetivo, cambio o habilidad.
- Se **detiene en el momento en que se tira el dado de ataque** y no vuelve a
  correr hasta el turno del rival.
- Si se agota antes de tirar, el turno termina y un ataque declarado sin tirada
  se cancela.
- Cuando **ambos jugadores tienen 5 o menos de vida**, el límite baja a
  **15 segundos** y aparecen barras de ondas de sonido en los bordes superior e
  inferior. La mecánica no se activa si solo uno está a 5 o menos.
- Online: el servidor cierra el turno aunque el jugador esté desconectado.

### Selección y objetivo

- Para atacar: tocá una carta propia, después una rival y confirmá con
  **Confirmar ataque**.
- La carta atacante muestra el badge **ATACANTE**; la rival, **OBJETIVO**, y una
  flecha une ambas cartas.
- Al cambiar cartas, las seleccionadas muestran el badge **CAMBIO**.
- En online, el rival ve en vivo el atacante, el objetivo y las cartas marcadas
  para cambio. Es información efímera: no se guarda en el estado de la partida.

### Cambio y daño retenido

- La carta que sale conserva su daño en el mazo. Si sale a 4/7, vuelve con 4.
- La carta que entra recibe una penalización igual al daño perdido por la que
  salió. Si la que sale perdió 3, la entrante pierde 3.
- Los cambios se emparejan **1 a 1 en orden de selección**.
- El daño propio de la entrante se acumula con la penalización.
- Si la entrante queda a 0 o menos, se destruye, el jugador pierde **1 vida** y
  entra otra carta sin penalización.
- La que muere por penalización vuelve al mazo con la vida que tenía antes de la
  penalización.
- Las muertes en combate sí curan la carta al volver al mazo.
- La penalización se anima con un `-N` y la vida bajando; si la carta muere,
  muestra su cara, explota y luego entra el reemplazo.

### Muerte y reemplazo

- Cuando una carta llega a 0 de VID, su dueño pierde **1 punto de vida**.
- La carta eliminada vuelve al mazo con la vida restaurada y se roba un
  **reemplazo inmediato**. El reemplazo conserva el daño retenido que ya tuviera.
- La eliminación muestra una explosión, el `-1` de vida y después la aparición
  del reemplazo.
- No hay daño excedente ni daño directo a la vida del jugador.
- La partida termina cuando un jugador llega a **0 de vida**.

### Combate

- Tabla de daño: `d6 = 1` → 50 %; 2 → 60 %; 3 → 75 %; 4 → 90 %; 5 → 100 %;
  6 → 100 % del ATQ **+ 1**. El resultado se redondea al entero más cercano y
  nunca baja de 1 en los resultados 1-5.
- CA = `ceil(ATQ efectivo / 2)`.
- Si el defensor sobrevive, contraataca con `d6`: 4, 5 o 6 aplican su CA.
- Las pasivas y activas se resuelven en `shared/src/engine/combat-resolver.ts`.

### Fusión

- Si el jugador activo tiene **dos cartas normales del mismo elemento
  fusionable** (Fuego, Gravedad, Hielo, Viento, Rayo, Agua, Oscuridad, Luz o
  Tierra), puede seleccionar una y después la otra para abrir la confirmación de
  fusión.
- La fusión consume ambas cartas, coloca la carta fusionada en el hueco de la
  primera, roba una carta nueva para el otro hueco y **termina el turno**.
- Resultados: **Magma**, **Galaxia**, **Permafrost**, **Tornado**, **Tormenta**,
  **Tsunami**, **La Muerte**, **Arcángel** e **Isla**.
- Todas tienen **11 VID**, ATQ aleatorio entre 2 y 7 con más peso en los valores
  altos, conservan la pasiva normal de la primera carta y añaden su habilidad de
  fusión.
- Ataque dividido: al atacar con una fusionada se puede elegir **un objetivo**
  (ataque normal) o **dos objetivos**. Con dos, se tira un solo d6, el daño se
  reparte `ceil(total / 2)` y `floor(total / 2)`, cada carta aplica su reducción y
  no hay defensa ni contraataque.
- **Magma**: en sus ataques divididos, un objetivo aleatorio recibe el **100 %**
  y el otro el **50 %**.
- **Galaxia**: recibe un **50 % menos** de daño de los ataques, pero los
  contraataques que recibe hacen **×1,5** de daño y su dado favorece los valores
  altos (75 % de probabilidad de 4-6).
- **Permafrost**: congela una carta rival (CD 3); no ataca, no usa habilidades y
  no contraataca durante su próximo turno.
- **Tornado**: defensa CD 3 que refleja el daño del ataque a la carta atacante.
- **Tormenta**: activa CD 3; su siguiente ataque encadena 100 % / 75 % / 50 % a
  las tres cartas rivales.
- **Tsunami**: CD 3; cura 3 de VID a todo el equipo y gasta el turno.
- **La Muerte** drena **1 de VID** a cada carta rival que ataque mientras siga
  viva, después del contraataque y aunque el ataque no vaya dirigido a ella.
- **Arcángel**: Castigo Divino (CD 4) quita el próximo turno al rival y puede
  seguir atacando; hace +50 % a La Muerte y tiene la rivalidad de aura con ella.
- **Isla**: conserva el ataque dividido y puede usar **Colapso** una vez: golpea
  al 100 % a todo el rival, se sacrifica sin quitarte vida y deja una sustituta al
  50 % de VID.
- La animación de fusión dura más de 5 segundos: las cartas orbitan, chocan,
  una explosión cubre la pantalla y aparecen la carta fusionada y la nueva.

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
| Magma / Galaxia / Permafrost / Tornado / Tormenta / Tsunami / La Muerte / Arcángel / Isla | 11 VID, ATQ 2-7 ponderado a 5-7, pasiva heredada + habilidad de fusión |

Los nombres de las cartas normales son exactamente su elemento: **Agua, Fuego,
Luz, Oscuridad, Hielo, Viento, Tierra, Gravedad y Rayo**. Cada mazo garantiza al
menos una carta de cada uno de los 9 elementos; el resto se reparte al azar. Se
permiten nombres repetidos: cada carta mantiene sus propios atributos, pasiva y
activa.

Las cartas especiales no están garantizadas: el 1 % decide si el Prisma existe
en ese mazo y, si sale, ocupa una posición aleatoria entre las 20.

### Habilidades

**Pasivas:** bonus por tirada, ventaja contra elemento, dado mínimo contra
elemento, penalización al próximo dado, bonus al contraataque (incluido
contragolpe), reducción de daño, regeneración, furia por vida baja y robo de
vida.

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

## Herramientas de superadmin

Pensadas para probar la partida sin esperar a que salgan ciertas situaciones.
Hacé **triple clic sobre el texto «Turno N»** de la cabecera del tablero para
abrir el panel.

Acciones disponibles:

- **Poner a ambos a 4 de vida**: activa el modo crítico de 15 s y las ondas.
- **Eliminar carta**: resuelve una muerte real (explosión, −1 de vida, reemplazo).
- **Cambio por elemento**: elegí Agua, Fuego, Luz, Oscuridad, Hielo, Viento,
  Tierra, Gravedad o Rayo y usá **Cambiar** en una carta de la mesa del jugador
  activo. Se aplica el cambio real con su penalización y termina el turno.
- **Preparar fusión**: con el elemento elegido, **Poner 2 en Jugador X** coloca
  dos cartas normales de ese elemento en la mesa sin gastar el turno, para probar
  la fusión inmediatamente.
- **Forzar Arcoíris**: reemplaza al instante una carta de la mesa por el Prisma
  Arcoíris, manteniendo 20 cartas por jugador y sin duplicados.
- **Hacer perder**: deja a un jugador a 0 y muestra el final de partida.

En local se aplican directamente sobre el estado. En online el servidor es la
autoridad: la acción viaja como una acción más y ambos clientes ven el resultado.

Las herramientas están **activas por defecto**, también en online. Para
desactivarlas, arrancá el servidor con `DEBUG_TOOLS=false`; en ese caso el menú
no aparece en las partidas online.

> Son herramientas de prueba: modifican la partida real y no deben usarse en
> torneos ni partidas serias.

---

## Modo Bot

El modo un jugador enfrenta a **Jugador 1** contra **Bot Sistema** en el mismo
dispositivo. Se elige dificultad en la home y la partida arranca tras una
confirmación.

- **Fácil:** heurística simple, sin búsqueda.
- **Normal:** expectimax sobre los seis resultados del dado de ataque.
- **Difícil:** añade la mejor respuesta del rival mediante heurísticas.
- **Experto:** más candidatos y decisiones de defensa ramificadas.

El bot muestra su selección antes de actuar: atacante y objetivo, cartas que va
a cambiar, pareja de fusión o habilidad activa. La selección es solo visual,
dura 1,2 s y no forma parte del estado de la partida.

La IA es **100 % determinista**: mismo estado y dificultad producen la misma
jugada, sin llamadas a APIs externas. El bot no lee los mazos ocultos; las
acciones que roban cartas (cambio y fusión) se valoran con la distribución
conocida de generación. El temporizador de 30 s solo aplica al humano y el
Superadmin sigue disponible para depurar.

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
- `DEBUG_TOOLS=false` desactiva el menú Superadmin online (activo por defecto).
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
- Daño retenido en el mazo, penalización de la entrante, emparejamiento y
  muerte por penalización con -1 de vida y reemplazo libre.
- Cierre de turno por tiempo, cancelación de ataque declarado y duración 30/15 s.
- Herramientas de superadmin: vida 4/4, muerte forzada, arcoíris sin duplicados,
  preparación de dos cartas para fusionar,
  cambio controlado por elemento y derrota inmediata.
- Muerte, pérdida de 1 vida y reemplazo inmediato.
- Fusiones de Fuego, Gravedad, Hielo, Viento, Rayo, Agua y Oscuridad, robo de
  reemplazo y fin de turno.
- Habilidad de Galaxia: reducción del 50 % en ataques, contraataque ×1,5 y dado sesgado.
- Aura de La Muerte: drena 1 de VID a las cartas rivales que atacan.
- Magma: reparto 100/50 aleatorio.
- Permafrost: congelación, bloqueo de ataque/habilidades/contraataque y descongelación.
- Tornado: reflejo del daño al atacante.
- Tormenta: cadena 100/75/50.
- Tsunami: curación de equipo y fin de turno.
- Isla: Colapso, sacrificio sin coste de vida y sustituta al 50 %.
- Ataque dividido: un d6, reparto `ceil/floor`, sin contraataque.
- Tablas de daño, contraataques, bloqueos y reducción.
- Pasivas nuevas (regeneración, robo de vida, contragolpe, furia).
- Fin de partida y empate.
- Simulación de partidas completas aleatorias sin bloqueos.

Cobertura de la interfaz:

- Constructor puro de `BattleFx`: acierto, fallo, bloqueo y contraataque.
- Efectos por elemento: montaje, orientación, impacto y fallo.
- Planificación de animaciones de penalización, explosión y aparición.
- Temporizador: cuenta regresiva, pausa y modo crítico con ondas de sonido.
- Dado 3D: giro, valor oculto durante el vuelo, aterrizaje y caras correctas.
- Menú Superadmin: listado de cartas, acciones y estado cerrado.
- Fusión: modal de confirmación, overlay de 5+ segundos y sprite Nv.2.
- Ataque dividido: selección de dos objetivos y confirmación.
- Estado diferido del servicio y cancelación de la animación.
- Apertura, giro y cierre de la ficha de carta.
- Duelo ambiental de la home.
- Componente raíz.

Cobertura del backend:

- Códigos de sala, unión, límite de dos jugadores y normalización.
- Tokens, reconexión y limpieza por inactividad.
- Integración Socket.IO: preparar, revelar, ocultar el campo rival, rechazar
  acciones fuera de turno, cambiar cartas, atacar y reconectar.
- Validación de payloads, bloqueo durante animaciones de ataque, penalización y
  muerte, timeout autoritativo del turno y revancha por votación.
- Fusión autoritativa con bloqueo de 6 s para la animación.
- Acciones de superadmin autoritativas y bandera `DEBUG_TOOLS`.
