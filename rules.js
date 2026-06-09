// rules.js - Core Xiangqi (Chinese Chess) Game Engine
// Manages board state, move generation, rules validation, and game state checks.

class XiangqiGame {
  constructor() {
    this.board = Array(10).fill(null).map(() => Array(9).fill(null));
    this.turn = 'red'; // Red moves first
    this.history = []; // Array of {from: {r,c}, to: {r,c}, piece: {type,color}, captured: {type,color}|null}
    this.setupBoard();
  }

  // Set up the board with the standard initial Xiangqi position
  setupBoard() {
    this.board = Array(10).fill(null).map(() => Array(9).fill(null));
    this.turn = 'red';
    this.history = [];

    // Pieces: 'g' = General, 'a' = Advisor, 'e' = Elephant, 'h' = Horse, 'r' = Chariot, 'c' = Cannon, 'p' = Pawn (Soldier)
    // Black pieces (top: row 0 to 4)
    this.board[0][0] = { type: 'r', color: 'black' };
    this.board[0][1] = { type: 'h', color: 'black' };
    this.board[0][2] = { type: 'e', color: 'black' };
    this.board[0][3] = { type: 'a', color: 'black' };
    this.board[0][4] = { type: 'g', color: 'black' };
    this.board[0][5] = { type: 'a', color: 'black' };
    this.board[0][6] = { type: 'e', color: 'black' };
    this.board[0][7] = { type: 'h', color: 'black' };
    this.board[0][8] = { type: 'r', color: 'black' };
    this.board[2][1] = { type: 'c', color: 'black' };
    this.board[2][7] = { type: 'c', color: 'black' };
    this.board[3][0] = { type: 'p', color: 'black' };
    this.board[3][2] = { type: 'p', color: 'black' };
    this.board[3][4] = { type: 'p', color: 'black' };
    this.board[3][6] = { type: 'p', color: 'black' };
    this.board[3][8] = { type: 'p', color: 'black' };

    // Red pieces (bottom: row 5 to 9)
    this.board[9][0] = { type: 'r', color: 'red' };
    this.board[9][1] = { type: 'h', color: 'red' };
    this.board[9][2] = { type: 'e', color: 'red' };
    this.board[9][3] = { type: 'a', color: 'red' };
    this.board[9][4] = { type: 'g', color: 'red' };
    this.board[9][5] = { type: 'a', color: 'red' };
    this.board[9][6] = { type: 'e', color: 'red' };
    this.board[9][7] = { type: 'h', color: 'red' };
    this.board[9][8] = { type: 'r', color: 'red' };
    this.board[7][1] = { type: 'c', color: 'red' };
    this.board[7][7] = { type: 'c', color: 'red' };
    this.board[6][0] = { type: 'p', color: 'red' };
    this.board[6][2] = { type: 'p', color: 'red' };
    this.board[6][4] = { type: 'p', color: 'red' };
    this.board[6][6] = { type: 'p', color: 'red' };
    this.board[6][8] = { type: 'p', color: 'red' };
  }

  // Get piece at specific coordinate
  getPiece(r, c) {
    if (r >= 0 && r < 10 && c >= 0 && c < 9) {
      return this.board[r][c];
    }
    return null;
  }

  // Deep clone the current game state (useful for AI simulation and move validation)
  clone() {
    const cloned = new XiangqiGame();
    cloned.turn = this.turn;
    cloned.board = this.board.map(row => 
      row.map(piece => piece ? { ...piece } : null)
    );
    cloned.history = JSON.parse(JSON.stringify(this.history));
    return cloned;
  }

