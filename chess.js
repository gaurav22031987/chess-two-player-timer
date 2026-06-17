'use strict';

// ── Piece symbols ─────────────────────────────────────────────────────────────
const SYMBOLS = {
  K:'♔', Q:'♕', R:'♖', B:'♗', N:'♘', P:'♙',
  k:'♚', q:'♛', r:'♜', b:'♝', n:'♞', p:'♟'
};

const INITIAL = [
  ['r','n','b','q','k','b','n','r'],
  ['p','p','p','p','p','p','p','p'],
  [null,null,null,null,null,null,null,null],
  [null,null,null,null,null,null,null,null],
  [null,null,null,null,null,null,null,null],
  [null,null,null,null,null,null,null,null],
  ['P','P','P','P','P','P','P','P'],
  ['R','N','B','Q','K','B','N','R']
];

// ── Helpers ──────────────────────────────────────────────────────────────────
const isUpper = p => p && p === p.toUpperCase();
const isLower = p => p && p === p.toLowerCase();
const colorOf = p => !p ? null : (isUpper(p) ? 'white' : 'black');
const opponent = c => c === 'white' ? 'black' : 'white';
const inBounds = (r,c) => r>=0 && r<8 && c>=0 && c<8;
const cloneBoard = b => b.map(r => [...r]);

