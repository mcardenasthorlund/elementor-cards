# Especificación Técnica de Implementación: Elemental Cards

Este documento define la arquitectura, el stack tecnológico, los modelos de datos, el flujo de estados y los requisitos de implementación para construir la aplicación web, PWA y móvil de **Elemental Cards**.

> **Nota de versión:** este documento conserva la especificación original. El MVP actual usa el **modo tablero sin rondas**, mazos de 20 cartas aleatorias, 10 puntos de vida y carta especial arcoíris. La fuente de verdad vigente es `README.md`.

> **Nota sobre las reglas de negocio:** Las reglas detalladas de combate, tiradas de dado, contraataques, enfriamientos (`CD 3`) y el catálogo de las 20 cartas elementales se encuentran en el documento `reglamento_elemental_cards.md`. El agente de código debe implementar exactamente dicha lógica sin alterar sus fórmulas ni valores.

---

## 1. Stack Tecnológico Obligatorio

* **Frontend:**
  * **Framework:** Angular (última versión estable con componentes *standalone* y *Signals* para gestión reactiva del estado de UI).
  * **Lenguaje:** TypeScript (modo estricto `strict: true`).
  * **Estilos y Animaciones:** Tailwind CSS + CSS Animations / Angular Animations (diseño *mobile-first* y *responsive*).
  * **PWA:** `@angular/pwa` (`manifest.webmanifest` y *Service Worker* configurados desde el inicio).
  * **Empaquetado Móvil (Fase posterior):** Capacitor (`@capacitor/core`, `@capacitor/android`) apuntando a la salida de build de Angular (`dist/.../browser`).
* **Backend (Modo Online):**
  * **Entorno:** Node.js + TypeScript.
  * **Comunicación en tiempo real:** Socket.IO (o `ws`) sobre servidor HTTP (Express o Fastify).
  * **Persistencia:** Estado de salas activas en memoria con expiración automática tras inactividad (opcionalmente extensible a Redis).
* **Arquitectura Monorepo / Código Compartido:**
  * Estructura dividida en `/shared` (tipos, catálogo de cartas y motor puro de reglas), `/frontend` (app Angular) y `/backend` (servidor Node.js).

---

## 2. Estructura de Carpetas Recomendada

```text
elemental-cards/
├── shared/                        # Código TypeScript compartido entre Angular y Node.js
│   ├── models/
│   │   ├── card.model.ts          # Interfaces Card, ElementType, DiceDamageTable, CooldownState
│   │   ├── game-state.model.ts    # GameState, PlayerState, TurnPhase, CombatLogEntry
│   │   └── socket-events.model.ts # Contratos de eventos ClientToServer y ServerToClient
│   ├── data/
│   │   └── cards.catalog.ts       # Definición exacta de las 20 cartas elementales
│   └── engine/
│       ├── game-engine.ts         # Funciones puras: inicio, cambio de cartas, despliegue, iniciativa
│       ├── combat-resolver.ts     # Resolución de d6, porcentajes, habilidades, bloqueos y CA
│       └── deck-manager.ts        # Robo, mazo activo, mazo de usadas, reciclaje y descuento CD 3
├── backend/                       # Servidor Node.js para partidas online
│   ├── src/
│   │   ├── server.ts              # Inicialización Express + Socket.IO
│   │   ├── room-manager.ts        # Creación/unión por código de sala, tokens de reconexión
│   │   └── match-controller.ts    # Orquestación autoritativa de cada sala usando /shared/engine
│   └── package.json
└── frontend/                      # Aplicación Angular (Web + PWA + Capacitor)
    ├── src/
    │   ├── app/
    │   │   ├── core/
    │   │   │   ├── services/
    │   │   │   │   ├── local-game.service.ts   # Controlador modo local (pass-and-play)
    │   │   │   │   ├── online-game.service.ts  # Cliente Socket.IO y sincronización de sala
    │   │   │   │   └── sound-haptics.service.ts# Feedback opcional (vibración Capacitor / audio)
    │   │   ├── features/
    │   │   │   ├── home/                       # Selección de modo: Local vs Online (Crear/Unirse)
    │   │   │   ├── lobby/                      # Sala de espera con código compartible y copia rápida
    │   │   │   ├── game-board/                 # Tablero principal, manos, zona de despliegue, dado
    │   │   │   └── privacy-screen/             # Pantalla negra intermedia para modo local
    │   │   └── shared/
    │   │       └── components/
    │   │           ├── elemental-card/         # Componente visual de carta (anverso, reverso, CD)
    │   │           ├── dice-roller/            # Animación y resultado del dado d6
    │   │           └── combat-log/             # Historial legible de ataques, dados y bloqueos
    ├── angular.json
    ├── capacitor.config.ts
    └── package.json
```

