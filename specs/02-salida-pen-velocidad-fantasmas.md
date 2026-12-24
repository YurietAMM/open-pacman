# SPEC 02 — Salida fiable del pen y reducción de velocidad de fantasmas

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-24
> **Objetivo:** Garantizar que cada fantasma abandone el pen de forma determinista y pase a persecución normal sin quedar atrapado mientras los demás continúan su espera, reduciendo la velocidad de los fantasmas en un 10% exacto.

## Alcance

**Dentro:**

- Endurecimiento de la secuencia de salida del pen en `src/js/ghosts.js` para todos los fantasmas al alcanzarse su `releaseMs`:
  - Fantasmas en columnas laterales del pen (`x` fuera de `PEN_BOUNDS.exitCols`) se alinean primero verticalmente a la fila central del pen (`PEN_BOUNDS.centerY = 14`), luego avanzan horizontalmente hasta la columna de salida más cercana (`13` o `14`) y finalmente suben por la puerta (fila `12`) hasta `PEN_BOUNDS.outsideY` (fila `11`).
  - Fantasmas ya ubicados en `PEN_BOUNDS.exitCols` (`13` o `14`) suben directamente por la puerta hasta `PEN_BOUNDS.outsideY` (fila `11`).
  - Al llegar alineados a `PEN_BOUNDS.outsideY` (fila `11`), transicionan inmediatamente a `penState = 'active'` y ejecutan su lógica normal de persecución (`decideGhost`) en ese mismo ciclo sin posibilidad de quedar bloqueados ni re-entrar al pen.
- Mantenimiento independiente de la espera (`penState = 'waiting'`): los fantasmas cuyo `releaseMs` aún no se cumple continúan rebotando verticalmente entre `PEN_BOUNDS.topY` (13) y `PEN_BOUNDS.bottomY` (15) sin verse afectados por la liberación de otros fantasmas.
- Conservación de los tiempos de liberación de SPEC 01 (`blinky` 1.5 s, `clyde` 6 s, `inky` 12 s, `pinky` 18 s) y del reinicio completo (`elapsedMs = 0`, posiciones iniciales y `penState = 'waiting'`) al perder una vida.
- Reducción exacta del 10% en la velocidad de todos los fantasmas en `src/js/game.js`: cambiar `GHOST_SPEED` de `1 / 18` a `1 / 20` (`0.05` celdas/frame, alineado cada 20 frames) en todos los estados (`waiting`, `exiting`, `active`).
- Conservación de `PACMAN_SPEED = 1 / 15` sin cambios.
- Adición de `centerY: 14` en `PEN_BOUNDS` dentro de `src/js/maze.js`.

**Fuera de alcance (para futuras specs):**

- Cambios en los tiempos de liberación de los fantasmas o cola secuencial en la puerta.
- Velocidades diferenciadas por estado del pen o por fantasma individual.
- Cambios en `PACMAN_SPEED` o en el movimiento de Pac-Man.
- Refactorización masiva de nombres de variables existentes en archivos no modificados.
- Cambios visuales, animaciones nuevas o indicadores de estado en `src/js/render.js` o el HUD.
- Power pellets, modo asustado (`frightened`) o ciclo Scatter / Chase.

## Modelo de datos

Se extiende `PEN_BOUNDS` en `src/js/maze.js` añadiendo `centerY` (sin modificar `MAZE` ni `GHOST_STARTS`):

```js
const PEN_BOUNDS = {
  topY: 13,
  centerY: 14,
  bottomY: 15,
  exitCols: [ 13, 14 ],
  outsideY: 11,
};
```

Se actualiza la constante de velocidad de fantasmas en `src/js/game.js`:

```js
const PACMAN_SPEED = 1 / 15; // sin cambios
const GHOST_SPEED = 1 / 20;  // 1/20 celda/frame (-10% exacto respecto a 1/18; alinea cada 20 frames)
```

