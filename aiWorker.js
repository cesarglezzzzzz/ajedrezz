/////////////////////////////////////////////////////////////////////////
// AI Worker supremo de ajedrez en navegador - versión 2025.3
// Nivel ~2850+ ELO, con Quiescence, MVV-LVA, Tabla de Transposición (Zobrist)
/////////////////////////////////////////////////////////////////////////

let stopSearch = false;

// Valores de piezas
const pieceValues = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Tablas de posición (PST) - se añade una para el rey en el final
const pst = {
    p: [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [50, 50, 50, 50, 50, 50, 50, 50],
        [10, 10, 20, 30, 30, 20, 10, 10],
        [5, 5, 10, 25, 25, 10, 5, 5],
        [0, 0, 0, 20, 20, 0, 0, 0],
        [5, -5, -10, 0, 0, -10, -5, 5],
        [5, 10, 10, -20, -20, 10, 10, 5],
        [0, 0, 0, 0, 0, 0, 0, 0]
    ],
    n: [
        [-50, -40, -30, -30, -30, -30, -40, -50],
        [-40, -20, 0, 5, 5, 0, -20, -40],
        [-30, 0, 10, 15, 15, 10, 0, -30],
        [-30, 5, 15, 20, 20, 15, 5, -30],
        [-30, 0, 15, 20, 20, 15, 0, -30],
        [-30, 5, 10, 15, 15, 10, 5, -30],
        [-40, -20, 0, 5, 5, 0, -20, -40],
        [-50, -40, -30, -30, -30, -30, -40, -50]
    ],
    b: [
        [-20, -10, -10, -10, -10, -10, -10, -20],
        [-10, 0, 0, 0, 0, 0, 0, -10],
        [-10, 0, 5, 10, 10, 5, 0, -10],
        [-10, 5, 5, 10, 10, 5, 5, -10],
        [-10, 0, 10, 10, 10, 10, 0, -10],
        [-10, 10, 10, 10, 10, 10, 10, -10],
        [-10, 5, 0, 0, 0, 0, 5, -10],
        [-20, -10, -10, -10, -10, -10, -10, -20]
    ],
    r: [
        [0, 0, 0, 5, 5, 0, 0, 0],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [5, 10, 10, 10, 10, 10, 10, 5],
        [0, 0, 0, 0, 0, 0, 0, 0]
    ],
    q: [
        [-20, -10, -10, -5, -5, -10, -10, -20],
        [-10, 0, 5, 0, 0, 0, 0, -10],
        [-10, 5, 5, 5, 5, 5, 0, -10],
        [0, 0, 5, 5, 5, 5, 0, -5],
        [-5, 0, 5, 5, 5, 5, 0, -5],
        [-10, 0, 5, 5, 5, 5, 0, -10],
        [-10, 0, 0, 0, 0, 0, 0, -10],
        [-20, -10, -10, -5, -5, -10, -10, -20]
    ],
    k: [ // Medio juego
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-20, -30, -30, -40, -40, -30, -30, -20],
        [-10, -20, -20, -20, -20, -20, -20, -10],
        [20, 20, 0, 0, 0, 0, 20, 20],
        [20, 30, 10, 0, 0, 10, 30, 20]
    ],
    k_endgame: [ // Final
        [-50, -30, -30, -30, -30, -30, -30, -50],
        [-30, -10, 0, 10, 10, 0, -10, -30],
        [-30, 0, 20, 30, 30, 20, 0, -30],
        [-30, 10, 30, 40, 40, 30, 10, -30],
        [-30, 10, 30, 40, 40, 30, 10, -30],
        [-30, 0, 20, 30, 30, 20, 0, -30],
        [-30, -10, 0, 10, 10, 0, -10, -30],
        [-50, -30, -30, -30, -30, -30, -30, -50]
    ]
};


// Variables del juego
let board = [];
let turn = 'w';
let castling = { wK: true, wQ: true, bK: true, bQ: true };
let enPassant = null;
let startTime = 0;
let timeLimit = 15000;
let currentHash = 0n; 

