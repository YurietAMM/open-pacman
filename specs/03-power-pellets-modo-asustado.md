# SPEC 03 — Power Pellets, modo asustado y captura de fantasmas

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-24
> **Objetivo:** Incorporar los 4 Power Pellets clásicos en el laberinto para activar el modo asustado de los fantasmas activos, permitir su captura con puntaje progresivo, extensión de tiempo, retorno en forma de ojos al pen y vida extra limitada a una por nivel.

## Alcance

**Dentro:**

- Adición de 4 Power Pellets en `src/js/maze.js` usando el nuevo código de tile `4` (carácter `'o'` en `MAZE_STR`) en las posiciones clásicas de Pac-Man arcade: `(1, 3)`, `(26, 3)`, `(1, 23)` y `(26, 23)`.
- Obligatoriedad de consumir los 4 Power Pellets junto con todos los dots regulares (`2` y `4` contabilizados en `game.dotsRemaining`) para ganar el nivel (`game.state = 'won'`).
- Recogida de Power Pellet en `src/js/game.js`: al alinearse Pac-Man sobre un tile `4`, se elimina del mapa (`game.grid`), suma `50` puntos al puntaje y descuenta `1` de `game.dotsRemaining`.
- Temporizador global de modo asustado (`frightenedRemainingMilliseconds`):
  - Si estaba inactivo (`<= 0`), inicia en `10000 ms` (`10 s`) y reinicia la racha de captura (`frightenedCaptureStreak = 0`).
  - Si ya estaba activo (`> 0`) al comer otro Power Pellet, suma `+10000 ms` al tiempo restante y conserva la racha actual como parte del mismo intento continuo.
  - Cada vez que Pac-Man come un fantasma asustado, suma `+2000 ms` (`+2 s`) sin tope máximo.
  - Cuando llega a `0`, termina el modo asustado, reinicia `frightenedCaptureStreak = 0` y todos los fantasmas que sigan en modo `'frightened'` vuelven a `'normal'` con velocidad `GHOST_SPEED` (`1 / 20`).
- Efecto sobre fantasmas al comer un Power Pellet:
  - Afecta únicamente a los fantasmas que ya están fuera del pen (`penState === 'active'`) y no importa si prebiamente han sido comidos, mientras no esten en modo solo ojos, si estan fuera del pen vuelven a estar asustados.
  - Los fantasmas en `'waiting'` o `'exiting'` continúan su salida sin verse afectados y entran al laberinto en modo `'normal'`.
  - Cada fantasma afectado entra en `mode = 'frightened'`, reduce su velocidad en un 65% real respecto a `1 / 20` pasando a `FRIGHTENED_GHOST_SPEED = 1 / 57` celdas/frame (35% de la velocidad base, alineación exacta `1/N`) e invierte inmediatamente su dirección en 180° (`OPPOSITE[ ghost.dir ]`).
  - En modo `'frightened'`, se desactiva la persecución individual y en cada intersección elige una dirección válida al azar (`Math.random()`) respetando la regla de no girar 180° (salvo callejón sin salida) y sin atravesar la puerta del pen (`actor = 'ghost-active'`). El único giro de 180° ocurre al entrar inmediatamente en modo asustado tras comer un Power Pellet.
- Captura de fantasmas asustados y retorno al pen:
  - Colisionar con un fantasma en `mode === 'frightened'` incrementa `frightenedCaptureStreak`, otorga puntaje progresivo clásico (`200`, `400`, `800`, `1600`, con tope de `1600` si la ventana extendida supera 4 capturas), suma `+2000 ms` al temporizador y cambia al fantasma a `mode = 'eaten'` con velocidad `EATEN_GHOST_SPEED = 1 / 10` (2x la velocidad normal).
  - Al alcanzar la 4.ª captura dentro de un mismo intento continuo (`frightenedCaptureStreak === 4`), si `extraLifeAwardedInLevel` es `false` y `game.lives < MAXIMUM_LIVES` (`6`), Pac-Man gana `+1` vida (`game.lives++`) y se marca `extraLifeAwardedInLevel = true`.
  - Los fantasmas en `mode === 'eaten'` no dañan a Pac-Man ni pueden volver a ser comidos; navegan por camino más corto (BFS sobre `game.grid` atravesando túnel y puerta del pen con `actor = 'ghost'`) hasta el centro del pen (`PEN_BOUNDS.exitCols` en `PEN_BOUNDS.centerY`), donde se regeneran inmediatamente en `mode = 'normal'`, `speed = GHOST_SPEED` y `penState = 'exiting'` para volver a salir en estado normal.
