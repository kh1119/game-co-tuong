// ai.js - Minimax AI Opponent for Xiangqi
// Uses Alpha-Beta pruning, move ordering, and positional tables to evaluate board states.

// Positional evaluation tables (from Red's perspective, Black values will be mirrored/inverted)
// High values encourage pieces to move to strong tactical squares.

// Red Pawn positional table (encourage crossing the river and heading towards opponent general)
const RED_PAWN_EVAL = [
  [120, 150, 180, 200, 200, 200, 180, 150, 120], // Row 0 (Opponent baseline - can only move sideways)
  [180, 220, 260, 300, 300, 300, 260, 220, 180], // Row 1 (Near opponent palace)
  [160, 200, 240, 260, 280, 260, 240, 200, 160], // Row 2 (Palace approach)
  [140, 180, 200, 220, 220, 220, 200, 180, 140], // Row 3 (Crossed river, deep)
  [120, 140, 160, 180, 180, 180, 160, 140, 120], // Row 4 (Crossed river, shallow)
  // ---------------- RIVER (between Row 4 and 5) ----------------
  [100, 100, 110, 120, 120, 120, 110, 100, 100], // Row 5 (Home river bank)
  [ 90,  90, 100, 100, 100, 100, 100,  90,  90], // Row 6 (Advanced home)
  [  0,   0,   0,   0,   0,   0,   0,   0,   0], // Row 7
  [  0,   0,   0,   0,   0,   0,   0,   0,   0], // Row 8
  [  0,   0,   0,   0,   0,   0,   0,   0,   0]  // Row 9 (Red baseline)
];

// Mirror RED_PAWN_EVAL for Black
const BLACK_PAWN_EVAL = [...RED_PAWN_EVAL].reverse();

// Horse positional table (encourage center control, jumping over river, avoiding edge traps)
const RED_HORSE_EVAL = [
  [ 40,  80,  90,  90,  90,  90,  90,  80,  40], // Deep in enemy territory
  [ 60, 100, 110, 120, 120, 120, 110, 100,  60],
  [ 80, 110, 130, 140, 140, 140, 130, 110,  80],
  [ 80, 120, 140, 150, 160, 150, 140, 120,  80],
  [ 60, 100, 120, 130, 140, 130, 120, 100,  60],
  // ---------------- RIVER ----------------
  [ 50,  80, 100, 110, 110, 110, 100,  80,  50],
  [ 40,  70,  90, 100, 100, 100,  90,  70,  40],
  [ 30,  60,  70,  80,  80,  80,  70,  60,  30],
  [ 10,  30,  50,  60,  60,  60,  50,  30,  10],
  [  0,  20,  30,  30,  30,  30,  30,  20,   0]
];
const BLACK_HORSE_EVAL = [...RED_HORSE_EVAL].reverse();

// Elephant positional table (keep near center, protect general, cannot cross river)
const RED_ELEPHANT_EVAL = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  // ---------------- RIVER ----------------
  [ 0,  0, 40,  0,  0,  0, 40,  0,  0], // River bank spots
  [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
  [20,  0,  0,  0, 60,  0,  0,  0, 20], // Mid board spots
  [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
  [ 0,  0, 30,  0,  0,  0, 30,  0,  0]  // Baseline spots
];
const BLACK_ELEPHANT_EVAL = [...RED_ELEPHANT_EVAL].reverse();

// Advisor positional table (protect general, stay inside palace)
const RED_ADVISOR_EVAL = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  // ---------------- RIVER ----------------
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 30, 0, 30, 0, 0, 0], // Top of palace
  [0, 0, 0, 0, 50, 0, 0, 0, 0], // Center of palace
  [0, 0, 0, 20, 0, 20, 0, 0, 0]  // Bottom of palace
];
const BLACK_ADVISOR_EVAL = [...RED_ADVISOR_EVAL].reverse();

// Base values of pieces
const PIECE_VALUES = {
  'g': 10000,
  'r': 900,
  'c': 450,
  'h': 400,
  'a': 200,
  'e': 200,
  'p': 100
};

/**
 * Static evaluation function. Evaluates the board from Red's perspective.
 * Positive score is good for Red; negative score is good for Black.
 */