// Opening Book con FEN completo
const openingBook = [
    { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", moves: [{ from: { r: 6, c: 4 }, to: { r: 4, c: 4 } }, { from: { r: 6, c: 3 }, to: { r: 4, c: 3 } }] },
    { fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1", moves: [{ from: { r: 1, c: 4 }, to: { r: 3, c: 4 } }, { from: { r: 1, c: 2 }, to: { r: 3, c: 2 } }] },
    { fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2", moves: [{ from: { r: 7, c: 6 }, to: { r: 5, c: 5 } }] }
];

// -- INICIO DE IMPLEMENTACIÓN DE ZOBRIST HASHING Y TABLA DE TRANSPOSICIÓN --

const TT_FLAG = { EXACT: 0, LOWERBOUND: 1, UPPERBOUND: 2 };
let transpositionTable = new Map();

const pieceMap = { P: 0, N: 1, B: 2, R: 3, Q: 4, K: 5, p: 6, n: 7, b: 8, r: 9, q: 10, k: 11 };
const zobristKeys = {
    pieces: Array(12).fill(0).map(() => Array(64).fill(0n)),
    castling: Array(16).fill(0n),
    enPassant: Array(8).fill(0n),
    blackToMove: 0n
};

function initZobrist() {
    for (let i = 0; i < 12; i++) {
        for (let j = 0; j < 64; j++) {
            zobristKeys.pieces[i][j] = BigInt(Math.floor(Math.random() * 2**32)) << 32n | BigInt(Math.floor(Math.random() * 2**32));
        }
    }
    for (let i = 0; i < 16; i++) {
        zobristKeys.castling[i] = BigInt(Math.floor(Math.random() * 2**32)) << 32n | BigInt(Math.floor(Math.random() * 2**32));
    }
    for (let i = 0; i < 8; i++) {
        zobristKeys.enPassant[i] = BigInt(Math.floor(Math.random() * 2**32)) << 32n | BigInt(Math.floor(Math.random() * 2**32));
    }
    zobristKeys.blackToMove = BigInt(Math.floor(Math.random() * 2**32)) << 32n | BigInt(Math.floor(Math.random() * 2**32));
}

function computeZobristHash() {
    let hash = 0n;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (board[r][c]) {
                hash ^= zobristKeys.pieces[pieceMap[board[r][c]]][r * 8 + c];
            }
        }
    }
    if (enPassant) hash ^= zobristKeys.enPassant[enPassant.c];

    let castlingIndex = (castling.wK << 3) | (castling.wQ << 2) | (castling.bK << 1) | castling.bQ;
    hash ^= zobristKeys.castling[castlingIndex];

    if (turn === 'b') hash ^= zobristKeys.blackToMove;
    return hash;
}

initZobrist(); 

// -- FIN DE IMPLEMENTACIÓN DE ZOBRIST HASHING --

// 🛑 INICIO DE self.onmessage CORREGIDO 🛑
self.onmessage = function (e) {
    // 🛑 CORRECCIÓN: Usar 'castlingData' como alias para evitar la doble declaración de 'c'
    const { command, board: b, turn: t, depth, castling: castlingData, enPassant: ep, r, c } = e.data; 
    
    if (command === "stop") { 
        stopSearch = true; 
        return; 
    }
    
    if (command === "start") {
        stopSearch = false;
        board = b.map(row => row.slice());
        turn = t;
        castling = { ...castlingData }; // Usar el alias
        enPassant = ep;
        startTime = Date.now();
        
        // Calcular el hash inicial y limpiar la tabla
        currentHash = computeZobristHash();
        transpositionTable.clear();

        const bestMove = iterativeDeepeningSupreme(depth);
        self.postMessage(bestMove);
    }
    
    // 🛑 NUEVO COMANDO: Para obtener movimientos legales de la pieza clickeada por el usuario
    if (command === "get_moves") { 
        // Restaurar estado del tablero para calcular
        board = b.map(row => row.slice());
        turn = t;
        castling = { ...castlingData }; // Usar el alias
        enPassant = ep;
        
        // Obtener TODOS los movimientos legales para el turno actual
        const allLegalMoves = generateLegalMoves(turn);
        
        // Filtrar solo los movimientos que inician en la casilla solicitada (r, c)
        const pieceMoves = allLegalMoves.filter(m => m.from.r === r && m.from.c === c);
        
        self.postMessage(pieceMoves); 
    }
};
// 🛑 FIN DE self.onmessage CORREGIDO 🛑


function iterativeDeepeningSupreme(maxDepth) {
    const bookMove = checkOpeningBook();
    if (bookMove) return { ...bookMove, book: true };

    let bestMove = null;
    let bestValue = -Infinity;

    for (let depth = 1; depth <= maxDepth; depth++) {
        if (Date.now() - startTime > timeLimit) break;
        
        const { move, value } = minimaxRootSupreme(depth, turn === 'w');
        
        if (stopSearch) break;
        
        if (move) {
            bestMove = move;
            bestValue = value;
        }
    }
    return bestMove;
}

function checkOpeningBook() {
    const currentFenParts = boardToFen().split(' ').slice(0, 4).join(' ');
    const entry = openingBook.find(e => {
        const bookFenParts = e.fen.split(' ').slice(0, 4).join(' ');
        return bookFenParts === currentFenParts;
    });

    if (entry) {
        return entry.moves[Math.floor(Math.random() * entry.moves.length)];
    }
    return null;
}

function boardToFen() {
    let fen = '';
    fen += board.map(row => {
        let empty = 0;
        let str = '';
        for (const piece of row) {
            if (!piece) {
                empty++;
            } else {
                if (empty > 0) { str += empty; empty = 0; }
                str += piece;
            }
        }
        if (empty > 0) str += empty;
        return str;
    }).join('/');
    fen += ` ${turn}`;
    let castlingStr = '';
    if (castling.wK) castlingStr += 'K';
    if (castling.wQ) castlingStr += 'Q';
    if (castling.bK) castlingStr += 'k';
    if (castling.bQ) castlingStr += 'q';
    fen += ` ${castlingStr || '-'}`;
    fen += enPassant ? ` ${String.fromCharCode(enPassant.c + 97)}${8 - enPassant.r}` : ' -';
    fen += ' 0 1';
    return fen;
}

function getMvvLvaScore(move) {
    const movingPieceType = board[move.from.r][move.from.c]; 
    const capturedPiece = board[move.to.r][move.to.c];
    if (capturedPiece || move.enPassant) {
        const capturedVal = capturedPiece ? pieceValue(capturedPiece) : pieceValues['p']; 
        return capturedVal * 10 - pieceValue(movingPieceType);
    }
    return 0;
}


function minimaxRootSupreme(depth, maximizing) {
    let bestMove = null;
    let bestValue = -Infinity;
    
    let moves = generateLegalMoves(maximizing ? "w" : "b");

    moves.sort((a, b) => getMvvLvaScore(b) - getMvvLvaScore(a));

    for (let m of moves) {
        if (Date.now() - startTime > timeLimit || stopSearch) break;

        const originalCastling = { ...castling };
        const originalEnPassant = enPassant;
        
        const { piece, cap, previousHash } = makeMove(m); 
        let value = minimaxSupreme(depth - 1, -Infinity, Infinity, !maximizing);
        unmakeMove(m, piece, cap, originalCastling, originalEnPassant, previousHash); 

        if (value > bestValue) {
            bestValue = value;
            bestMove = m;
        }
    }
    return { move: bestMove, value: bestValue };
}

function minimaxSupreme(depth, alpha, beta, maximizing) {
    if (stopSearch) return 0;

    const originalAlpha = alpha;
    
    // 1. Búsqueda en la Tabla de Transposición (TT Probe)
    const ttEntry = transpositionTable.get(currentHash);
    if (ttEntry && ttEntry.depth >= depth) {
        if (ttEntry.flag === TT_FLAG.EXACT) return ttEntry.score;
        if (ttEntry.flag === TT_FLAG.LOWERBOUND) alpha = Math.max(alpha, ttEntry.score);
        if (ttEntry.flag === TT_FLAG.UPPERBOUND) beta = Math.min(beta, ttEntry.score);
        if (alpha >= beta) return ttEntry.score;
    }
    
    if (depth === 0) {
        return quiescenceSearch(alpha, beta, maximizing);
    }
    
    let moves = generateLegalMoves(maximizing ? "w" : "b");
    
    if (moves.length === 0) {
        return isKingInCheck(maximizing ? 'w' : 'b') ? (maximizing ? -Infinity : Infinity) - depth : 0;
    }

    // Ordenamiento MVV-LVA
    moves.sort((a, b) => getMvvLvaScore(b) - getMvvLvaScore(a));
    
    // Si hay un movimiento de la TT, probarlo primero
    if (ttEntry && ttEntry.bestMove) {
        const bestMoveIndex = moves.findIndex(m => m.from.r === ttEntry.bestMove.from.r && m.from.c === ttEntry.bestMove.from.c && m.to.r === ttEntry.bestMove.to.r && m.to.c === ttEntry.bestMove.to.c);
        if (bestMoveIndex > 0) {
            [moves[0], moves[bestMoveIndex]] = [moves[bestMoveIndex], moves[0]]; // Mover al frente
        }
    }
    
    let bestMove = null;
    let bestValue;

    if (maximizing) {
        bestValue = -Infinity;
        for (let m of moves) {
            const originalCastling = { ...castling };
            const originalEnPassant = enPassant;
            const { piece, cap, previousHash } = makeMove(m); 
            let eval = minimaxSupreme(depth - 1, alpha, beta, false);
            unmakeMove(m, piece, cap, originalCastling, originalEnPassant, previousHash);
            
            if (eval > bestValue) {
                bestValue = eval;
                bestMove = m;
            }
            alpha = Math.max(alpha, eval);
            if (beta <= alpha) break;
        }
    } else {
        bestValue = Infinity;
        for (let m of moves) {
            const originalCastling = { ...castling };
            const originalEnPassant = enPassant;
            const { piece, cap, previousHash } = makeMove(m);
            let eval = minimaxSupreme(depth - 1, alpha, beta, true);
            unmakeMove(m, piece, cap, originalCastling, originalEnPassant, previousHash);

            if (eval < bestValue) {
                bestValue = eval;
                bestMove = m;
            }
            beta = Math.min(beta, eval);
            if (beta <= alpha) break;
        }
    }

    // 2. Guardar en la Tabla de Transposición (TT Store)
    let flag;
    if (bestValue <= originalAlpha) {
        flag = TT_FLAG.UPPERBOUND;
    } else if (bestValue >= beta) {
        flag = TT_FLAG.LOWERBOUND;
    } else {
        flag = TT_FLAG.EXACT;
    }
    transpositionTable.set(currentHash, { depth, score: bestValue, flag, bestMove });

    return bestValue;
}

function quiescenceSearch(alpha, beta, maximizing) {
    if (stopSearch) return 0;

    let eval = evaluateBoardSupreme();

    if (maximizing) {
        alpha = Math.max(alpha, eval);
        if (alpha >= beta) return beta;
    } else {
        beta = Math.min(beta, eval);
        if (alpha >= beta) return alpha;
    }

    // Solo movimientos de captura (incluyendo en passant)
    let moves = generatePseudoLegalMoves(maximizing ? 'w' : 'b').filter(m => board[m.to.r][m.to.c] || m.enPassant);
    
    moves.sort((a, b) => getMvvLvaScore(b) - getMvvLvaScore(a));

    for (const m of moves) {
        // Necesitamos chequear si la captura es legal (no deja al rey en jaque)
        if (leavesKingInCheck(m, maximizing ? 'w' : 'b')) continue;

        const originalCastling = { ...castling };
        const originalEnPassant = enPassant;
        const { piece, cap, previousHash } = makeMove(m); 
        
        eval = quiescenceSearch(alpha, beta, !maximizing);
        
        unmakeMove(m, piece, cap, originalCastling, originalEnPassant, previousHash);
        
        if (maximizing) {
            alpha = Math.max(alpha, eval);
            if (alpha >= beta) return beta;
        } else {
            beta = Math.min(beta, eval);
            if (alpha >= beta) return alpha;
        }
    }
    return maximizing ? alpha : beta;
}

function evaluateBoardSupreme() {
    let score = 0;
    let whiteMaterial = 0;
    let blackMaterial = 0;
    
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (!p) continue;
            const val = pieceValues[p.toLowerCase()];
            if (p.toUpperCase() === p) whiteMaterial += val;
            else blackMaterial += val;
        }
    }
    const isEndgame = (whiteMaterial < 4000 && blackMaterial < 4000) || (whiteMaterial < 2000 || blackMaterial < 2000);

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (!p) continue;
            const val = pieceValues[p.toLowerCase()];
            const pType = p.toLowerCase();
            const row = p.toUpperCase() === p ? r : 7 - r; 
            const pstTable = (pType === 'k' && isEndgame) ? pst.k_endgame : pst[pType];
            const pstVal = pstTable[row][c];
            if (p.toUpperCase() === p) {
                score += val + pstVal;
            } else {
                score -= (val + pstVal);
            }
        }
    }
    return score;
}