- Reinicio al perder una vida (`resetPositions`): cancela el temporizador asustado (`0`), reinicia `frightenedCaptureStreak = 0`, limpia puntajes flotantes y devuelve los fantasmas al pen en `mode = 'normal'` y `speed = GHOST_SPEED`, preservando `extraLifeAwardedInLevel` durante el nivel actual.
- Feedback visual en `src/js/render.js`:
  - Power Pellets más grandes que los dots normales y con parpadeo continuo basado en `frame`.
  - Fantasmas en `'frightened'` dibujados en azul oscuro (`#1919a6`) con rasgos asustados clásicos, alternando parpadeo azul/blanco durante los últimos `2500 ms` del temporizador.
  - Fantasmas en `'eaten'` dibujados únicamente como ojos mirando en su dirección de movimiento.
  - Puntaje flotante en la posición de captura visible durante `800 ms` sin congelar el juego (`'200'`, `'400'`, `'800'`, `'1600'`, o `'1600 +1 VIDA'` cuando se otorga la vida extra).
  - HUD sin cambios (se mantiene solo `SCORE` y `VIDAS`, reflejando automáticamente el incremento de vidas hasta un máximo de `6`).

**Fuera de alcance (para futuras specs):**

- Sistema de múltiples niveles progresivos y avance entre niveles (se preparan `MAXIMUM_LIVES` y `extraLifeAwardedInLevel` para que la futura spec de niveles conserve `game.lives` y reinicie `extraLifeAwardedInLevel = false` al cambiar de nivel).
- Pausa breve (freeze frame) al comer un fantasma.
- Indicador numérico o barra del temporizador de modo asustado en el HUD.
- Efectos de sonido y música.
- Frutas bonus, ciclo global Scatter / Chase o cambios en los tiempos de salida del pen.

## Modelo de datos

En `src/js/maze.js` se añade soporte para el tile `4` en `MAZE_STR` y `parseTile`:

```js
// Codigos de tile en MAZE:
// 0 = vacio transitable, 1 = pared, 2 = dot, 3 = puerta del pen, 4 = power pellet ('o')
// Posiciones de 'o' en MAZE_STR: (1, 3), (26, 3), (1, 23) y (26, 23).
```

En `src/js/game.js` se añaden las constantes de configuración y se extiende el estado devuelto por `createGame()`:

```js
const POWER_PELLET_TILE = 4;
const POWER_PELLET_POINTS = 50;
const FRIGHTENED_DURATION_MILLISECONDS = 10000;
const FRIGHTENED_WARNING_MILLISECONDS = 2500;
const GHOST_EAT_BONUS_MILLISECONDS = 2000;
const FRIGHTENED_GHOST_SPEED = 1 / 57; // -64.9% respecto a 1/20 (35% velocidad base, alinea cada 57 frames)
const EATEN_GHOST_SPEED = 1 / 10;      // 2x velocidad normal (alinea cada 10 frames)
const GHOST_CAPTURE_BASE_POINTS = 200;
const MAXIMUM_LIVES = 6;
const FLOATING_SCORE_DURATION_MILLISECONDS = 800;

// Campos añadidos en game (createGame):
{
  frightenedRemainingMilliseconds: 0,
  frightenedCaptureStreak: 0,
  extraLifeAwardedInLevel: false,
  floatingScores: [
    // { positionX: 13, positionY: 11, label: '200', remainingMilliseconds: 800 }
  ],
}

// Campo añadido en cada fantasma dentro de game.ghosts:
{
  // ...campos existentes de SPEC 01/02 (id, x, y, dir, speed, color, releaseMs, penState)
  mode: 'normal', // 'normal' | 'frightened' | 'eaten'
}
```

Contratos y convenciones:

- Se conservan el orden de carga en `src/index.html` (`maze.js` → `ghosts.js` → `game.js` → `render.js` → `main.js`) y los globals existentes en `window` sin crear archivos nuevos.
- Se exporta `FRIGHTENED_WARNING_MILLISECONDS` en `window` (o se comparte como constante consistente) para que `src/js/render.js` evalúe el umbral de parpadeo final de `2500 ms` sin acoplar lógica al DOM.
- `MAZE` permanece inmutable; `src/js/ghosts.js` y `src/js/game.js` se mantienen puros sin referencias al DOM.
- En `moveGhost` (`src/js/game.js`), cuando un fantasma cambia de velocidad o invierte dirección en mitad de una celda, el desplazamiento detecta si cruza una coordenada entera y ajusta a esa celda exacta para impedir que `aligned()` (`< 1e-3`) se salte intersecciones o pierda sincronía.
- Todos los identificadores nuevos añadidos en esta spec emplean nombres completos y descriptivos según `GEMINI.md` (sin abreviaturas ni letras únicas en código nuevo, conservando intactos los campos previos del contrato).

## Plan de implementación

1. Añadir el carácter `'o'` en las coordenadas `(1, 3)`, `(26, 3)`, `(1, 23)` y `(26, 23)` de `MAZE_STR` y mapearlo al tile `4` en `parseTile` dentro de `src/js/maze.js`; actualizar `createGame` y `movePacman` en `src/js/game.js` para contar los tiles `4` en `dotsRemaining` y sumar `50` puntos al consumirlos; dibujar los Power Pellets parpadeando en `src/js/render.js`.
2. Añadir en `src/js/game.js` el estado del modo asustado (`frightenedRemainingMilliseconds`, `frightenedCaptureStreak`, `extraLifeAwardedInLevel`, `floatingScores`, `ghost.mode`), la activación/extensión al comer un Power Pellet (`10000 ms` inicial reiniciando racha o `+10000 ms` acumulativo conservando racha), la inversión inmediata de dirección y cambio a `FRIGHTENED_GHOST_SPEED` (`1 / 57`) solo para fantasmas en `penState === 'active'` y `mode !== 'eaten'`, el ajuste seguro de cruce de celda en `moveGhost`, el decremento del temporizador en `update` y la limpieza en `resetPositions` (manteniendo `extraLifeAwardedInLevel`).
3. Añadir en `src/js/ghosts.js` el comportamiento de decisión aleatoria en `decideGhost` cuando `ghost.mode === 'frightened'`, eligiendo uniformemente al azar entre las direcciones válidas de `getChoices` (sin girar 180° salvo callejón sin salida y sin atravesar la puerta del pen).
4. Implementar en `src/js/game.js` la captura de fantasmas en `mode === 'frightened'` dentro de `update`: incremento de `frightenedCaptureStreak`, suma de puntaje progresivo (`200`, `400`, `800`, `1600`), suma de `+2000 ms` al temporizador, concesión de `+1` vida (hasta `MAXIMUM_LIVES = 6`, una vez por nivel mediante `extraLifeAwardedInLevel`) al completar la 4.ª captura del intento continuo, creación de entrada en `floatingScores` (`800 ms`), paso del fantasma a `mode = 'eaten'` con `EATEN_GHOST_SPEED` (`1 / 10`), y omisión de colisiones contra fantasmas en `mode === 'eaten'`.
5. Implementar en `src/js/ghosts.js` y `src/js/game.js` la navegación de retorno por BFS para fantasmas en `mode === 'eaten'` (permitiendo paso por túnel y por la puerta del pen con `actor = 'ghost'`) hacia el centro del pen (`PEN_BOUNDS.exitCols` en `PEN_BOUNDS.centerY`), y la regeneración automática al llegar a esa celda pasando a `mode = 'normal'`, `speed = GHOST_SPEED` (`1 / 20`) y `penState = 'exiting'`.
6. Actualizar `src/js/render.js` para renderizar los fantasmas en `mode === 'frightened'` (azul oscuro `#1919a6`, rostro asustado y parpadeo azul/blanco durante los últimos `2500 ms`), los fantasmas en `mode === 'eaten'` (solo ojos mirando hacia `ghost.dir`) y los textos de `game.floatingScores` (`'200'`, `'400'`, `'800'`, `'1600'` y `'1600 +1 VIDA'`).

## Criterios de aceptación