  // Find the position of the general of a given color
  getGeneralPosition(color) {
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const piece = this.board[r][c];
        if (piece && piece.type === 'g' && piece.color === color) {
          return { r, c };
        }
      }
    }
    return null;
  }

  // Check if two generals are facing each other on the same column without any intervening pieces
  areGeneralsFacing(customBoard = this.board) {
    let redG = null;
    let blackG = null;

    // Locate generals
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const piece = customBoard[r][c];
        if (piece && piece.type === 'g') {
          if (piece.color === 'red') redG = { r, c };
          else blackG = { r, c };
        }
      }
    }

    if (!redG || !blackG) return false;

    // Must be on the same column
    if (redG.c !== blackG.c) return false;

    // Check if there are any intervening pieces
    const col = redG.c;
    const startRow = Math.min(redG.r, blackG.r) + 1;
    const endRow = Math.max(redG.r, blackG.r);
    for (let r = startRow; r < endRow; r++) {
      if (customBoard[r][col] !== null) {
        return false; // Intervening piece found
      }
    }

    return true; // No intervening piece! Generals are facing.
  }

  // Determine if a square is under attack by any piece of the attackerColor
  isSquareUnderAttack(targetR, targetC, attackerColor, customBoard = this.board) {
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const piece = customBoard[r][c];
        if (piece && piece.color === attackerColor) {
          if (this.isValidMoveHeuristic(r, c, targetR, targetC, customBoard)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  // Basic move validity ignoring check rules (pseudo-legal check)
  isValidMoveHeuristic(r1, c1, r2, c2, b = this.board) {
    if (r2 < 0 || r2 >= 10 || c2 < 0 || c2 >= 9) return false;
    if (r1 === r2 && c1 === c2) return false;

    const piece = b[r1][c1];
    if (!piece) return false;

    const dest = b[r2][c2];
    if (dest && dest.color === piece.color) return false; // Cannot capture own piece

    const dr = r2 - r1;
    const dc = c2 - c1;
    const absDr = Math.abs(dr);
    const absDc = Math.abs(dc);

    switch (piece.type) {
      case 'g': // General (Tướng)
        // 1 step orthogonally within Palace
        if (absDr + absDc !== 1) return false;
        // Palace boundaries: Col 3 to 5
        if (c2 < 3 || c2 > 5) return false;
        // Row boundaries
        if (piece.color === 'red') {
          if (r2 < 7 || r2 > 9) return false;
        } else {
          if (r2 < 0 || r2 > 2) return false;
        }
        return true;

      case 'a': // Advisor (Sĩ)
        // 1 step diagonally within Palace
        if (absDr !== 1 || absDc !== 1) return false;
        if (c2 < 3 || c2 > 5) return false;
        if (piece.color === 'red') {
          if (r2 < 7 || r2 > 9) return false;
        } else {
          if (r2 < 0 || r2 > 2) return false;
        }
        return true;

      case 'e': // Elephant (Tượng)
        // 2 steps diagonally, cannot cross river, cannot be blocked at the eye
        if (absDr !== 2 || absDc !== 2) return false;
        // River check
        if (piece.color === 'red' && r2 < 5) return false;
        if (piece.color === 'black' && r2 > 4) return false;
        // Eye of elephant check (midpoint)
        const eyeR = r1 + dr / 2;
        const eyeC = c1 + dc / 2;
        if (b[eyeR][eyeC] !== null) return false; // Blocked!
        return true;

      case 'h': // Horse (Mã)
        // L-shape: (2 steps orthogonal + 1 diagonal)
        if (absDr === 2 && absDc === 1) {
          // Blocked at horse's leg
          const legR = r1 + dr / 2;
          if (b[legR][c1] !== null) return false;
          return true;
        }
        if (absDr === 1 && absDc === 2) {
          // Blocked at horse's leg
          const legC = c1 + dc / 2;
          if (b[r1][legC] !== null) return false;
          return true;
        }
        return false;

      case 'r': // Chariot (Xe)
        // Straight line, no obstructions
        if (r1 !== r2 && c1 !== c2) return false;
        if (r1 === r2) {
          const step = dc > 0 ? 1 : -1;
          for (let c = c1 + step; c !== c2; c += step) {
            if (b[r1][c] !== null) return false;
          }
        } else {
          const step = dr > 0 ? 1 : -1;
          for (let r = r1 + step; r !== r2; r += step) {
            if (b[r][c1] !== null) return false;
          }
        }
        return true;

      case 'c': // Cannon (Pháo)
        // Straight line, captures by jumping over exactly 1 piece
        if (r1 !== r2 && c1 !== c2) return false;
        let count = 0;
        if (r1 === r2) {
          const step = dc > 0 ? 1 : -1;
          for (let c = c1 + step; c !== c2; c += step) {
            if (b[r1][c] !== null) count++;
          }
        } else {
          const step = dr > 0 ? 1 : -1;
          for (let r = r1 + step; r !== r2; r += step) {
            if (b[r][c1] !== null) count++;
          }
        }
        if (dest) {
          // Capture: needs exactly 1 platform piece
          return count === 1;
        } else {
          // Move: needs 0 obstacles
          return count === 0;
        }

      case 'p': // Pawn / Soldier (Tốt)
        // Forward only before river, forward/sideways after, never backward
        const isRed = piece.color === 'red';
        const forwardDir = isRed ? -1 : 1;
        const crossedRiver = isRed ? r1 <= 4 : r1 >= 5;

        if (dr === forwardDir && dc === 0) return true; // Move forward 1 step
        if (crossedRiver && dr === 0 && absDc === 1) return true; // Move left/right 1 step after river
        return false;

      default:
        return false;
    }
  }

  // Check if player is currently in check
  isInCheck(color) {
    const generalPos = this.getGeneralPosition(color);
    if (!generalPos) return false;
    const opponentColor = color === 'red' ? 'black' : 'red';
    
    // In check if general square is attacked or if generals face each other
    if (this.isSquareUnderAttack(generalPos.r, generalPos.c, opponentColor, this.board)) {
      return true;
    }
    if (this.areGeneralsFacing(this.board)) {
      // Whichever turn it is, if they face each other, the player who just moved or is active is in check/illegal.
      // In normal move generation, we prevent leaving the board in a facing generals state.
      return true; 
    }
    return false;
  }

  // Validate if a move is fully legal (correct rules AND does not leave friendly General in check or facing the other General)
  isLegalMove(r1, c1, r2, c2) {
    const piece = this.getPiece(r1, c1);
    if (!piece || piece.color !== this.turn) return false;

    // Check basic movements
    if (!this.isValidMoveHeuristic(r1, c1, r2, c2, this.board)) return false;

    // Simulation check: make the move on a clone and check if general is safe
    const tempBoard = this.board.map(row => [...row]);
    tempBoard[r2][c2] = tempBoard[r1][c1];
    tempBoard[r1][c1] = null;

    // Check Flying General (Generals cannot face each other)
    if (this.areGeneralsFacing(tempBoard)) {
      return false; // Move is illegal because generals would face each other
    }

    // Check if the moving player's General is now in check
    const generalPos = { r: -1, c: -1 };
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const p = tempBoard[r][c];
        if (p && p.type === 'g' && p.color === this.turn) {
          generalPos.r = r;
          generalPos.c = c;
          break;
        }
      }
    }

    if (generalPos.r !== -1) {
      const opponentColor = this.turn === 'red' ? 'black' : 'red';
      if (this.isSquareUnderAttack(generalPos.r, generalPos.c, opponentColor, tempBoard)) {
        return false; // Illegal move! Places/leaves own General in check.
      }
    }

    return true;
  }

  // Generate all legal moves for a piece at (r, c)
  generateLegalMovesForPiece(r, c) {
    const piece = this.getPiece(r, c);
    if (!piece || piece.color !== this.turn) return [];

    const legalMoves = [];
    
    // We can filter options based on type to avoid checking all 90 squares
    // For local pieces (g, a, e, p), their targets are very limited
    let searchSquares = [];
    
    switch (piece.type) {
      case 'g': // General (9 possible spots, but only orthogonal neighbors)
        searchSquares = [
          { r: r - 1, c }, { r: r + 1, c }, { r, c: c - 1 }, { r, c: c + 1 }
        ];
        break;
      case 'a': // Advisor (4 diagonal neighbors)
        searchSquares = [
          { r: r - 1, c: c - 1 }, { r: r - 1, c: c + 1 },
          { r: r + 1, c: c - 1 }, { r: r + 1, c: c + 1 }
        ];
        break;
      case 'e': // Elephant (4 diagonal jumps)
        searchSquares = [
          { r: r - 2, c: c - 2 }, { r: r - 2, c: c + 2 },
          { r: r + 2, c: c - 2 }, { r: r + 2, c: c + 2 }
        ];
        break;
      case 'p': // Pawn (up to 3 moves: forward, left, right)
        const dir = piece.color === 'red' ? -1 : 1;
        searchSquares = [
          { r: r + dir, c },
          { r, c: c - 1 },
          { r, c: c + 1 }
        ];
        break;
      case 'h': // Horse (up to 8 L-spots)
        searchSquares = [
          { r: r - 2, c: c - 1 }, { r: r - 2, c: c + 1 },
          { r: r + 2, c: c - 1 }, { r: r + 2, c: c + 1 },
          { r: r - 1, c: c - 2 }, { r: r + 1, c: c - 2 },
          { r: r - 1, c: c + 2 }, { r: r + 1, c: c + 2 }
        ];
        break;
      case 'r': // Chariot (full ranks and files)
      case 'c': // Cannon
        // Must check full column and row
        for (let i = 0; i < 10; i++) {
          if (i !== r) searchSquares.push({ r: i, c });
        }
        for (let j = 0; j < 9; j++) {
          if (j !== c) searchSquares.push({ r, c: j });
        }
        break;
    }

    for (const sq of searchSquares) {
      if (this.isLegalMove(r, c, sq.r, sq.c)) {
        legalMoves.push(sq);
      }
    }

    return legalMoves;
  }

  // Generate all legal moves for the active player
  generateAllLegalMoves(color = this.turn) {
    const allMoves = [];
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const piece = this.board[r][c];
        if (piece && piece.color === color) {
          const pieceMoves = this.generateLegalMovesForPiece(r, c);
          for (const move of pieceMoves) {
            allMoves.push({
              from: { r, c },
              to: { r: move.r, c: move.c },
              piece: { ...piece }
            });
          }
        }
      }
    }
    return allMoves;
  }

  // Execute a move on the board
  makeMove(r1, c1, r2, c2) {
    if (!this.isLegalMove(r1, c1, r2, c2)) return false;

    const piece = this.board[r1][c1];
    const dest = this.board[r2][c2];

    // Record history
    this.history.push({
      from: { r: r1, c: c1 },
      to: { r: r2, c: c2 },
      piece: { ...piece },
      captured: dest ? { ...dest } : null
    });

    // Execute move
    this.board[r2][c2] = piece;
    this.board[r1][c1] = null;

    // Switch turn
    this.turn = this.turn === 'red' ? 'black' : 'red';
    return true;
  }

  // Undo the last move
  undoMove() {
    if (this.history.length === 0) return false;

    const lastMove = this.history.pop();
    const { from, to, piece, captured } = lastMove;

    this.board[from.r][from.c] = piece;
    this.board[to.r][to.c] = captured;

    this.turn = this.turn === 'red' ? 'black' : 'red';
    return true;
  }

  // Check game status: 'active', 'checkmate', or 'stalemate'
  checkGameEnd() {
    const activeColor = this.turn;
    const opponentColor = activeColor === 'red' ? 'black' : 'red';
    const legalMoves = this.generateAllLegalMoves(activeColor);

    if (legalMoves.length === 0) {
      // Active player has no moves!
      if (this.isInCheck(activeColor)) {
        // In check with no moves = checkmate (Bí)
        return { status: 'checkmate', winner: opponentColor };
      } else {
        // No check but no moves = stalemate (Hết nước đi)
        // In Xiangqi, stalemate is a LOSS for the stalemated player.
        return { status: 'stalemate', winner: opponentColor };
      }
    }

    return { status: 'active', winner: null };
  }
}

// Export if in Node context, otherwise bind to window
if (typeof module !== 'undefined' && module.exports) {
  module.exports = XiangqiGame;
} else {
  window.XiangqiGame = XiangqiGame;
}
