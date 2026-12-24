// ghosts.js
// Maquina de estados del pen e IA diferenciada de los 4 fantasmas.
// Modulo puro sin DOM. Depende de globals de maze.js: PEN_BOUNDS, TUNNEL_ROW.

const DIR_ORDER = [ 'up', 'left', 'down', 'right' ];
const CLYDE_CORNER = { x: 1, y: 29 };

// Actualiza el estado del pen y la direccion de salida cuando el fantasma
// se encuentra alineado en una celda entera.
function stepGhostState( game, ghost ) {
  if ( ghost.penState === 'waiting' ) {
    if ( game.elapsedMs >= ghost.releaseMs ) {
      ghost.penState = 'exiting';
    } else {
      if ( ghost.y <= PEN_BOUNDS.topY ) ghost.dir = 'down';
      else if ( ghost.y >= PEN_BOUNDS.bottomY ) ghost.dir = 'up';
      else if ( ghost.dir !== 'up' && ghost.dir !== 'down' ) ghost.dir = 'up';
      return;
    }
  }

  if ( ghost.penState === 'exiting' ) {
    if ( ghost.y <= PEN_BOUNDS.outsideY ) {
      ghost.penState = 'active';
      return;
    }

    if ( PEN_BOUNDS.exitCols.includes( ghost.x ) ) {
      ghost.dir = 'up';
      return;
    }

    if ( ghost.y !== PEN_BOUNDS.centerY ) {
      ghost.dir = ghost.y < PEN_BOUNDS.centerY ? 'down' : 'up';
      return;
    }

    const firstCol = PEN_BOUNDS.exitCols[ 0 ];
    const lastCol = PEN_BOUNDS.exitCols[ PEN_BOUNDS.exitCols.length - 1 ];
    const targetCol = ghost.x < firstCol ? firstCol : lastCol;
    ghost.dir = ghost.x < targetCol ? 'right' : 'left';
  }
}

function getChoices( game, ghost, helpers ) {
  const { OPPOSITE, canMove } = helpers;
  const actor = 'ghost-active';
  const options = DIR_ORDER.filter(
    ( dir ) => dir !== OPPOSITE[ ghost.dir ] && canMove( game.grid, ghost.x, ghost.y, dir, actor )
  );
  // Sin salida (callejon): permitir el giro de 180.
  return options.length ? options : [ OPPOSITE[ ghost.dir ] ];
}

function getTarget( game, ghost, DIRS ) {
  const px = Math.round( game.pacman.x );
  const py = Math.round( game.pacman.y );
  const pd = DIRS[ game.pacman.dir ] || { x: 0, y: 0 };

  if ( ghost.id === 'pinky' ) {
    return { x: px + pd.x * 4, y: py + pd.y * 4 };
  }

  if ( ghost.id === 'inky' ) {
    const pivotX = px + pd.x * 2;
    const pivotY = py + pd.y * 2;
    const blinky = game.ghosts.find( ( g ) => g.id === 'blinky' );
    if ( !blinky ) return { x: pivotX, y: pivotY };
    const bx = Math.round( blinky.x );
    const by = Math.round( blinky.y );
    return { x: pivotX * 2 - bx, y: pivotY * 2 - by };
  }

  if ( ghost.id === 'clyde' ) {
    const dist = Math.hypot( ghost.x - px, ghost.y - py );
    return dist > 8 ? { x: px, y: py } : CLYDE_CORNER;
  }

  return { x: px, y: py };
}

function chooseClosestDir( ghost, choices, target, DIRS, width ) {
  let best = choices[ 0 ];
  let bestDist = Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    let nx = ghost.x + d.x;
    const ny = ghost.y + d.y;
    if ( ny === TUNNEL_ROW ) {
      if ( nx < 0 ) nx += width;
      else if ( nx >= width ) nx -= width;
    }
    const dx = nx - target.x;
    const dy = ny - target.y;
    const dist = dx * dx + dy * dy;
    if ( dist < bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  return best;
}

function chooseManhattanDir( ghost, choices, target, DIRS, width ) {
  let best = choices[ 0 ];
  let bestDist = Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    let nx = ghost.x + d.x;
    const ny = ghost.y + d.y;
    if ( ny === TUNNEL_ROW ) {
      if ( nx < 0 ) nx += width;
      else if ( nx >= width ) nx -= width;
    }
    const dist = Math.abs( nx - target.x ) + Math.abs( ny - target.y );
    if ( dist < bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  return best;
}

// Busqueda en anchura (BFS) sobre game.grid para blinky.
// Respeta el tunel de TUNNEL_ROW, la puerta bloqueada ('ghost-active')
// y la restriccion de no girar 180 en el primer paso (salvo callejon).
function findBlinkyDir( game, ghost, choices, helpers ) {
  const { DIRS, canMove } = helpers;
  const grid = game.grid;
  const width = grid[ 0 ].length;
  const height = grid.length;
  const goalX = Math.round( game.pacman.x );
  const goalY = Math.round( game.pacman.y );
  const visited = new Uint8Array( width * height );
  const queue = [];

  visited[ ghost.y * width + ghost.x ] = 1;

  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    let nx = ghost.x + d.x;
    const ny = ghost.y + d.y;
    if ( ny === TUNNEL_ROW ) {
      if ( nx < 0 ) nx += width;
      else if ( nx >= width ) nx -= width;
    }
    if ( nx === goalX && ny === goalY ) return dir;
    const idx = ny * width + nx;
    if ( !visited[ idx ] ) {
      visited[ idx ] = 1;
      queue.push( { x: nx, y: ny, firstDir: dir } );
    }
  }

  let head = 0;
  while ( head < queue.length ) {
    const cur = queue[ head++ ];
    for ( const dir of DIR_ORDER ) {
      if ( !canMove( grid, cur.x, cur.y, dir, 'ghost-active' ) ) continue;
      const d = DIRS[ dir ];
      let nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if ( ny === TUNNEL_ROW ) {
        if ( nx < 0 ) nx += width;
        else if ( nx >= width ) nx -= width;
      }
      if ( nx === goalX && ny === goalY ) return cur.firstDir;
      const idx = ny * width + nx;
      if ( !visited[ idx ] ) {
        visited[ idx ] = 1;
        queue.push( { x: nx, y: ny, firstDir: cur.firstDir } );
      }
    }
  }

  // Fallback: menor distancia Manhattan respetando DIR_ORDER.
  return chooseManhattanDir( ghost, choices, { x: goalX, y: goalY }, DIRS, width );
}

// Elige la proxima direccion para un fantasma activo.
function decideGhost( game, ghost, helpers ) {
  if ( ghost.penState !== 'active' ) return ghost.dir;
  const choices = getChoices( game, ghost, helpers );
  if ( choices.length === 1 ) return choices[ 0 ];

  if ( ghost.mode === 'frightened' ) {
    const randomIndex = Math.floor( Math.random() * choices.length );
    return choices[ randomIndex ];
  }

  if ( ghost.id === 'blinky' ) {
    return findBlinkyDir( game, ghost, choices, helpers );
  }

  const target = getTarget( game, ghost, helpers.DIRS );
  return chooseClosestDir( ghost, choices, target, helpers.DIRS, game.grid[ 0 ].length );
}

window.stepGhostState = stepGhostState;
window.decideGhost = decideGhost;