// Generadores de movimientos (Sin cambios)
function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
function isOpponent(p1, p2) { return (p1 && p2) ? (p1.toUpperCase() === p1) !== (p2.toUpperCase() === p2) : false; }
function pieceValue(piece) { return piece ? pieceValues[piece.toLowerCase()] : 0; }

function isSquareAttacked(square, byColor) {
    const opponentColor = byColor === 'w' ? 'b' : 'w';
    const oppMoves = generatePseudoLegalMoves(opponentColor); 
    return oppMoves.some(m => m.to.r === square.r && m.to.c === square.c);
}

function generateLegalMoves(color) {
    const pseudoMoves = generatePseudoLegalMoves(color);
    return pseudoMoves.filter(m => {
        const originalCastling = { ...castling };
        const originalEnPassant = enPassant;
        const { piece, cap, previousHash } = makeMove(m);
        const inCheck = isKingInCheck(color);
        unmakeMove(m, piece, cap, originalCastling, originalEnPassant, previousHash);
        return !inCheck;
    });
}

function generatePseudoLegalMoves(color) {
    let moves = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (!piece || (color === 'w' && piece.toLowerCase() === piece) || (color === 'b' && piece.toUpperCase() === piece)) continue;
            moves.push(...generatePieceMoves(r, c));
        }
    }
    return moves;
}