- [ ] Al abrir `src/index.html` (o servir `src/`), la consola del navegador no muestra errores ni advertencias.
- [ ] Existen exactamente 4 Power Pellets visibles y parpadeantes en el laberinto en las celdas `(1, 3)`, `(26, 3)`, `(1, 23)` y `(26, 23)`, todos accesibles por Pac-Man.
- [ ] Al pasar Pac-Man sobre un Power Pellet, este desaparece del mapa, se suman exactamente `50` puntos al marcador y `game.dotsRemaining` disminuye en `1`.
- [ ] La partida no pasa a `game.state = 'won'` mientras quede algún dot regular o alguno de los 4 Power Pellets sin consumir.
- [ ] Al comer un Power Pellet con el temporizador inactivo (`0`), se activa el temporizador global en `10 s` y `frightenedCaptureStreak` se reinicia a `0`.
- [ ] Al comer otro Power Pellet mientras el temporizador sigue activo (`> 0`), se suman `+10 s` al tiempo restante y se conserva `frightenedCaptureStreak` sin reiniciarlo.
- [ ] Al comer un Power Pellet, únicamente los fantasmas que ya están fuera del pen (`penState === 'active'`) y no comidos (`mode !== 'eaten'`) pasan a modo asustado, invierten inmediatamente su dirección en 180° y reducen su velocidad a `1 / 57` celda/frame.
- [ ] Los fantasmas que están en el pen (`waiting` o `exiting`) al comer un Power Pellet salen normalmente al laberinto en modo `'normal'` (no asustados).
- [ ] Durante el modo asustado, cada fantasma afectado se muestra en azul oscuro, desactiva su persecución y en cada intersección elige una dirección válida al azar sin dar giros de 180° (salvo callejón sin salida) ni entrar por la puerta del pen.
- [ ] Durante los últimos `2.5 s` del temporizador de modo asustado, los fantasmas asustados parpadean alternando entre azul oscuro y blanco.
- [ ] Al agotarse el temporizador (`0`), todos los fantasmas que siguen en modo `'frightened'` recuperan inmediatamente su color original, su velocidad `GHOST_SPEED` (`1 / 20`) y su IA normal de persecución sin quedarse desalineados ni atascados.
- [ ] Al colisionar Pac-Man con un fantasma asustado, el fantasma pasa a `mode = 'eaten'`, el temporizador suma `+2 s` y el puntaje suma `200`, `400`, `800` y `1600` respectivamente para el 1.º, 2.º, 3.º y 4.º fantasma del intento continuo.
- [ ] Cada captura muestra el puntaje flotante correspondiente durante `800 ms` en la posición del fantasma sin pausar el juego.
- [ ] Al comer el 4.º fantasma en un mismo intento continuo (sin que el temporizador llegue a `0`), si aún no se otorgó vida extra en el nivel y `game.lives < 6`, `game.lives` aumenta en `1`, el HUD actualiza `VIDAS` y el puntaje flotante muestra `'1600 +1 VIDA'`.
- [ ] No se otorga más de una vida extra en el mismo nivel ni se supera el máximo de `6` vidas aunque se repita otra racha de 4 fantasmas en el mismo nivel.
- [ ] Un fantasma en `mode = 'eaten'` se dibuja únicamente como ojos, no daña a Pac-Man al cruzarse, se desplaza a `1 / 10` celda/frame por camino más corto (BFS) hasta entrar al pen por la puerta y al llegar al centro del pen se regenera en modo `'normal'` (`1 / 20`) saliendo en estado `'exiting'`.
- [ ] Al perder una vida con vidas restantes (`lives > 0`), el modo asustado se cancela inmediatamente (`frightenedRemainingMilliseconds = 0`, `frightenedCaptureStreak = 0`), desaparecen los puntajes flotantes y los fantasmas regresan al pen en modo `'normal'`, conservando `extraLifeAwardedInLevel`.
- [ ] `MAZE` nunca se muta y `src/js/ghosts.js` y `src/js/game.js` no contienen referencias al DOM.

## Decisiones tomadas y descartadas