// ── Move generation ──────────────────────────────────────────────────────────
function pseudoMoves(board, row, col, enPassant, castling) {
  const piece = board[row][col];
  if (!piece) return [];
  const type = piece.toLowerCase();
  const color = colorOf(piece);
  const moves = [];

  const add = (r, c, kind='normal') => moves.push({r, c, kind});
  const enemy = p => p && colorOf(p) !== color;
  const empty = (r,c) => inBounds(r,c) && !board[r][c];

  // ── Pawn ──
  if (type === 'p') {
    const dir = color === 'white' ? -1 : 1;
    const start = color === 'white' ? 6 : 1;

    if (inBounds(row+dir, col) && !board[row+dir][col]) {
      add(row+dir, col);
      if (row === start && !board[row+2*dir][col]) add(row+2*dir, col, 'double');
    }
    for (const dc of [-1,1]) {
      const nr=row+dir, nc=col+dc;
      if (!inBounds(nr,nc)) continue;
      if (enemy(board[nr][nc])) add(nr, nc, 'capture');
      if (enPassant && enPassant.r===nr && enPassant.c===nc) add(nr,nc,'ep');
    }
  }

  // ── Knight ──
  if (type === 'n') {
    for (const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const nr=row+dr, nc=col+dc;
      if (inBounds(nr,nc) && colorOf(board[nr][nc])!==color) add(nr,nc,board[nr][nc]?'capture':'normal');
    }
  }

  // ── Sliding ──
  const slide = (dirs) => {
    for (const [dr,dc] of dirs) {
      let nr=row+dr, nc=col+dc;
      while (inBounds(nr,nc)) {
        if (!board[nr][nc]) { add(nr,nc); }
        else { if (enemy(board[nr][nc])) add(nr,nc,'capture'); break; }
        nr+=dr; nc+=dc;
      }
    }
  };
  if (type==='b') slide([[-1,-1],[-1,1],[1,-1],[1,1]]);
  if (type==='r') slide([[-1,0],[1,0],[0,-1],[0,1]]);
  if (type==='q') slide([[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]);

  // ── King ──
  if (type === 'k') {
    for (const [dr,dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
      const nr=row+dr, nc=col+dc;
      if (inBounds(nr,nc) && colorOf(board[nr][nc])!==color) add(nr,nc,board[nr][nc]?'capture':'normal');
    }
    // Castling
    const kr = color==='white'?7:0;
    if (row===kr && col===4) {
      const c = castling[color];
      if (c.k && !board[kr][5] && !board[kr][6] && board[kr][7]?.toLowerCase()==='r') add(kr,6,'castle-k');
      if (c.q && !board[kr][3] && !board[kr][2] && !board[kr][1] && board[kr][0]?.toLowerCase()==='r') add(kr,2,'castle-q');
    }
  }

  return moves;
}

function applyMove(board, fr, fc, tr, tc, kind) {
  const b = cloneBoard(board);
  const piece = b[fr][fc];
  b[tr][tc] = piece;
  b[fr][fc] = null;
  if (kind==='ep') b[fr][tc] = null;
  if (kind==='castle-k') { b[fr][5]=b[fr][7]; b[fr][7]=null; }
  if (kind==='castle-q') { b[fr][3]=b[fr][0]; b[fr][0]=null; }
  // Auto-queen promotion placeholder (real promotion handled in UI)
  if (piece==='P'&&tr===0) b[tr][tc]='Q';
  if (piece==='p'&&tr===7) b[tr][tc]='q';
  return b;
}

function applyPromotion(board, tr, tc, promoPiece) {
  const b = cloneBoard(board);
  b[tr][tc] = promoPiece;
  return b;
}

function isAttacked(board, r, c, byColor, enPassant, castling) {
  // Check if any piece of byColor attacks (r,c)
  for (let pr=0;pr<8;pr++) for (let pc=0;pc<8;pc++) {
    const p = board[pr][pc];
    if (!p || colorOf(p)!==byColor) continue;
    const ep = null; // en passant irrelevant for attack checks
    const mvs = pseudoMoves(board, pr, pc, ep, castling);
    if (mvs.some(m=>m.r===r&&m.c===c)) return true;
  }
  return false;
}

function findKing(board, color) {
  const king = color==='white'?'K':'k';
  for (let r=0;r<8;r++) for (let c=0;c<8;c++) if (board[r][c]===king) return {r,c};
  return null;
}

function inCheck(board, color, enPassant, castling) {
  const k = findKing(board, color);
  if (!k) return false;
  return isAttacked(board, k.r, k.c, opponent(color), enPassant, castling);
}

function legalMoves(board, fr, fc, enPassant, castling, color) {
  const piece = board[fr][fc];
  if (!piece || colorOf(piece)!==color) return [];
  const pseudo = pseudoMoves(board, fr, fc, enPassant, castling);
  const opp = opponent(color);
  return pseudo.filter(m => {
    // Castling: can't castle through/while in check
    if (m.kind==='castle-k'||m.kind==='castle-q') {
      if (inCheck(board, color, enPassant, castling)) return false;
      const kr = color==='white'?7:0;
      const midCol = m.kind==='castle-k'?5:3;
      if (isAttacked(board, kr, midCol, opp, enPassant, castling)) return false;
    }
    const nb = applyMove(board, fr, fc, m.r, m.c, m.kind);
    return !inCheck(nb, color, null, castling);
  });
}

function allLegalMoves(board, color, enPassant, castling) {
  const result = [];
  for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
    const p = board[r][c];
    if (p && colorOf(p)===color) {
      const mvs = legalMoves(board, r, c, enPassant, castling, color);
      mvs.forEach(m => result.push({fr:r,fc:c,...m}));
    }
  }
  return result;
}

// ── Chess Game ───────────────────────────────────────────────────────────────
class Chess {
  constructor() {
    this.board = null;
    this.current = 'white';
    this.timers = {white:120, black:120};
    this.timerInterval = null;
    this.enPassant = null;
    this.castling = {white:{k:true,q:true}, black:{k:true,q:true}};
    this.selected = null;
    this.highlights = [];
    this.lastMove = null;
    this.gameOver = false;
    this.captured = {white:[], black:[]};
    this.pendingPromo = null;
    this.initDOM();
    this.newGame();
  }

  initDOM() {
    this.boardEl = document.getElementById('board');
    this.statusEl = document.getElementById('status-bar');
    this.modalEl = document.getElementById('modal');
    this.promoEl = document.getElementById('promo-modal');
  }

  newGame() {
    clearInterval(this.timerInterval);
    this.board = INITIAL.map(r=>[...r]);
    this.current = 'white';
    this.timers = {white:120, black:120};
    this.enPassant = null;
    this.castling = {white:{k:true,q:true}, black:{k:true,q:true}};
    this.selected = null;
    this.highlights = [];
    this.lastMove = null;
    this.gameOver = false;
    this.captured = {white:[], black:[]};
    this.pendingPromo = null;
    this.modalEl.classList.add('hidden');
    this.promoEl.classList.add('hidden');
    this.renderBoard();
    this.updatePanels();
    this.updateCaptured();
    this.startTimer();
  }

  resign() {
    if (this.gameOver) return;
    const winner = opponent(this.current);
    this.endGame(`${cap(winner)} wins!`, `${cap(this.current)} resigned.`, winner==='white'?'♔':'♚');
  }

  startTimer() {
    clearInterval(this.timerInterval);
    this.timerInterval = setInterval(()=>{
      if (this.gameOver || this.pendingPromo) return;
      this.timers[this.current]--;
      this.renderTimers();
      if (this.timers[this.current] <= 0) {
        this.timers[this.current] = 0;
        this.renderTimers();
        const winner = opponent(this.current);
        this.endGame(`${cap(winner)} wins on time!`, `${cap(this.current)} ran out of time.`, winner==='white'?'♔':'♚');
      }
    }, 1000);
  }

  renderTimers() {
    ['white','black'].forEach(c=>{
      const t = this.timers[c];
      const m = Math.floor(t/60);
      const s = t%60;
      document.getElementById(`timer-${c}`).textContent = `${m}:${s.toString().padStart(2,'0')}`;
      const box = document.getElementById(`timer-box-${c}`);
      const panel = document.getElementById(`panel-${c}`);
      if (t<=30 && c===this.current && !this.gameOver) {
        panel.classList.add('low-time');
      } else {
        panel.classList.remove('low-time');
      }
    });
  }

  updatePanels() {
    ['white','black'].forEach(c=>{
      const panel = document.getElementById(`panel-${c}`);
      panel.classList.toggle('active', c===this.current && !this.gameOver);
      panel.classList.remove('low-time');
    });
    this.renderTimers();
  }

  updateCaptured() {
    // White captured black pieces
    document.getElementById('captured-black-by-white').textContent =
      this.captured.white.map(p=>SYMBOLS[p]).join('');
    // Black captured white pieces
    document.getElementById('captured-white-by-black').textContent =
      this.captured.black.map(p=>SYMBOLS[p]).join('');
  }

  // ── Board rendering ──────────────────────────────────────────────────────
  renderBoard() {
    this.boardEl.innerHTML = '';
    const legal = this.selected ? legalMoves(this.board, this.selected.r, this.selected.c, this.enPassant, this.castling, this.current) : [];
    const legalSet = new Set(legal.map(m=>`${m.r},${m.c}`));
    const legalCapSet = new Set(legal.filter(m=>m.kind==='capture'||m.kind==='ep').map(m=>`${m.r},${m.c}`));
    const kingPos = inCheck(this.board, this.current, this.enPassant, this.castling) ? findKing(this.board, this.current) : null;

    for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
      const sq = document.createElement('div');
      sq.className = `square ${(r+c)%2===0?'light':'dark'}`;
      sq.dataset.r = r; sq.dataset.c = c;

      if (this.selected && this.selected.r===r && this.selected.c===c) sq.classList.add('selected');
      if (legalCapSet.has(`${r},${c}`)) sq.classList.add('legal-capture');
      else if (legalSet.has(`${r},${c}`)) sq.classList.add('legal-move');
      if (this.lastMove && ((this.lastMove.fr===r&&this.lastMove.fc===c)||(this.lastMove.tr===r&&this.lastMove.tc===c))) sq.classList.add('last-move');
      if (kingPos && kingPos.r===r && kingPos.c===c) sq.classList.add('in-check');

      const piece = this.board[r][c];
      if (piece) {
        const span = document.createElement('span');
        span.className = `piece ${isUpper(piece)?'white-piece':'black-piece'}`;
        span.textContent = SYMBOLS[piece];
        sq.appendChild(span);
      }

      sq.addEventListener('click', ()=>this.handleClick(r,c));
      this.boardEl.appendChild(sq);
    }
  }

  // ── Click handler ────────────────────────────────────────────────────────
  handleClick(r, c) {
    if (this.gameOver || this.pendingPromo) return;

    const piece = this.board[r][c];

    // If something selected
    if (this.selected) {
      const moves = legalMoves(this.board, this.selected.r, this.selected.c, this.enPassant, this.castling, this.current);
      const move = moves.find(m=>m.r===r&&m.c===c);

      if (move) {
        this.executeMove(this.selected.r, this.selected.c, r, c, move.kind);
        return;
      }

      // Click own piece — reselect
      if (piece && colorOf(piece)===this.current) {
        this.selected = {r,c};
        this.renderBoard();
        return;
      }

      // Click elsewhere — deselect
      this.selected = null;
      this.renderBoard();
      return;
    }

    // Nothing selected — select own piece
    if (piece && colorOf(piece)===this.current) {
      this.selected = {r,c};
      this.renderBoard();
    }
  }

  executeMove(fr, fc, tr, tc, kind) {
    const movingPiece = this.board[fr][fc];
    const captured = this.board[tr][tc];

    // Update en passant
    if (movingPiece.toLowerCase()==='p' && Math.abs(tr-fr)===2) {
      this.enPassant = {r:(fr+tr)/2, c:fc};
    } else {
      this.enPassant = null;
    }

    // Update castling rights
    if (movingPiece==='K') this.castling.white = {k:false,q:false};
    if (movingPiece==='k') this.castling.black = {k:false,q:false};
    if (movingPiece==='R') { if(fc===0) this.castling.white.q=false; if(fc===7) this.castling.white.k=false; }
    if (movingPiece==='r') { if(fc===0) this.castling.black.q=false; if(fc===7) this.castling.black.k=false; }
    // If a rook is captured on its starting square, revoke castling rights
    if (tr===7&&tc===0) this.castling.white.q=false;
    if (tr===7&&tc===7) this.castling.white.k=false;
    if (tr===0&&tc===0) this.castling.black.q=false;
    if (tr===0&&tc===7) this.castling.black.k=false;

    // Apply move
    this.board = applyMove(this.board, fr, fc, tr, tc, kind);

    // Track captures
    if (captured) this.captured[this.current].push(captured);
    if (kind==='ep') this.captured[this.current].push(this.current==='white'?'p':'P');

    this.lastMove = {fr,fc,tr,tc};
    this.selected = null;

    // Check for pawn promotion
    const promoRow = this.current==='white'?0:7;
    if (movingPiece.toLowerCase()==='p' && tr===promoRow) {
      // Temporarily replaced by auto-queen in applyMove; show picker
      this.pendingPromo = {tr, tc, color: this.current};
      this.renderBoard();
      this.updateCaptured();
      this.showPromoPicker(this.current, tr, tc);
      return;
    }

    this.switchTurn();
  }

  showPromoPicker(color, tr, tc) {
    const pieces = color==='white' ? ['Q','R','B','N'] : ['q','r','b','n'];
    const el = document.getElementById('promo-choices');
    el.innerHTML = '';
    pieces.forEach(p=>{
      const btn = document.createElement('button');
      btn.className = 'promo-btn';
      btn.textContent = SYMBOLS[p];
      btn.style.color = isUpper(p)?'#fff':'#1a1a2e';
      if (isLower(p)) btn.style.webkitTextStroke='1px #555';
      btn.addEventListener('click', ()=>{
        this.board = applyPromotion(this.board, tr, tc, p);
        this.pendingPromo = null;
        this.promoEl.classList.add('hidden');
        this.switchTurn();
      });
      el.appendChild(btn);
    });
    this.promoEl.classList.remove('hidden');
  }

  switchTurn() {
    this.current = opponent(this.current);
    const allMvs = allLegalMoves(this.board, this.current, this.enPassant, this.castling);
    const isCheck = inCheck(this.board, this.current, this.enPassant, this.castling);

    this.renderBoard();
    this.updatePanels();
    this.updateCaptured();

    if (allMvs.length===0) {
      if (isCheck) {
        const winner = opponent(this.current);
        this.endGame(`${cap(winner)} wins by checkmate!`, `${cap(this.current)}'s king is checkmated.`, winner==='white'?'♔':'♚');
      } else {
        this.endGame('Stalemate — Draw!', `${cap(this.current)} has no legal moves.`, '🤝');
      }
      return;
    }

    let status = `${cap(this.current)}'s turn`;
    if (isCheck) status += ' — CHECK!';
    this.statusEl.textContent = status;
  }

  endGame(title, msg, icon) {
    clearInterval(this.timerInterval);
    this.gameOver = true;
    document.getElementById('modal-icon').textContent = icon;
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-msg').textContent = msg;
    this.modalEl.classList.remove('hidden');
    document.getElementById('panel-white').classList.remove('active');
    document.getElementById('panel-black').classList.remove('active');
    this.statusEl.textContent = title;
  }
}

// ── Utility ──────────────────────────────────────────────────────────────────
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// ── Boot ─────────────────────────────────────────────────────────────────────
const game = new Chess();