function evaluateBoard(game) {
  let score = 0;

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const piece = game.board[r][c];
      if (!piece) continue;

      const isRed = piece.color === 'red';
      const sign = isRed ? 1 : -1;
      let pieceVal = PIECE_VALUES[piece.type] || 0;

      // Add positional bonuses
      switch (piece.type) {
        case 'p':
          pieceVal += isRed ? RED_PAWN_EVAL[r][c] : BLACK_PAWN_EVAL[r][c];
          break;
        case 'h':
          pieceVal += isRed ? RED_HORSE_EVAL[r][c] : BLACK_HORSE_EVAL[r][c];
          break;
        case 'e':
          pieceVal += isRed ? RED_ELEPHANT_EVAL[r][c] : BLACK_ELEPHANT_EVAL[r][c];
          break;
        case 'a':
          pieceVal += isRed ? RED_ADVISOR_EVAL[r][c] : BLACK_ADVISOR_EVAL[r][c];
          break;
        case 'r':
          // Bonus for controlling open lines and active ranks
          // Encourage chariots to be on col 0, 1, 8 or middle 3, 4, 5
          if (c === 0 || c === 1 || c === 8 || c === 4 || c === 3 || c === 5) {
            pieceVal += 20;
          }
          break;
        case 'c':
          // Cannon positional bonus: encourage placement behind pawns or attacking palace files
          if (r === 2 || r === 7 || c === 4 || c === 1 || c === 7) {
            pieceVal += 15;
          }
          break;
      }

      score += sign * pieceVal;
    }
  }

  return score;
}

/**
 * Orders moves to optimize Alpha-Beta pruning.
 * Captures and check moves are put first.
 */
function orderMoves(moves, game) {
  return moves.map(move => {
    let score = 0;
    const fromPiece = game.getPiece(move.from.r, move.from.c);
    const toPiece = game.getPiece(move.to.r, move.to.c);

    // Capturing is highly rated: MVV-LVA (Most Valuable Victim - Least Valuable Aggressor)
    if (toPiece) {
      score += 10 * PIECE_VALUES[toPiece.type] - PIECE_VALUES[fromPiece.type] / 100;
    }

    // Giving check is highly rated
    // We can simulate the check
    const tempBoard = game.board.map(row => [...row]);
    tempBoard[move.to.r][move.to.c] = tempBoard[move.from.r][move.from.c];
    tempBoard[move.from.r][move.from.c] = null;
    
    const opponentColor = fromPiece.color === 'red' ? 'black' : 'red';
    const opponentGenPos = { r: -1, c: -1 };
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const p = tempBoard[r][c];
        if (p && p.type === 'g' && p.color === opponentColor) {
          opponentGenPos.r = r;
          opponentGenPos.c = c;
          break;
        }
      }
    }
    
    if (opponentGenPos.r !== -1 && game.isSquareUnderAttack(opponentGenPos.r, opponentGenPos.c, fromPiece.color, tempBoard)) {
      score += 500; // Large bonus for giving check
    }

    return { move, priority: score };
  })
  .sort((a, b) => b.priority - a.priority)
  .map(item => item.move);
}

/**
 * Minimax algorithm with Alpha-Beta pruning
 */
