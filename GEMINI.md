# GEMINI.md

Clon de Pac-Man en **Vanilla JS + HTML canvas + CSS**. Sin build, sin dependencias, sin tests, sin linter. Proyecto para practicar **Spec-Driven Development**.

## Estructura
```
src/index.html      # punto de entrada, carga los scripts en orden fijo
src/css/style.css
src/js/maze.js      # laberinto 28x31 (strings -> matriz MAZE), constantes de inicio
src/js/game.js      # estado y reglas puras (createGame, update, DIRS), sin DOM
src/js/render.js    # dibujo en canvas (TILE = 20, 560x620)
src/js/main.js      # loop requestAnimationFrame, teclado, overlay
specs/NN-slug.md    # specs (aún no existe; la primera es 01-)
.agents/skills/     # skills vendorizadas `spec` y `spec-impl` (bloqueadas en skills-lock.json)
```

## Comandos
- Ejecutar: abrir `src/index.html` en el navegador, o servir estático:
  - `python -m http.server 8000 --directory src` → http://localhost:8000
- Build / test / lint: **no existen**. No inventes `npm install`, `npm test`, etc.
- Verificación: **manual en el navegador** (Start, mover con flechas, comer dots, túnel fila 14, ganar/perder, reiniciar). Revisar la consola sin errores.
- Idioma: Siempre responder en español en el CLI o terminal.

## Flujo de trabajo
1. Feature nueva → crear spec con la skill `spec` en `specs/NN-slug.md` (numeración correlativa, 2 dígitos).
2. Spec aprobada → implementar con `spec-impl` (crea rama con el nombre de la spec, avanza paso a paso).
3. No escribir código de una feature grande sin spec aprobada.

## Reglas que nunca debes romper
- **Código limpio (nomenclatura):** Utiliza nombres descriptivos y autoexplicativos. No uses letras únicas, abreviaturas ni acrónimos para nombrar variables, funciones, clases o cualquier otra estructura de datos; escribe los términos completos (por ejemplo: `indice` en lugar de `i`, `error` en lugar de `e`, `usuario` en lugar de `usr`, `calcularTotal` en lugar de `calcTot`).
- **Sin dependencias ni tooling**: nada de npm, bundlers, frameworks, TypeScript ni ES modules (`import`/`export`, `type="module"`).
- **Orden de carga** en `index.html`: `maze.js` → `game.js` → `render.js` → `main.js`. Archivos nuevos se insertan respetando dependencias.
- **Comunicación por globals en `window`** (`MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`, `createGame`, `update`, `DIRS`, `draw`). Mantén el patrón `window.X = X`.
- **`MAZE` es inmutable**: nunca mutarlo. `createGame()` lo copia a `game.grid`; reglas y render leen/escriben solo `game.grid`.
- **`game.js` sin DOM**: lógica pura. DOM/canvas solo en `render.js` y `main.js`.
- **Velocidades alineadas a celdas**: `PACMAN_SPEED = 0.125`, `GHOST_SPEED = 0.1`, tolerancia `aligned()` = `1e-3`. Cualquier velocidad nueva debe ser 1/N exacto de celda; si no, se rompen giros y recogida de dots.
- **Códigos de tile**: `0` vacío, `1` pared, `2` dot, `3` puerta del pen (bloquea a Pac-Man, no a fantasmas). El laberinto son 31 strings de 28 chars.
- **Túnel** solo en `TUNNEL_ROW` (fila 14).
- **Estados de juego**: `'start' | 'playing' | 'won' | 'lost'`; el input (`pacman.nextDir`) solo se acepta en `'playing'`.
- **Idioma**: comentarios y textos de UI en **español**.
- **Estilo de código**: 2 espacios, `;`, comillas simples, espacios dentro de paréntesis/corchetes (`fn( a, b )`, `grid[ y ][ x ]`), `const`/`let` (nunca `var`).
- No modificar `.agents/skills/` ni `skills-lock.json` a mano.