---

## 3. Reglas Críticas del Motor de Juego (`/shared/engine`)

El motor debe implementarse como una máquina de estados determinista (recibiendo el generador de números aleatorios o resultado `d6` como parámetro para facilitar *unit tests*):

1. **Gestión de Mazos y Enfriamiento (`CD 3`):**
   * Cada jugador inicia con **30 de vida** y un mazo de **20 cartas** barajado.
   * Cada instancia de carta en partida tiene un `instanceId` único, `currentHp`, `maxHp` y `cooldownRemaining` (`0` = disponible).
   * Cuando se activa una habilidad con enfriamiento, `cooldownRemaining` pasa a `3`.
   * Al final de la ronda, todas las cartas jugadas pasan al **Mazo de Usadas** con su `currentHp` restaurada, **sin decrementar** su `cooldownRemaining` mientras estén allí.
   * Cuando el **Mazo Activo** se queda sin cartas y se baraja el **Mazo de Usadas** para regenerarlo, al final de cada ronda completa todas las cartas que residan en el Mazo Activo con `cooldownRemaining > 0` reducen su contador en `1`.
2. **Fase de Robo y Cambio:**
   * Se roba hasta tener `3` cartas en mano.
   * El jugador puede seleccionar `0, 1, 2 o 3` cartas para cambiar: se devuelven al Mazo Activo, se baraja y se roba la misma cantidad. Tras el cambio, el jugador despliega cartas en esa misma ronda.
3. **Despliegue Oculto e Iniciativa:**
   * Cada jugador selecciona `1, 2 o 3` cartas de su mano para colocarlas boca abajo.
   * Al revelarse ambas selecciones, se suma la `Valoración (Val)` de cada bando.
   * **Quien tenga menor suma total ataca primero.** En caso de empate, se resuelve con `1d6` (par = Jugador 1, impar = Jugador 2).
4. **Combate Alterno y Dado (`d6`):**
   * Los ataques se alternan **de 1 en 1** entre jugadores empezando por el ganador de la iniciativa.
   * Cada carta en mesa solo puede realizar **1 ataque por ronda** (si muere antes de su turno alterno, pierde su ataque). Si a un jugador no le quedan cartas por actuar, el rival ejecuta sus ataques restantes secuencialmente.
   * **Escala de daño por `d6`:** `1 = 0%`, `2 = 20%`, `3 = 40%`, `4 = 60%`, `5 = 80%`, `6 = 100%` (usar la tabla exacta precalculada de cada carta).
   * **Contraataque (`CA`):** Si la carta defensora sobrevive (`currentHp > 0`), lanza `1d6`; con `4, 5 o 6` inflige su daño fijo de contraataque (`50%` del `ATQ` base redondeado hacia arriba).
   * **Daño excedente:** Si una carta cae (`currentHp <= 0`), el daño que supere su vida restante se resta de la vida general del jugador defensor (salvo que una habilidad de bloqueo o efecto de carta lo impida).

---

## 4. Especificación de los Dos Modos de Juego

### Modo 1: Local en el Mismo Dispositivo (*Pass-and-Play*)
* **Objetivo:** Permitir jugar a dos personas en un solo móvil o navegador sin que se vean las cartas ni la selección oculta del rival.
* **Flujo de transición con Pantalla en Negro:**
  1. Turno de preparación/despliegue del **Jugador 1**: ve su mano, cambia cartas si quiere, elige `1-3` cartas boca abajo y pulsa *"Confirmar jugada"*.
  2. Inmediatamente se activa **`PrivacyScreenComponent`**: pantalla completamente negra/oscura (sin mostrar tablero ni mano en segundo plano) con un mensaje claro: *"Turno del Jugador 2 — Pasa el dispositivo y pulsa para continuar"*.
  3. Al pulsar, el **Jugador 2** realiza su robo/cambio y despliegue boca abajo.
  4. Al confirmar el Jugador 2, se revelan ambas zonas y comienza la **Fase de Combate Alterno** (aquí ambos jugadores ven el tablero compartido mientras alternan ataques y tiradas de dado).
  5. En el combate alterno, si un jugador tiene una habilidad defensiva activable, mostrar un aviso/botón claro antes de aplicar el daño.

