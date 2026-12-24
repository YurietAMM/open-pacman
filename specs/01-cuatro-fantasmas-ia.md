# SPEC 01 — Cuatro fantasmas con IA diferenciada

> **Estado:** Implementado
> **Depende de:** Ninguna
> **Fecha:** 2026-12-21
> **Objetivo:** Incorporar los 4 fantasmas clásicos de Pac-Man con salida escalonada del pen y personalidades de IA diferenciadas en un módulo dedicado, incluyendo persecución agresiva por camino más corto (BFS) para el fantasma rojo.

## Alcance

**Dentro:**

- Cuatro fantasmas activos en la partida con identidad y color fijo: rojo (`blinky`, `#ff0000`), naranja (`clyde`, `#ffb852`), cian (`inky`, `#00ffff`) y rosa (`pinky`, `#ffb8ff`).
- Salida escalonada del pen medida en tiempo real (`dt` acotado a un máximo de 50 ms desde `src/js/main.js`): rojo a los 1.5 s, naranja a los 6 s, cian a los 12 s y rosa a los 18 s de iniciada la partida.
- Rebote vertical suave dentro del pen (filas 13 a 15) mientras cada fantasma espera su turno de salida.
- Salida determinista por la puerta del pen (fila 12, columnas 13 y 14) hasta alcanzar la fila 11 alineado.
- Bloqueo de la puerta del pen (tile `3`) para fantasmas que ya están activos, impidiendo que vuelvan a entrar.
- Reinicio de posiciones dentro del pen, estado `waiting` y temporizador global `elapsedMs` desde cero cuando Pac-Man pierde una vida.
- Nuevo módulo puro `src/js/ghosts.js` (sin DOM), cargado en `src/index.html` entre `src/js/maze.js` y `src/js/game.js`, exportando sus funciones en `window`.
- IA diferenciada evaluada en cada celda alineada, manteniendo `GHOST_SPEED = 0.1` (1/10 celda/frame), soporte de túnel en `TUNNEL_ROW` (fila 14) y regla clásica de no girar 180° (salvo callejón sin salida):
  - **Rojo (`blinky`):** búsqueda de camino más corto real (BFS sobre `game.grid`) hacia la celda actual de Pac-Man.
  - **Rosa (`pinky`):** apunta 4 celdas por delante de la dirección actual de Pac-Man.
  - **Cian (`inky`):** toma un pivote 2 celdas por delante de Pac-Man y proyecta el doble del vector desde el fantasma rojo (`2 * pivote - blinky`).
  - **Naranja (`clyde`):** persigue la celda de Pac-Man si la distancia euclidiana es mayor a 8 celdas; si es menor o igual a 8 celdas, apunta a su esquina inferior izquierda `(1, 29)`.

**Fuera de alcance (para futuras specs):**

- Power pellets, modo asustado (`frightened`) y comer fantasmas.
- Ciclo global alternado Scatter / Chase.
- Niveles progresivos, aceleración "Cruise Elroy" o velocidades distintas por fantasma.
- Audio y efectos de sonido.
- Cambios en el HUD, nombres o leyendas de los fantasmas en pantalla, o rasgos visuales extra (cejas, animaciones de ojos distintas, etc.).

## Modelo de datos

En `src/js/maze.js` se añade `PEN_BOUNDS` y se actualiza `GHOST_STARTS` (se exportan en `window`):

```js
const PEN_BOUNDS = {
  topY: 13,
  bottomY: 15,
  exitCols: [ 13, 14 ],
  outsideY: 11,
};

const GHOST_STARTS = [
  { id: 'blinky', x: 13, y: 14, dir: 'up',   color: '#ff0000', releaseMs: 1500  },
  { id: 'clyde',  x: 14, y: 14, dir: 'down', color: '#ffb852', releaseMs: 6000  },
  { id: 'inky',   x: 12, y: 14, dir: 'up',   color: '#00ffff', releaseMs: 12000 },
  { id: 'pinky',  x: 15, y: 14, dir: 'down', color: '#ffb8ff', releaseMs: 18000 },
];
```

En `src/js/game.js` se amplía el estado devuelto por `createGame()`:

```js
// Campos añadidos en game
elapsedMs: 0,

// Estructura de cada elemento en game.ghosts
{
  id: 'blinky',       // 'blinky' | 'clyde' | 'inky' | 'pinky'
  x: 13,
  y: 14,
  dir: 'up',          // 'left' | 'right' | 'up' | 'down'
  speed: GHOST_SPEED, // 0.1
  color: '#ff0000',
  releaseMs: 1500,
  penState: 'waiting', // 'waiting' | 'exiting' | 'active'
}
```

