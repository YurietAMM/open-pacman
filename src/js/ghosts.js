// ghosts.js
// Maquina de estados del pen e IA diferenciada de los 4 fantasmas.
// Modulo puro sin DOM. Depende de globals de maze.js: PEN_BOUNDS, TUNNEL_ROW.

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

    const firstCol = PEN_BOUNDS.exitCols[ 0 ];
    const lastCol = PEN_BOUNDS.exitCols[ PEN_BOUNDS.exitCols.length - 1 ];
    const targetCol = ghost.x < firstCol ? firstCol : lastCol;
    ghost.dir = ghost.x < targetCol ? 'right' : 'left';
  }
}

// Elige la proxima direccion para un fantasma activo.
// Se completa en los pasos 4 (pinky, inky, clyde) y 5 (blinky BFS).
function decideGhost( game, ghost, helpers ) {
  return ghost.dir;
}

window.stepGhostState = stepGhostState;
window.decideGhost = decideGhost;