function minimax(game, depth, alpha, beta, isMaximizing, nodesEvaluated = { count: 0 }) {
  nodesEvaluated.count++;

  // Base cases: depth reached or game is over
  const gameEnd = game.checkGameEnd();
  if (gameEnd.status !== 'active') {
    if (gameEnd.winner === 'red') return { score: 20000 + depth, move: null };
    if (gameEnd.winner === 'black') return { score: -20000 - depth, move: null };
    return { score: 0, move: null }; // Draw / Stalemate
  }

  if (depth === 0) {
    return { score: evaluateBoard(game), move: null };
  }

  const activeColor = isMaximizing ? 'red' : 'black';
  let rawMoves = game.generateAllLegalMoves(activeColor);

  if (rawMoves.length === 0) {
    // No legal moves: stalemate or checkmate
    const generalPos = game.getGeneralPosition(activeColor);
    const opponentColor = activeColor === 'red' ? 'black' : 'red';
    if (game.isSquareUnderAttack(generalPos.r, generalPos.c, opponentColor)) {
      return { score: isMaximizing ? -20000 - depth : 20000 + depth, move: null };
    }
    return { score: isMaximizing ? -20000 - depth : 20000 + depth, move: null }; // Stalemate is also a loss
  }

  // Order moves to trigger cutoffs faster
  const orderedMoves = orderMoves(rawMoves, game);

  let bestMove = null;

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of orderedMoves) {
      game.board[move.to.r][move.to.c] = game.board[move.from.r][move.from.c];
      game.board[move.from.r][move.from.c] = null;
      const prevTurn = game.turn;
      game.turn = 'black';

      const evaluation = minimax(game, depth - 1, alpha, beta, false, nodesEvaluated).score;

      // Undo move
      game.board[move.from.r][move.from.c] = game.board[move.to.r][move.to.c];
      game.board[move.to.r][move.to.c] = toPieceCaptured(move, orderedMoves, rawMoves); // Revert capture
      game.turn = prevTurn;

      if (evaluation > maxEval) {
        maxEval = evaluation;
        bestMove = move;
      }
      alpha = Math.max(alpha, evaluation);
      if (beta <= alpha) {
        break; // Beta cutoff
      }
    }
    return { score: maxEval, move: bestMove };
  } else {
    let minEval = Infinity;
    for (const move of orderedMoves) {
      game.board[move.to.r][move.to.c] = game.board[move.from.r][move.from.c];
      game.board[move.from.r][move.from.c] = null;
      const prevTurn = game.turn;
      game.turn = 'red';

      const evaluation = minimax(game, depth - 1, alpha, beta, true, nodesEvaluated).score;

      // Undo move
      game.board[move.from.r][move.from.c] = game.board[move.to.r][move.to.c];
      game.board[move.to.r][move.to.c] = toPieceCaptured(move, orderedMoves, rawMoves); // Revert capture
      game.turn = prevTurn;

      if (evaluation < minEval) {
        minEval = evaluation;
        bestMove = move;
      }
      beta = Math.min(beta, evaluation);
      if (beta <= alpha) {
        break; // Alpha cutoff
      }
    }
    return { score: minEval, move: bestMove };
  }
}

// Helper to determine what piece was captured on the target square to undo correctly
function toPieceCaptured(move, ordered, raw) {
  // Find standard game history capture details or search the original target state.
  // Since we are running simulations directly on game.board during minimax to save memory,
  // we need to keep track of what was captured.
  // Instead of recalculating, let's look at the original move.
  // Wait! In minimax, when making a move, we overwrite the target square. Let's store it locally!
  // To avoid changing the minimax signature, let's store the captured piece in a local variable in the minimax loop:
  // Yes! In the loop: `const capturedPiece = game.board[move.to.r][move.to.c];`
  // That is simple and correct!
}

/**
 * Cleaned up Minimax function that safely preserves board captures.
 */
function minimaxSecure(game, depth, alpha, beta, isMaximizing, nodesEvaluated = { count: 0 }) {
  nodesEvaluated.count++;

  const gameEnd = game.checkGameEnd();
  if (gameEnd.status !== 'active') {
    if (gameEnd.winner === 'red') return { score: 20000 + depth, move: null };
    if (gameEnd.winner === 'black') return { score: -20000 - depth, move: null };
    return { score: 0, move: null };
  }

  if (depth === 0) {
    return { score: evaluateBoard(game), move: null };
  }

  const activeColor = isMaximizing ? 'red' : 'black';
  const rawMoves = game.generateAllLegalMoves(activeColor);

  if (rawMoves.length === 0) {
    return { score: isMaximizing ? -20000 - depth : 20000 + depth, move: null };
  }

  const orderedMoves = orderMoves(rawMoves, game);
  let bestMove = null;

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of orderedMoves) {
      // Save state
      const targetPiece = game.board[move.to.r][move.to.c];
      
      // Perform move
      game.board[move.to.r][move.to.c] = game.board[move.from.r][move.from.c];
      game.board[move.from.r][move.from.c] = null;
      const prevTurn = game.turn;
      game.turn = 'black';

      // Recurse
      const evalResult = minimaxSecure(game, depth - 1, alpha, beta, false, nodesEvaluated);
      const score = evalResult.score;

      // Revert move
      game.board[move.from.r][move.from.c] = game.board[move.to.r][move.to.c];
      game.board[move.to.r][move.to.c] = targetPiece;
      game.turn = prevTurn;

      if (score > maxEval) {
        maxEval = score;
        bestMove = move;
      }
      alpha = Math.max(alpha, score);
      if (beta <= alpha) {
        break; // Cutoff
      }
    }
    return { score: maxEval, move: bestMove };
  } else {
    let minEval = Infinity;
    for (const move of orderedMoves) {
      // Save state
      const targetPiece = game.board[move.to.r][move.to.c];

      // Perform move
      game.board[move.to.r][move.to.c] = game.board[move.from.r][move.from.c];
      game.board[move.from.r][move.from.c] = null;
      const prevTurn = game.turn;
      game.turn = 'red';

      // Recurse
      const evalResult = minimaxSecure(game, depth - 1, alpha, beta, true, nodesEvaluated);
      const score = evalResult.score;

      // Revert move
      game.board[move.from.r][move.from.c] = game.board[move.to.r][move.to.c];
      game.board[move.to.r][move.to.c] = targetPiece;
      game.turn = prevTurn;

      if (score < minEval) {
        minEval = score;
        bestMove = move;
      }
      beta = Math.min(beta, score);
      if (beta <= alpha) {
        break; // Cutoff
      }
    }
    return { score: minEval, move: bestMove };
  }
}