Contratos de funciones:

- `src/js/game.js`: `update( game, dt = 1000 / 60 )` acumula `dt` en `game.elapsedMs` mientras `game.state === 'playing'`.
- `src/js/ghosts.js`: exporta en `window` las funciones puras `stepGhostState( game, ghost )` y `decideGhost( game, ghost, helpers )`, sin tocar el DOM.
- `helpers` recibe las utilidades de movimiento desde `game.js` (`DIRS`, `OPPOSITE`, `canMove`) para no duplicar la lógica de muros ni del túnel.

Convenciones:

- `MAZE` permanece inmutable; toda lectura de celdas ocurre sobre `game.grid`.
- Prioridad determinista de desempate entre direcciones: `['up', 'left', 'down', 'right']`.
- Esquina de retirada de `clyde`: `{ x: 1, y: 29 }`.
- En `src/js/main.js`, el delta de tiempo se acota con `Math.min( rawDt, 50 )` para evitar saltos tras cambiar de pestaña.
- Coordenadas en celdas con origen arriba-izquierda; velocidades alineadas a `1/N` (`GHOST_SPEED = 0.1`, tolerancia `1e-3`).

## Plan de implementación

1. Actualizar `GHOST_STARTS` y añadir `PEN_BOUNDS` (exportado en `window`) en `src/js/maze.js`; actualizar `draw` en `src/js/render.js` para pintar cada fantasma con `g.color` en lugar del arreglo posicional `GHOST_COLORS`.
2. Crear `src/js/ghosts.js` con la máquina de estados del pen (`waiting` con rebote vertical entre `PEN_BOUNDS.topY` y `PEN_BOUNDS.bottomY`, `exiting` alineando hacia `PEN_BOUNDS.exitCols` y subiendo hasta `PEN_BOUNDS.outsideY`, y paso a `active`), y añadir `<script src="js/ghosts.js"></script>` en `src/index.html` entre `maze.js` y `game.js`.
3. Integrar `game.elapsedMs`, `penState`, el bloqueo de la puerta (tile `3`) para fantasmas en estado `active` y el reinicio completo de posiciones/estados/temporizador en `src/js/game.js`; pasar `dt` acotado a un máximo de 50 ms desde `src/js/main.js` hacia `update( game, dt )`.
4. Implementar en `src/js/ghosts.js` la elección de celda objetivo y giro sin 180° (con desempate `['up', 'left', 'down', 'right']`) para `pinky`, `inky` y `clyde`.
5. Implementar en `src/js/ghosts.js` la búsqueda de camino más corto por BFS sobre `game.grid` para `blinky`, contemplando el túnel de `TUNNEL_ROW`, la puerta bloqueada y la restricción de no girar 180° en el primer paso (salvo callejón sin salida).
6. Conectar `stepGhostState` y `decideGhost` desde `moveGhost` en `src/js/game.js` y eliminar la lógica anterior de `hunter` / `random`.

## Criterios de aceptación

- [ ] Al abrir `src/index.html` (o servir `src/`), la consola no muestra errores ni advertencias.
- [ ] Al iniciar una partida aparecen exactamente 4 fantasmas dentro del pen con sus colores correctos: rojo (`#ff0000`), naranja (`#ffb852`), cian (`#00ffff`) y rosa (`#ffb8ff`).
- [ ] Antes de cumplir su tiempo de salida, cada fantasma rebota verticalmente dentro del pen entre las filas 13 y 15 sin atravesar las paredes ni la puerta.
- [ ] El fantasma rojo sale del pen a los 1.5 s de iniciar la partida, atravesando la puerta y llegando a la fila 11.
- [ ] El fantasma naranja sale del pen a los 6 s de iniciar la partida.
- [ ] El fantasma cian sale del pen a los 12 s de iniciar la partida.
- [ ] El fantasma rosa sale del pen a los 18 s de iniciar la partida.
- [ ] Una vez que un fantasma alcanza el estado `active`, no vuelve a atravesar la puerta del pen (tile `3`).
- [ ] El fantasma rojo (`blinky`) elige en cada cruce la dirección del camino más corto real (BFS) hacia Pac-Man, sin dar media vuelta de 180° salvo en un callejón sin salida.
- [ ] El fantasma rosa (`pinky`) apunta 4 celdas por delante de la dirección de Pac-Man, el cian (`inky`) usa el pivote 2 celdas delante reflejado respecto al rojo, y el naranja (`clyde`) persigue si está a más de 8 celdas y se dirige hacia `(1, 29)` si está a 8 o menos.
- [ ] Todos los fantasmas mantienen la velocidad `GHOST_SPEED = 0.1` y cruzan el túnel de la fila 14 sin atascarse ni salirse del tablero.
- [ ] Al colisionar con Pac-Man con vidas restantes (`lives > 0`), los 4 fantasmas vuelven al pen en estado `waiting`, `game.elapsedMs` se reinicia a `0` y vuelven a salir en 1.5 s, 6 s, 12 s y 18 s.
- [ ] Cambiar de pestaña y regresar no hace que los fantasmas salgan antes de tiempo por un `dt` desproporcionado (gracias al tope de 50 ms).
- [ ] `MAZE` nunca se muta y `src/js/ghosts.js` no referencia el DOM.