Contratos y convenciones:

- Se conservan intactos los globals en `window` (`MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `PEN_BOUNDS`, `GHOST_STARTS`, `stepGhostState`, `decideGhost`, `createGame`, `update`, `DIRS`).
- Se reutiliza el modelo de fantasma de SPEC 01 (`penState: 'waiting' | 'exiting' | 'active'`).
- Toda transición de estado y cambio de dirección se evalúa exclusivamente cuando el fantasma está alineado en una celda entera (`aligned( x ) && aligned( y )`, tolerancia `1e-3`).
- `MAZE` permanece inmutable; `src/js/ghosts.js` y `src/js/game.js` siguen siendo módulos puros sin referencias al DOM.
- Los identificadores nuevos añadidos durante la implementación usarán nombres completos y descriptivos conforme a `GEMINI.md`.

## Plan de implementación

1. Añadir `centerY: 14` a `PEN_BOUNDS` en `src/js/maze.js`, manteniendo `MAZE`, `GHOST_STARTS` y los exports en `window` sin cambios.
2. Endurecer `stepGhostState( game, ghost )` en `src/js/ghosts.js` para que en `'exiting'` los fantasmas fuera de `PEN_BOUNDS.exitCols` se centren primero en `PEN_BOUNDS.centerY` (fila 14), luego avancen horizontalmente hacia la columna de salida más cercana (`13` o `14`), suban por la puerta hasta `PEN_BOUNDS.outsideY` (fila 11) y pasen a `'active'` manteniendo intacto el rebote vertical independiente de los fantasmas que siguen en `'waiting'`.
3. Actualizar `GHOST_SPEED` de `1 / 18` a `1 / 20` en `src/js/game.js`, verificar que al pasar a `'active'` en `moveGhost` se ejecuta inmediatamente `decideGhost` con actor `'ghost-active'` (bloqueando el tile `3`) y que `resetPositions` reinicia correctamente estados, direcciones y `elapsedMs`.

## Criterios de aceptación

- [ ] Al abrir `src/index.html` (o servir `src/`), la consola del navegador no muestra errores ni advertencias.
- [ ] Cada fantasma permanece en estado `'waiting'` rebotando verticalmente entre las filas `13` y `15` hasta que `game.elapsedMs >= ghost.releaseMs`, sin verse interrumpido cuando otro fantasma pasa a `'exiting'` o `'active'`.
- [ ] `blinky` (1.5 s) y `clyde` (6 s), ubicados en las columnas de puerta `13` y `14`, suben directamente por la puerta (fila `12`) hasta la fila `11` y pasan a `'active'`.
- [ ] `inky` (12 s, columna `12`) y `pinky` (18 s, columna `15`), al cumplir su tiempo de liberación, se centran primero en la fila `14`, avanzan horizontalmente hasta la columna `13` o `14` respectivamente, suben por la puerta hasta la fila `11` y pasan a `'active'`.
- [ ] Al alcanzar la fila `11`, cada fantasma transiciona en ese mismo cruce a su comportamiento normal de persecución (`blinky` por BFS, `pinky`, `inky` y `clyde` por sus objetivos de SPEC 01) sin detenerse ni quedarse atrapado dentro del pen.
- [ ] Ningún fantasma en estado `'active'` puede volver a atravesar la puerta del pen (tile `3`).
- [ ] `GHOST_SPEED` tiene el valor exacto `1 / 20` (`0.05` celdas/frame, 10% menor que `1 / 18`) en todos los estados y `PACMAN_SPEED` se mantiene en `1 / 15`.
- [ ] Todos los fantasmas mantienen alineación exacta a celdas y cruzan el túnel de la fila `14` sin desincronizarse ni salirse del tablero.
- [ ] Al colisionar Pac-Man con un fantasma con vidas restantes (`lives > 0`), los 4 fantasmas regresan a sus celdas iniciales en estado `'waiting'`, `game.elapsedMs` se reinicia a `0` y vuelven a liberarse en 1.5 s, 6 s, 12 s y 18 s.
- [ ] `MAZE` no se muta, no hay referencias al DOM en `src/js/ghosts.js` ni `src/js/game.js`, y no se introdujeron cambios en `src/js/render.js` ni en el HUD.

## Decisiones tomadas y descartadas

- **Sí:** centrar primero en `PEN_BOUNDS.centerY = 14` antes de desplazarse horizontalmente hacia `exitCols` (`13`/`14`) y subir a `outsideY = 11`. Produce una trayectoria de salida limpia, fiel al arcade clásico y libre de colisiones con las paredes superiores/inferiores del pen.
- **No:** salir horizontalmente desde cualquier fila (`13` o `15`) directamente hacia `exitCols`. Aunque transitable, es menos consistente visualmente y menos robusta si se ajusta la geometría del pen.
- **Sí:** mantener los tiempos de liberación de SPEC 01 (`1.5 s`, `6 s`, `12 s`, `18 s`) y el reinicio completo al perder una vida. Preserva el ritmo ya validado y evita cambios de balance no solicitados.
- **No:** introducir una cola secuencial en la puerta que retrase a un fantasma mientras otro sale. Los intervalos actuales (4.5 s a 6 s entre salidas) superan ampliamente el tiempo que tarda un fantasma en abandonar el pen.
- **Sí:** cambiar `GHOST_SPEED` de `1 / 18` a `1 / 20` (`0.05` celdas/frame) en todos los estados. Es una reducción exacta del 10% respecto al valor actual y cumple la regla de alineación `1/N` (20 frames por celda).
- **No:** usar `0.09` (10% menos sobre el `0.1` original de SPEC 01) ni aplicar velocidades distintas dentro y fuera del pen. `0.09` rompe la alineación exacta `1/N`, y cambiar de velocidad entre estados añadiría complejidad innecesaria al ajuste de celdas.
- **Sí:** acotar los cambios a `src/js/maze.js`, `src/js/ghosts.js` y `src/js/game.js`. Mantiene el cambio pequeño, verificable y sin tocar el renderizado ni el HUD.
- **No:** realizar una refactorización global de identificadores existentes ni añadir indicadores visuales de depuración en esta spec. Quedan fuera de alcance para no mezclar objetivos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Un fantasma recién liberado queda en `waiting` unos frames extra hasta alinear en celda entera | Evaluar la transición solo cuando `aligned( x ) && aligned( y )`; a `1 / 20` el desfase máximo es de 19 frames (~0.32 s a 60 FPS), imperceptible y necesario para no romper la alineación. |
| Al pasar a `'active'` en fila `11` con dirección `'up'`, el fantasma podría quedar sin salida si intentara volver por la puerta | En `(13, 11)` y `(14, 11)` las direcciones `'left'` y `'right'` siempre están libres y `'ghost-active'` bloquea el tile `3`; `decideGhost` se ejecuta inmediatamente en el mismo frame al cambiar a `'active'`. |
| Deriva de coma flotante al sumar `1 / 20` repetidamente | `moveGhost` redondea `x` e `y` con `Math.round` cada vez que `aligned()` (`< 1e-3`) se cumple, evitando acumulación de error. |

## Qué **no** entra en esta spec

- Modificar los tiempos de liberación o añadir una cola de espera en la puerta.
- Cambiar la velocidad de Pac-Man (`PACMAN_SPEED = 1 / 15`) o asignar velocidades distintas por fantasma o estado.
- Refactorizar identificadores existentes fuera de las líneas nuevas o modificadas por esta spec.
- Añadir indicadores visuales, cambios en `src/js/render.js`, cambios de HUD o nuevas mecánicas (power pellets, modo asustado, ciclo Scatter/Chase).

Cada uno de esos puntos, si se decide implementar, irá en su propia spec.
