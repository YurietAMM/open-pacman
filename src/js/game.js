// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 1 / 15; // 1/15 celda/frame -> alinea cada 15 frames (-33.3% adicional)
const GHOST_SPEED = 1 / 20;  // 1/20 celda/frame -> alinea cada 20 frames (-10% respecto a 1/18)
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

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) {
    for ( const tileValue of row ) {
      if ( tileValue === 2 || tileValue === POWER_PELLET_TILE ) dots++;
    }
  }

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    elapsedMs: 0,
    frightenedRemainingMilliseconds: 0,
    frightenedCaptureStreak: 0,
    extraLifeAwardedInLevel: false,
    floatingScores: [],
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      id: g.id,
      x: g.x,
      y: g.y,
      dir: g.dir,
      speed: GHOST_SPEED,
      color: g.color,
      releaseMs: g.releaseMs,
      penState: 'waiting',
      mode: 'normal',
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman:       bloqueado por pared (1) y puerta (3)
//   ghost-active: bloqueado por pared (1) y puerta (3) (no puede re-entrar al pen)
//   ghost:        bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && ( actor === 'pacman' || actor === 'ghost-active' ) ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function activateFrightenedMode( game ) {
  if ( game.frightenedRemainingMilliseconds <= 0 ) {
    game.frightenedRemainingMilliseconds = FRIGHTENED_DURATION_MILLISECONDS;
    game.frightenedCaptureStreak = 0;
  } else {
    game.frightenedRemainingMilliseconds += FRIGHTENED_DURATION_MILLISECONDS;
  }

  for ( const ghost of game.ghosts ) {
    if ( ghost.penState === 'active' && ghost.mode !== 'eaten' ) {
      ghost.mode = 'frightened';
      ghost.speed = FRIGHTENED_GHOST_SPEED;
      ghost.dir = OPPOSITE[ ghost.dir ];
    }
  }
}

function endFrightenedMode( game ) {
  game.frightenedRemainingMilliseconds = 0;
  game.frightenedCaptureStreak = 0;
  for ( const ghost of game.ghosts ) {
    if ( ghost.mode === 'frightened' ) {
      ghost.mode = 'normal';
      ghost.speed = GHOST_SPEED;
    }
  }
}

function clampCrossedInteger( previousValue, nextValue, stepDelta ) {
  if ( stepDelta > 0 ) {
    const nextInteger = Math.floor( previousValue ) + 1;
    if ( previousValue < nextInteger && nextValue > nextInteger ) {
      return nextInteger;
    }
  } else if ( stepDelta < 0 ) {
    const previousInteger = Math.ceil( previousValue ) - 1;
    if ( previousValue > previousInteger && nextValue < previousInteger ) {
      return previousInteger;
    }
  }
  return nextValue;
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot o power pellet.
    const currentTile = grid[ p.y ][ p.x ];
    if ( currentTile === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    } else if ( currentTile === POWER_PELLET_TILE ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += POWER_PELLET_POINTS;
      game.dotsRemaining--;
      activateFrightenedMode( game );
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

const GHOST_HELPERS = { DIRS, OPPOSITE, canMove };

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    if ( g.mode === 'eaten' ) {
      const reachedPenCenter =
        g.y === PEN_BOUNDS.centerY && PEN_BOUNDS.exitCols.includes( g.x );
      if ( reachedPenCenter ) {
        g.mode = 'normal';
        g.speed = GHOST_SPEED;
        g.penState = 'exiting';
        stepGhostState( game, g );
      } else {
        g.dir = decideGhost( game, g, GHOST_HELPERS );
      }
    } else {
      stepGhostState( game, g );
      if ( g.penState === 'active' ) {
        g.dir = decideGhost( game, g, GHOST_HELPERS );
      }
    }
    const actor = g.penState === 'active' && g.mode !== 'eaten' ? 'ghost-active' : 'ghost';
    if ( !canMove( grid, g.x, g.y, g.dir, actor ) ) return;
  }

  const d = DIRS[ g.dir ];
  const previousX = g.x;
  const previousY = g.y;
  const stepX = d.x * g.speed;
  const stepY = d.y * g.speed;
  g.x = clampCrossedInteger( previousX, previousX + stepX, stepX );
  g.y = clampCrossedInteger( previousY, previousY + stepY, stepY );
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.elapsedMs = 0;
  game.frightenedRemainingMilliseconds = 0;
  game.frightenedCaptureStreak = 0;
  game.floatingScores = [];
  game.ghosts.forEach( ( g, i ) => {
    const start = GHOST_STARTS[ i ];
    g.x = start.x;
    g.y = start.y;
    g.dir = start.dir;
    g.speed = GHOST_SPEED;
    g.penState = 'waiting';
    g.mode = 'normal';
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function handleGhostCapture( game, ghost ) {
  game.frightenedCaptureStreak++;
  const scoreExponent = Math.min( game.frightenedCaptureStreak - 1, 3 );
  const awardedPoints = GHOST_CAPTURE_BASE_POINTS * Math.pow( 2, scoreExponent );
  game.score += awardedPoints;
  game.frightenedRemainingMilliseconds += GHOST_EAT_BONUS_MILLISECONDS;

  let label = String( awardedPoints );
  if (
    game.frightenedCaptureStreak === 4 &&
    !game.extraLifeAwardedInLevel &&
    game.lives < MAXIMUM_LIVES
  ) {
    game.lives++;
    game.extraLifeAwardedInLevel = true;
    label = awardedPoints + ' +1 VIDA';
  }

  game.floatingScores.push( {
    positionX: ghost.x,
    positionY: ghost.y,
    label,
    remainingMilliseconds: FLOATING_SCORE_DURATION_MILLISECONDS,
  } );

  ghost.mode = 'eaten';
  ghost.speed = EATEN_GHOST_SPEED;
}

function updateFloatingScores( game, deltaMilliseconds ) {
  if ( game.floatingScores.length === 0 ) return;
  for ( const floatingScore of game.floatingScores ) {
    floatingScore.remainingMilliseconds -= deltaMilliseconds;
  }
  game.floatingScores = game.floatingScores.filter(
    ( floatingScore ) => floatingScore.remainingMilliseconds > 0
  );
}

function update( game, dt = 1000 / 60 ) {
  if ( game.state === 'playing' ) {
    game.elapsedMs += dt;
    if ( game.frightenedRemainingMilliseconds > 0 ) {
      game.frightenedRemainingMilliseconds -= dt;
      if ( game.frightenedRemainingMilliseconds <= 0 ) {
        endFrightenedMode( game );
      }
    }
    updateFloatingScores( game, dt );
  }
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( const g of game.ghosts ) {
    if ( !collides( game.pacman, g ) ) continue;
    if ( g.mode === 'eaten' ) continue;
    if ( g.mode === 'frightened' ) {
      handleGhostCapture( game, g );
      continue;
    }
    game.lives--;
    if ( game.lives <= 0 ) {
      game.state = 'lost';
      return;
    }
    resetPositions( game );
    break;
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
window.FRIGHTENED_WARNING_MILLISECONDS = FRIGHTENED_WARNING_MILLISECONDS;