## Decisiones tomadas y descartadas

- **Sí:** los 4 fantasmas clásicos (`blinky`, `pinky`, `inky`, `clyde`). Es el estándar reconocible de Pac-Man y da variedad real de comportamiento.
- **No:** variantes genéricas (patrullero de esquinas o fantasma puramente aleatorio). Ofrecen menos identidad y no aprovechan el trabajo en equipo entre fantasmas.
- **Sí:** BFS sobre `game.grid` para `blinky` manteniendo `GHOST_SPEED = 0.1`. Lo hace notablemente más agresivo e inteligente en laberintos con muros sin romper la alineación de celdas ni hacer el juego injusto.
- **No:** darle mayor velocidad a `blinky` o acelerar por dots restantes (Cruise Elroy). Queda fuera de esta spec para no complicar el balance ni la alineación de velocidades.
- **Sí:** respetar la regla clásica de no girar 180° en `blinky` (salvo callejón sin salida). Mantiene una persecución agresiva pero esquivable y fiel al arcade.
- **No:** permitir giros de 180° libres a `blinky`. Podría encerrar al jugador sin escapatoria y generar oscilaciones.
- **Sí:** salida escalonada exacta (1.5 s, 6 s, 12 s, 18 s) con rebote vertical dentro del pen. Da vida al pen y escalona la presión desde el inicio.
- **Sí:** medir los tiempos con `dt` real acotado a 50 ms desde `src/js/main.js`. Garantiza que 1.5 s, 6 s, 12 s y 18 s se cumplan igual en monitores de 60 Hz, 120 Hz o 144 Hz.
- **No:** contar frames fijos asumiendo 60 FPS. En monitores con mayor tasa de refresco los fantasmas saldrían antes de tiempo.
- **Sí:** bloquear la puerta (tile `3`) una vez que el fantasma está `active`, y reiniciar los temporizadores al perder una vida. Evita que deambulen de vuelta al pen y mantiene el ritmo justo tras cada muerte.
- **No:** replicar el bug original de arcade donde `pinky` mirando arriba desplazaba 4 celdas a la izquierda. El objetivo es exactamente 4 celdas en la dirección actual de Pac-Man.
- **Sí:** separar la IA en `src/js/ghosts.js` (cargado entre `maze.js` y `game.js`). Mantiene `game.js` legible y respeta el patrón de globals en `window`.
- **No:** añadir ciclo Scatter/Chase, power pellets ni cambios de HUD en esta spec. Se difieren para mantener el alcance acotado.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Cambio de pestaña provoca un `dt` muy grande y libera varios fantasmas a la vez | Acotar `dt` en `src/js/main.js` con `Math.min( rawDt, 50 )` antes de llamar a `update( game, dt )`. |
| Desalineación de celdas al cambiar de `waiting` a `exiting` o de `exiting` a `active` | Evaluar todas las transiciones de estado solo cuando `aligned( g.x ) && aligned( g.y )` y conservar `GHOST_SPEED = 0.1`. |
| Re-entrada accidental de fantasmas activos al pen | Tratar el tile `3` como pared en `isWall` cuando el fantasma está en `penState === 'active'`. |
| BFS no encuentra camino (o hay empate) por la restricción de no girar 180° | Hacer fallback a la opción válida con menor distancia Manhattan hacia Pac-Man respetando el orden `['up', 'left', 'down', 'right']`. |

## Qué **no** entra en esta spec

- Power pellets, modo asustado y comer fantasmas.
- Ciclo alternado Scatter / Chase.
- Niveles progresivos, aceleración "Cruise Elroy" o velocidades diferentes por fantasma.
- Efectos de sonido o música.
- Cambios en el HUD, nombres en pantalla o rasgos visuales extra en los fantasmas.

Cada uno de esos puntos, si se decide implementar, irá en su propia spec.