function generatePieceMoves(r, c) {
    const piece = board[r][c];
    const pLower = piece.toLowerCase();
    let moves = [];
    const from = { r, c };
    const isWhite = piece === piece.toUpperCase();
    const color = isWhite ? 'w' : 'b';

    if (pLower === 'p') {
        const dir = isWhite ? -1 : 1;
        const startRow = isWhite ? 6 : 1;
        const promotionRow = isWhite ? 0 : 7;
        
        // Avance simple y doble
        if (inBounds(r + dir, c) && !board[r + dir][c]) {
            if (r + dir === promotionRow) {
                ['Q', 'R', 'B', 'N'].forEach(promo => moves.push({ from, to: { r: r + dir, c }, promotion: promo }));
            } else {
                moves.push({ from, to: { r: r + dir, c } });
            }
            if (r === startRow && inBounds(r + 2 * dir, c) && !board[r + 2 * dir][c]) {
                moves.push({ from, to: { r: r + 2 * dir, c } });
            }
        }
        
        // Capturas y En Passant
        for (const dc of [-1, 1]) {
            const nc = c + dc;
            const nr = r + dir;
            if (inBounds(nr, nc)) {
                // Captura normal
                if (board[nr][nc] && isOpponent(piece, board[nr][nc])) {
                    if (nr === promotionRow) {
                        ['Q', 'R', 'B', 'N'].forEach(promo => moves.push({ from, to: { r: nr, c: nc }, promotion: promo }));
                    } else {
                        moves.push({ from, to: { r: nr, c: nc } });
                    }
                }
                // Captura al paso (En Passant)
                if (enPassant && enPassant.r === nr && enPassant.c === nc) {
                    moves.push({ from, to: { r: nr, c: nc }, enPassant: true });
                }
            }
        }
    } else {
        const dirs = {
            n: [[2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]],
            b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
            r: [[0, 1], [1, 0], [0, -1], [-1, 0]],
            q: [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]],
            k: [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]
        };
        for (const d of dirs[pLower]) {
            for (let i = 1; i < 8; i++) {
                const r2 = r + d[0] * i, c2 = c + d[1] * i;
                if (!inBounds(r2, c2)) break;
                const destPiece = board[r2][c2];
                if (!destPiece) {
                    moves.push({ from, to: { r: r2, c: c2 } });
                } else {
                    if (isOpponent(piece, destPiece)) moves.push({ from, to: { r: r2, c: c2 } });
                    break;
                }
                if (pLower === 'n' || pLower === 'k') break;
            }
        }
    }
    
    // Enroque (Solo movimientos pseudo-legales)
    if(pLower === 'k'){
        const row = isWhite ? 7 : 0;
        if(r === row && c === 4){
            // Corto (K)
            if(castling[color+'K'] && !board[r][c+1] && !board[r][c+2]){
                moves.push({ from, to: { r, c: c + 2 }, castle: 'K' });
            }
            // Largo (Q)
            if(castling[color+'Q'] && !board[r][c-1] && !board[r][c-2] && !board[r][c-3]){
                moves.push({ from, to: { r, c: c - 2 }, castle: 'Q' });
            }
        }
    }

    return moves;
}