- **Sí:** ubicar los 4 Power Pellets en `(1, 3)`, `(26, 3)`, `(1, 23)` y `(26, 23)`. Son las coordenadas fieles del mapa clásico de Pac-Man arcade y coinciden exactamente con celdas transitables de `MAZE_STR`.
- **No:** colocarlos en las esquinas extremas `(1, 1)`, `(26, 1)`, `(1, 29)` y `(26, 29)`. Se aleja de la geometría clásica del arcade.
- **Sí:** aplicar la reducción literal del 65% sobre `GHOST_SPEED = 1 / 20`, usando `1 / 57` celda/frame (`35%` de la velocidad base). Cumple exactamente el porcentaje pedido y preserva la alineación `1/N`.
- **No:** interpretar "65%" como mantener el 65% de la velocidad (`1 / 31`). El usuario confirmó explícitamente la reducción del 65%.
- **Sí:** afectar solo a fantasmas en `penState === 'active'` (y no en `'eaten'`). Evita que fantasmas recién liberados o recién regenerados queden vulnerables de inmediato al salir del pen.
- **No:** asustar fantasmas dentro del pen (`waiting` / `exiting`). Descartado por decisión explícita del usuario.
- **Sí:** al comer un 2.º Power Pellet con temporizador activo, sumar `+10 s` y mantener la racha/intento continuo sin reiniciarlos hasta que el temporizador llegue a `0`. Unifica de forma coherente el intento continuo para la vida extra de 4 fantasmas con la extensión de tiempo.
- **No:** reiniciar temporizador a `10 s` y reiniciar racha a `0` al comer un 2.º Power Pellet mientras el anterior sigue activo. Contradecía la regla de mantener el mismo intento continuo al ampliar tiempo con otro Power Pellet.
- **Sí:** implementar el retorno clásico en modo `'eaten'` (solo ojos a `1 / 10` con BFS hasta el centro del pen) y regeneración a `'normal'` + `'exiting'`. Ofrece la experiencia completa de Pac-Man sin añadir tiempos muertos artificiales.
- **No:** teletransportar el fantasma comido instantáneamente al pen. Empobrece la lectura visual y el ritmo del juego.
- **Sí:** omitir la pausa (freeze frame) al comer un fantasma y mantener el HUD limpio sin contador numérico. Mantiene el flujo fluido y respeta el estilo minimalista del HUD actual, apoyándose en el parpadeo final de `2.5 s` y los textos flotantes (`800 ms`).
- **No:** incluir progresión multinivel en esta spec. El juego actual tiene un único nivel; se dejan listas las propiedades `MAXIMUM_LIVES = 6` y `extraLifeAwardedInLevel` para la futura spec de niveles progresivos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Cambio de velocidad (`1/20` ↔ `1/57` ↔ `1/10`) o inversión inmediata de 180° en mitad de una celda hace que el fantasma salte sobre una coordenada entera sin activar `aligned()` (`< 1e-3`) | En `moveGhost`, detectar si el avance en `x` o `y` cruza un entero y ajustar (clamp) la posición exactamente a esa coordenada entera antes de continuar el siguiente frame. |
| Ojos en modo `'eaten'` se quedan atascados frente a la puerta del pen o eligen un bucle largo | Ejecutar BFS con `actor = 'ghost'` (habilitando tile `3`) permitiendo cualquier dirección válida en la ruta hacia `PEN_BOUNDS.exitCols` en `PEN_BOUNDS.centerY`, y evaluar la regeneración en cuanto el fantasma se alinea en esa celda destino. |
| Al terminar el modo asustado en medio de un túnel o justo al salir del borde, la posición queda fuera de rango | Aplicar `wrapTunnel` siempre después del desplazamiento y cambiar únicamente `ghost.mode` y `ghost.speed` al expirar el temporizador sin alterar `ghost.x` ni `ghost.y`. |
| Comer más de 4 fantasmas en una ventana extendida por varios Power Pellets podría otorgar vidas extra duplicadas o desbordar el puntaje | Limitar la vida extra con el booleano `extraLifeAwardedInLevel` y el tope `MAXIMUM_LIVES = 6`, y acotar el multiplicador de puntaje con `Math.min( frightenedCaptureStreak - 1, 3 )` (`1600` máximo por captura). |

## Qué **no** entra en esta spec

- Progresión de múltiples niveles, pantallas de transición de nivel ni conservación de vidas entre niveles (irá en su propia spec futura reutilizando `MAXIMUM_LIVES` y `extraLifeAwardedInLevel`).
- Pausa breve (freeze frame) al comer fantasmas.
- Temporizador numérico o barra de modo asustado en el HUD.
- Efectos de sonido, música o animaciones de muerte de Pac-Man.
- Frutas bonus o ciclo global alternado Scatter / Chase.

Cada uno de esos puntos, si se decide implementar, irá en su propia spec.
