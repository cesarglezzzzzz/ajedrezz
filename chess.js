// =========================================================================
// CHESS.JS - Lógica de Interfaz de Usuario y Comunicación con el AI Worker
// Versión Final: Coordinada con el aiWorker.js (v2025.3)
// =========================================================================

const AI_WORKER = new Worker('aiWorker.js');

// --- ESTADO INICIAL DEL JUEGO ---
let board = [
    ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
    ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
    ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']
];
let turn = 'w';
let castling = { wK: true, wQ: true, bK: true, bQ: true };
let enPassant = null;
let selectedSquare = null;
let isAITurn = false;
const AI_DEPTH = 6; // Nivel de dificultad

let legalMovesCache = []; // Almacena los movimientos legales de la pieza seleccionada

// --- ELEMENTOS DE LA UI ---
const boardElement = document.getElementById('chessboard');
const statusElement = document.getElementById('status');

// ---------------------------------------------------------------------------
// A. RENDERIZADO DEL TABLERO
// ---------------------------------------------------------------------------

function initializeBoard() {
    if (boardElement) {
        boardElement.innerHTML = ''; 
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const square = document.createElement('div');
                square.className = `square ${(r + c) % 2 === 0 ? 'light' : 'dark'}`;
                square.dataset.r = r;
                square.dataset.c = c;
                square.addEventListener('click', handleSquareClick);
                boardElement.appendChild(square);
            }
        }
    }
    drawBoard();
    updateStatus();
    // Si quieres que la IA empiece, descomenta:
    // isAITurn = true;
    // setTimeout(requestAIMove, 100); 
}

function drawBoard() {
    document.querySelectorAll('.square').forEach(sq => {
        const r = parseInt(sq.dataset.r);
        const c = parseInt(sq.dataset.c);
        const piece = board[r][c];
        
        sq.className = `square ${(r + c) % 2 === 0 ? 'light' : 'dark'}`;
        sq.textContent = '';
        sq.style.cursor = 'default';

        if (piece) {
            sq.textContent = getPieceSymbol(piece); 
            sq.style.cursor = 'pointer';
        }
        
        // Aplica selección
        if (selectedSquare && selectedSquare.r === r && selectedSquare.c === c) {
            sq.classList.add('selected');
        }
        // Aplica resaltado de movimientos legales
        if (legalMovesCache.some(m => m.to.r === r && m.to.c === c)) {
            sq.classList.add('highlight');
        }
    });
}

function getPieceSymbol(piece) {
    const symbols = { 
        'P': '♙', 'N': '♘', 'B': '♗', 'R': '♖', 'Q': '♕', 'K': '♔',
        'p': '♟︎', 'n': '♞', 'b': '♝', 'r': '♜', 'q': '♛', 'k': '♚'
    };
    return symbols[piece] || '';
}

// ---------------------------------------------------------------------------
// B. MANEJO DE INTERACCIÓN Y MOVIMIENTOS
// ---------------------------------------------------------------------------

function handleSquareClick(event) {
    if (isAITurn) return;

    const target = event.target.closest('.square');
    if (!target) return;
    
    const r = parseInt(target.dataset.r);
    const c = parseInt(target.dataset.c);
    const piece = board[r][c];

    if (selectedSquare) {
        // Intentar realizar el movimiento
        // Buscamos el objeto movimiento completo en el caché
        const actualMove = legalMovesCache.find(m => m.to.r === r && m.to.c === c);

        if (actualMove) {
            // El movimiento es legal
            // Manejar promoción si es necesario (el Worker devuelve la pieza, pero aquí solo necesitamos el destino)
            if (actualMove.promotion) {
                // Aquí podrías mostrar un diálogo al usuario para elegir Q, R, B, N
                // Por simplicidad, asumiremos Q (Queen) como elección por defecto.
                // Nota: El Worker ya lo maneja si se le pasa el objeto move completo.
                actualMove.promotion = 'Q'; 
            }

            performMove(actualMove);
            selectedSquare = null;
            legalMovesCache = [];
            
            // INICIAR TURNO DE LA IA
            if (!isGameOver()) {
                isAITurn = true;
                setTimeout(requestAIMove, 50); 
            }
        } else {
            // Clic en otra pieza propia o deselección
            if (piece && isMyPiece(piece)) {
                selectedSquare = { r, c };
                requestLegalMoves(selectedSquare);
            } else {
                selectedSquare = null;
                legalMovesCache = [];
            }
        }
    } else {
        // Seleccionar una pieza si es de mi color
        if (piece && isMyPiece(piece)) {
            selectedSquare = { r, c };
            requestLegalMoves(selectedSquare);
        }
    }
    drawBoard();
}