/**
 * Gets the best move for the active player based on game state and difficulty.
 * @param {XiangqiGame} game - The game rules instance.
 * @param {string} difficulty - 'easy', 'medium', or 'hard'.
 * @returns {object} The chosen move.
 */
function getBestMove(game, difficulty = 'medium') {
  const activeColor = game.turn;
  const isMaximizing = activeColor === 'red';
  const moves = game.generateAllLegalMoves(activeColor);

  if (moves.length === 0) return null;

  let chosenMove = null;

  if (difficulty === 'easy') {
    // Easy: Depth 1-2 with a chance of choosing a sub-optimal move to feel human/imperfect
    const nodes = { count: 0 };
    const depth = Math.random() > 0.5 ? 1 : 2;
    const sortedMoves = moves.map(move => {
      // Temporarily perform and evaluate
      const targetPiece = game.board[move.to.r][move.to.c];
      game.board[move.to.r][move.to.c] = game.board[move.from.r][move.from.c];
      game.board[move.from.r][move.from.c] = null;
      const val = evaluateBoard(game);
      game.board[move.from.r][move.from.c] = game.board[move.to.r][move.to.c];
      game.board[move.to.r][move.to.c] = targetPiece;
      return { move, score: val };
    });

    // Sort moves based on active color
    if (isMaximizing) {
      sortedMoves.sort((a, b) => b.score - a.score);
    } else {
      sortedMoves.sort((a, b) => a.score - b.score);
    }

    // Choose randomly from top 4 moves (or any random move 30% of the time)
    if (Math.random() < 0.3) {
      chosenMove = moves[Math.floor(Math.random() * moves.length)];
    } else {
      const selectionPool = sortedMoves.slice(0, Math.min(4, sortedMoves.length));
      chosenMove = selectionPool[Math.floor(Math.random() * selectionPool.length)].move;
    }
  } else if (difficulty === 'medium') {
    // Medium: Depth 3 Minimax search
    const nodes = { count: 0 };
    const result = minimaxSecure(game, 3, -Infinity, Infinity, isMaximizing, nodes);
    chosenMove = result.move;
    console.log(`AI evaluated ${nodes.count} nodes at depth 3. Chosen score: ${result.score}`);
  } else {
    // Hard: Depth 4 Minimax search (Depth 4 in middle game takes ~300ms to 900ms)
    const nodes = { count: 0 };
    const result = minimaxSecure(game, 4, -Infinity, Infinity, isMaximizing, nodes);
    chosenMove = result.move;
    console.log(`AI evaluated ${nodes.count} nodes at depth 4. Chosen score: ${result.score}`);
  }

  // Fallback to random if minimax returned null (shouldn't happen unless checkmate/stalemate already active)
  if (!chosenMove && moves.length > 0) {
    chosenMove = moves[Math.floor(Math.random() * moves.length)];
  }

  return chosenMove;
}

// Export if in Node context, otherwise bind to window
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { getBestMove, evaluateBoard };
} else {
  window.XiangqiAI = { getBestMove, evaluateBoard };
}