### Modo 2: Online Multijugador por Salas con Código
* **Flujo de Sala:**
  * **Crear sala:** El servidor genera un código único corto y legible de 6 caracteres sin ambigüedad (ej. `ELM-49K`, evitando `0/O` e `1/I`) y devuelve un `playerToken` almacenado en `localStorage`.
  * **Unirse a sala:** El segundo jugador introduce el código y recibe su `playerToken`. Cuando ambos están conectados, la sala pasa a estado `IN_PROGRESS`.
* **Regla de Seguridad y Privacidad (Anti-trampas):**
  * El servidor es **autoritativo**: todas las tiradas de dado (`d6`), barajados y cálculos de daño se ejecutan exclusivamente en Node.js.
  * Durante la fase de despliegue, el servidor **nunca envía al cliente los IDs ni datos de las cartas elegidas por el rival**; solo envía `opponentDeployedCount: number` (cartas boca abajo). Solo al entrar en `REVEAL_PHASE` se emite el detalle completo.
* **Reconexión:**
  * Si un cliente pierde conexión WebSocket, al reconectar envía `{ roomCode, playerToken }` y el servidor le reenvía el estado sanitizado actual de su partida.

---

## 5. Requisitos de UI/UX, PWA y Preparación Capacitor

1. **Diseño *Mobile-First* y *Responsive*:**
   * Layout pensado para pantalla vertical (`360x800px` en adelante) sin *scroll* horizontal y adaptado a escritorio centrado (`max-width` tipo tablero).
   * En las cartas en mano/mesa, mostrar de forma compacta: **Elemento (color e icono)**, **Nombre**, **Val**, **VID actual/máxima**, **ATQ/CA** y un indicador visual claro de **CD** (`CD: 3`, `CD: 2`, `CD: 1` o `Lista`).
   * Incluir un modal o panel desplegable de consulta rápida con la **tabla de daño por dado `[1..6]`** y el **historial de combate** de la ronda.
2. **Animaciones:**
   * Giro de cartas (`rotateY`) en la fase de revelación.
   * Animación visual de lanzamiento de dado `d6` mostrando el número obtenido y el daño resultante.
   * Feedback visual de daño (sacudida breve + número flotante rojo), bloqueo (escudo) y curación (verde).
3. **Configuración PWA y Capacitor:**
   * Configurar `manifest.webmanifest` con `display: "standalone"`, orientación `portrait` y iconos en múltiples resoluciones.
   * Evitar dependencias exclusivas de APIs web que fallen en WebView Android; usar rutas relativas en Angular y probar el empaquetado con `npx cap sync android`.

---

## 6. Plan de Implementación Sugerido para el Agente

1. **Fase 1 (Núcleo y Tests):** Crear `/shared` con los modelos, las 20 cartas elementales y el motor puro (`game-engine`, `combat-resolver`, `deck-manager`) acompañado de pruebas unitarias para cada mecánica (empates de iniciativa, porcentajes de dado, contraataques, daño excedente y ciclo de `CD 3`).
2. **Fase 2 (UI Angular + Modo Local):** Implementar los componentes de carta, dado, tablero y pantalla negra de privacidad conectándolos a `LocalGameService` para tener el juego 100% jugable en un dispositivo.
3. **Fase 3 (Servidor Node.js + Modo Online):** Implementar `room-manager` y `match-controller` con Socket.IO reutilizando `/shared/engine`, y conectar `OnlineGameService` con soporte de creación de sala por código y reconexión.
4. **Fase 4 (Pulido PWA + Capacitor):** Añadir animaciones, efectos de sonido/vibración opcionales, configuración PWA (`@angular/pwa`) y generación del proyecto Android con Capacitor.