function isMyPiece(piece) {
    return (turn === 'w' && piece.toUpperCase() === piece) || (turn === 'b' && piece.toLowerCase() === piece);
}

function requestLegalMoves(sq) {
    legalMovesCache = [];
    drawBoard();
    
    // El worker calculará los movimientos legales para la pieza en (r, c)
    AI_WORKER.postMessage({
        command: "get_moves",
        r: sq.r, 
        c: sq.c,
        turn: turn,
        board: board,
        castling: castling,
        enPassant: enPassant
        // No necesita depth aquí
    });
}

function performMove(move) {
    const { from, to } = move;
    const piece = board[from.r][from.c];
    
    // 1. Manejar Captura al Paso
    if (move.enPassant) {
        const capturedRow = from.r;
        const capturedCol = to.c;
        board[capturedRow][capturedCol] = null;
    }
    
    // 2. Manejar Enroque
    if (move.castle) {
        const row = from.r;
        const [rookC1, rookC2] = move.castle === 'K' ? [7, 5] : [0, 3]; 
        board[row][rookC2] = board[row][rookC1];
        board[row][rookC1] = null;
    }
    
    // 3. Mover y Promocionar
    let movedPiece = piece;
    if (move.promotion) {
        movedPiece = turn === 'w' ? move.promotion.toUpperCase() : move.promotion.toLowerCase();
    }
    board[to.r][to.c] = movedPiece;
    board[from.r][from.c] = null;

    // 4. Actualizar estado de En Passant
    enPassant = null;
    if (piece.toLowerCase() === 'p' && Math.abs(from.r - to.r) === 2) {
        enPassant = { r: (from.r + to.r) / 2, c: from.c };
    }

    // 5. Actualizar Derechos de Enroque (simplificado)
    if (piece === 'K') { castling.wK = false; castling.wQ = false; }
    if (piece === 'k') { castling.bK = false; castling.bQ = false; }
    if (piece === 'R' && from.r === 7 && from.c === 7) castling.wK = false;
    // ... (El worker se encarga de las actualizaciones de hash, pero el estado global se mantiene aquí)

    // 6. Cambiar turno
    turn = turn === 'w' ? 'b' : 'w';
    updateStatus();
    drawBoard();
}

function isGameOver() {
    // Implementación mínima. La lógica de mate/ahogado se haría consultando al worker.
    return false;
}

function updateStatus() {
    if (statusElement) {
        statusElement.innerHTML = `Turno: <b>${turn === 'w' ? 'Blancas' : 'Negras'}</b>. ${isAITurn ? 'IA está pensando...' : '¡Tu turno!'}`;
    }
}

// ---------------------------------------------------------------------------
// C. COMUNICACIÓN CON EL AI WORKER
// ---------------------------------------------------------------------------

function requestAIMove() {
    updateStatus();
    
    AI_WORKER.postMessage({
        command: "start",
        board: board,
        turn: turn,
        castling: castling,
        enPassant: enPassant,
        depth: AI_DEPTH
    });
}

AI_WORKER.onmessage = function (e) {
    const data = e.data;

    if (Array.isArray(data)) {
        // El Worker devolvió la lista de movimientos legales ('get_moves')
        legalMovesCache = data;
        drawBoard(); 
    }
    else if (data && data.from && data.to) {
        // El Worker devolvió el mejor movimiento ('start')
        console.log(`IA mueve: ${JSON.stringify(data.from)} a ${JSON.stringify(data.to)}`);
        
        performMove(data);
        isAITurn = false;
    } else if (data === null) {
        // Posiblemente no hay movimientos legales (Juego terminado: mate o ahogado)
        console.warn("Juego terminado o Worker no encontró movimiento.");
        isAITurn = false;
    } else {
        console.error("Worker devolvió un dato inesperado:", data);
        isAITurn = false;
    }
    updateStatus();
    drawBoard();
};

AI_WORKER.onerror = function(error) {
    console.error('Error en el AI Worker:', error);
    isAITurn = false;
    updateStatus();
};

// ---------------------------------------------------------------------------
// D. INICIALIZACIÓN
// ---------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', initializeBoard);