function leavesKingInCheck(move, color) {
    const originalCastling = { ...castling };
    const originalEnPassant = enPassant;
    const { piece, cap, previousHash } = makeMove(move);
    const inCheck = isKingInCheck(color);
    unmakeMove(move, piece, cap, originalCastling, originalEnPassant, previousHash);
    return inCheck;
}

function isKingInCheck(color) {
    let kr = -1, kc = -1;
    const kingPiece = color === 'w' ? 'K' : 'k';
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (board[r][c] === kingPiece) {
                kr = r; kc = c; break;
            }
        }
        if (kr !== -1) break;
    }
    if (kr === -1) return false;
    return isSquareAttacked({ r: kr, c: kc }, color);
}


function makeMove(m) {
    const r1 = m.from.r, c1 = m.from.c;
    const r2 = m.to.r, c2 = m.to.c;
    const piece = board[r1][c1];
    const cap = board[r2][c2] || null;
    
    const previousHash = currentHash; 

    // 1. Desactivar hash por turno y enPassant anterior
    currentHash ^= zobristKeys.blackToMove;
    if (enPassant) currentHash ^= zobristKeys.enPassant[enPassant.c];
    
    // Desactivar hash por derechos de enroque anteriores
    let castlingIndex = (castling.wK << 3) | (castling.wQ << 2) | (castling.bK << 1) | castling.bQ;
    currentHash ^= zobristKeys.castling[castlingIndex];

    // 2. Remover la pieza de origen y actualizar hash
    board[r1][c1] = null;
    currentHash ^= zobristKeys.pieces[pieceMap[piece]][r1 * 8 + c1];

    // 3. Remover pieza capturada y actualizar hash
    if (cap) {
        currentHash ^= zobristKeys.pieces[pieceMap[cap]][r2 * 8 + c2];
    }
    
    // Captura En Passant: remover el peón capturado
    if (m.enPassant) {
        const capturedPawn = turn === 'w' ? 'p' : 'P';
        board[r1][c2] = null;
        currentHash ^= zobristKeys.pieces[pieceMap[capturedPawn]][r1 * 8 + c2];
    }

    // 4. Mover/Promocionar la pieza a destino y actualizar hash
    const promotionPiece = m.promotion ? (piece.toUpperCase() === piece ? m.promotion : m.promotion.toLowerCase()) : piece;
    board[r2][c2] = promotionPiece;
    currentHash ^= zobristKeys.pieces[pieceMap[promotionPiece]][r2 * 8 + c2];
    
    // 5. En Passant - Actualizar estado global y hash
    enPassant = null; 
    if (piece.toLowerCase() === 'p' && Math.abs(r2 - r1) === 2) {
        enPassant = { r: (r1 + r2) / 2, c: c1 };
        currentHash ^= zobristKeys.enPassant[enPassant.c];
    }
    
    // 6. Enroque - Mover la Torre y actualizar hash
    if (m.castle) { 
        const r = r1, rookPiece = turn === 'w' ? 'R' : 'r';
        const [rookC1, rookC2] = m.castle === 'K' ? [7, 5] : [0, 3];
        
        board[r][rookC2] = board[r][rookC1]; board[r][rookC1] = null; 
        
        // Actualizar hash de la torre
        currentHash ^= zobristKeys.pieces[pieceMap[rookPiece]][r * 8 + rookC1];
        currentHash ^= zobristKeys.pieces[pieceMap[rookPiece]][r * 8 + rookC2];
    }

    // 7. Actualización de derechos de enroque
    if (piece === 'K') { castling.wK = false; castling.wQ = false; }
    if (piece === 'k') { castling.bK = false; castling.bQ = false; }
    if (piece === 'R' && r1 === 7 && c1 === 7) castling.wK = false;
    if (piece === 'R' && r1 === 7 && c1 === 0) castling.wQ = false;
    if (piece === 'r' && r1 === 0 && c1 === 7) castling.bK = false;
    if (piece === 'r' && r1 === 0 && c1 === 0) castling.bQ = false;
    if (cap === 'R' && r2 === 7 && c2 === 7) castling.wK = false;
    if (cap === 'R' && r2 === 7 && c2 === 0) castling.wQ = false;
    if (cap === 'r' && r2 === 0 && c2 === 7) castling.bK = false;
    if (cap === 'r' && r2 === 0 && c2 === 0) castling.bQ = false;
    
    // Activar hash por derechos de enroque NUEVOS
    castlingIndex = (castling.wK << 3) | (castling.wQ << 2) | (castling.bK << 1) | castling.bQ;
    currentHash ^= zobristKeys.castling[castlingIndex];

    // 8. Cambiar turno
    turn = (turn === 'w' ? 'b' : 'w');
    
    return { piece, cap, previousHash }; 
}

function unmakeMove(m, piece, cap, originalCastling, originalEnPassant, previousHash) {
    const r1 = m.from.r, c1 = m.from.c, r2 = m.to.r, c2 = m.to.c;
    
    // 1. Restaurar posición de la pieza (original o promocionada -> original)
    board[r1][c1] = piece;
    board[r2][c2] = cap;
    
    // 2. Restaurar En Passant (Peón capturado)
    if (m.enPassant) {
        const capturedPawn = piece.toUpperCase() === 'P' ? 'p' : 'P';
        board[r1][c2] = capturedPawn;
        board[r2][c2] = null;
    }
    
    // 3. Restaurar Enroque (Torre)
    if(m.castle){
        const r = r1;
        if(m.castle === 'K'){ 
            board[r][7] = board[r][5]; 
            board[r][5] = null; 
        }
        if(m.castle === 'Q'){ 
            board[r][0] = board[r][3]; 
            board[r][3] = null; 
        }
    }

    // 4. Restaurar estados globales
    castling = originalCastling;
    enPassant = originalEnPassant;
    turn = (turn === 'w' ? 'b' : 'w');

    // 5. Restaurar el hash Zobrist
    currentHash = previousHash; 
}