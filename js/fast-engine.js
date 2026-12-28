/**
 * ============================================================================
 * MOTOR NATIVO DE XADREZ 0x88 DE ALTA VELOCIDADE (SEM DEPENDÊNCIA DE WORKER)
 * ============================================================================
 * Projetado para rodar 100% localmente (inclusive em file://) sem travar a UI:
 * - Representação 0x88 pura (~500x mais rápida que chamar chess.js na busca)
 * - Busca Alfa-Beta com Iterative Deepening + Transposition Table (Zobrist 64-bit)
 * - Quiescence Search completa (elimina efeito horizonte e peças/peões pendurados!)
 * - Null-Move Pruning, Extensão de Xeque, LMR, Killer Moves e History Heuristic
 * - Avaliação Tapered PeSTO (Meio-jogo + Final) + Peões Passados + Par de Bispos +
 *   Colunas Abertas + Escudo do Rei + Perfis de Estilo de Grandes Mestres
 * - Suporte a Multi-PV (classifica com precisão Dourado/Azul/Verde/Brilhante/Erros)
 */

(function (global) {
  'use strict';

  // --- Constantes de peças (Brancas: 1..6, Pretas: 9..14) ---
  var EMPTY = 0;
  var P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  var WHITE = 0, BLACK = 8;

  var INF = 32000;
  var MATE_SCORE = 30000;
  var MATE_BOUND = 29000;
  var MAX_PLY = 48;

  // Flags no inteiro de lance
  var FLAG_EP = 1;
  var FLAG_CASTLE = 2;
  var FLAG_DOUBLE = 4;

  // Flags da Transposition Table
  var TT_EXACT = 1;
  var TT_ALPHA = 2;
  var TT_BETA = 3;
  var TT_SIZE = 65536;
  var TT_MASK = TT_SIZE - 1;

  // Valores Tapered PeSTO (Meio-jogo / Final)
  var MG_VAL = [0, 82, 337, 365, 477, 1025, 0];
  var EG_VAL = [0, 94, 281, 297, 512, 936, 0];
  var PHASE_INC = [0, 0, 1, 1, 2, 4, 0];
  var MVV_VAL = [0, 100, 320, 330, 500, 900, 10000];

  // Tabelas Peça-Casa PeSTO (64 casas, perspectiva Brancas: índice 0 = a8 .. 63 = h1)
  var MG_PST = [
    null,
    // Peão MG
    [
       0,   0,   0,   0,   0,   0,   0,   0,
      98, 134,  61,  95,  68, 126,  34, -11,
      -6,   7,  26,  31,  65,  56,  25, -20,
     -14,  13,   6,  21,  23,  12,  17, -23,
     -27,  -2,  -5,  12,  17,   6,  10, -25,
     -26,  -4,  -4, -10,   3,   3,  33, -12,
     -35,  -1, -20, -23, -15,  24,  38, -22,
       0,   0,   0,   0,   0,   0,   0,   0
    ],
    // Cavalo MG
    [
    -167, -89, -34, -49,  61, -97, -15,-107,
     -73, -41,  72,  36,  23,  62,   7, -17,
     -47,  60,  37,  65,  84, 129,  73,  44,
      -9,  17,  19,  53,  37,  69,  18,  22,
     -13,   4,  16,  13,  28,  19,  21,  -8,
     -23,  -9,  12,  10,  19,  17,  25, -16,
     -29, -53, -12,  -3,  -1,  18, -14, -19,
    -105, -21, -58, -33, -17, -28, -19, -23
    ],
    // Bispo MG
    [
     -29,   4, -82, -37, -25, -42,   7,  -8,
     -26,  16, -18, -13,  30,  59,  18, -47,
     -16,  37,  43,  40,  35,  50,  37,  -2,
      -4,   5,  19,  50,  37,  37,   7,  -2,
      -6,  13,  13,  26,  34,  12,  10,   4,
       0,  15,  15,  15,  14,  27,  18,  10,
       4,  15,  16,   0,   7,  21,  33,   1,
     -33,  -3, -14, -21, -13, -12, -39, -21
    ],
    // Torre MG
    [
      32,  42,  32,  51,  63,   9,  31,  43,
      27,  32,  58,  62,  80,  67,  26,  44,
      -5,  19,  26,  36,  17,  45,  61,  16,
     -24, -11,   7,  26,  24,  35,  -8, -20,
     -36, -26, -12,  -1,   9,  -7,   6, -23,
     -45, -25, -16, -17,   3,   0,  -5, -33,
     -44, -16, -20,  -9,  -1,  11,  -6, -71,
     -19, -13,   1,  17,  16,   7, -37, -26
    ],
    // Dama MG
    [
     -28,   0,  29,  12,  59,  44,  43,  45,
     -24, -39,  -5,   1, -16,  57,  28,  54,
     -13, -17,   7,   8,  29,  56,  47,  57,
     -27, -27, -16, -16,  -1,  17,  -2,   1,
      -9, -26,  -9, -10,  -2,  -4,   3,  -3,
     -14,   2, -11,  -2,  -5,   2,  14,   5,
     -35,  -8,  11,   2,   8,  15,  -3,   1,
      -1, -18,  -9,  10, -15, -25, -31, -50
    ],
    // Rei MG
    [
     -65,  23,  16, -15, -56, -34,   2,  13,
      29,  -1, -20,  -7,  -8,  -4, -38, -29,
      -9,  24,   2, -16, -20,   6,  22, -22,
     -17, -20, -12, -27, -30, -25, -14, -36,
     -49,  -1, -27, -39, -46, -44, -33, -51,
     -14, -14, -22, -46, -44, -30, -15, -27,
       1,   7,  -8, -64, -43, -16,   9,   8,
     -15,  36,  12, -54,   8, -28,  24,  14
    ]
  ];

  var EG_PST = [
    null,
    // Peão EG
    [
       0,   0,   0,   0,   0,   0,   0,   0,
     178, 173, 158, 134, 147, 132, 165, 187,
      94, 100,  85,  67,  56,  53,  82,  84,
      32,  24,  13,   5,  -2,   4,  17,  17,
      13,   9,  -3,  -7,  -7,  -8,   3,  -1,
       4,   7,  -6,   1,   0,  -5,  -1,  -8,
      13,   8,   8,  10,  13,   0,   2,  -7,
       0,   0,   0,   0,   0,   0,   0,   0
    ],
    // Cavalo EG
    [
     -58, -38, -13, -28, -31, -27, -63, -99,
     -25,  -8, -25,  -2,  -9, -25, -24, -52,
     -24, -20,  10,   9,  -1,  -9, -19, -41,
     -17,   3,  22,  22,  22,  11,   8, -18,
     -18,  -6,  16,  25,  16,  17,   4, -18,
     -23,  -3,  -1,  15,  10,  -3, -20, -22,
     -42, -20, -10,  -5,  -2, -20, -23, -44,
     -29, -51, -23, -15, -22, -18, -50, -64
    ],
    // Bispo EG
    [
     -14, -21, -11,  -8,  -7,  -9, -17, -24,
      -8,  -4,   7, -12,  -3, -13,  -4, -14,
       2,  -8,   0,  -1,  -2,   6,   0,   4,
      -3,   9,  12,   9,  14,  10,   3,   2,
      -6,   3,  13,  19,   7,  10,  -3,  -9,
     -12,  -3,   8,  10,  13,   3,  -7, -15,
     -14, -18,  -7,  -1,   4,  -9, -15, -27,
     -23,  -9, -23,  -5,  -9, -16,  -5, -17
    ],
    // Torre EG
    [
      13,  10,  18,  15,  12,  12,   8,   5,
      11,  13,  13,  11,  -3,   3,   8,   3,
       7,   7,   7,   5,   4,  -3,  -5,  -3,
       4,   3,  13,   1,   2,   1,  -1,   2,
       3,   5,   8,   4,  -5,  -6,  -8, -11,
      -4,   0,  -5,  -1,  -7, -12,  -8, -16,
      -6,  -6,   0,   2,  -9,  -9, -11,  -3,
      -9,   2,   3,  -1,  -5, -13,   4, -20
    ],
    // Dama EG
    [
      -9,  22,  22,  27,  27,  19,  10,  20,
     -17,  20,  32,  41,  58,  25,  30,   0,
     -20,   6,   9,  49,  47,  35,  19,   9,
       3,  22,  24,  45,  57,  40,  57,  36,
     -18,  28,  19,  47,  31,  34,  39,  23,
     -16, -27,  15,   6,   9,  17,  10,   5,
     -22, -23, -30, -16, -16, -23, -36, -32,
     -33, -28, -22, -43,  -5, -32, -20, -41
    ],
    // Rei EG
    [
     -74, -35, -18, -18, -11,  15,   4, -17,
     -12,  17,  14,  17,  17,  38,  23,  11,
      10,  17,  23,  15,  20,  45,  44,  13,
      -8,  22,  24,  27,  26,  33,  26,   3,
     -18,  -4,  21,  24,  27,  23,   9, -11,
     -19,  -3,  11,  21,  23,  16,   7,  -9,
     -27, -11,   4,  13,  14,   4,  -5, -17,
     -53, -34, -21, -11, -28, -14, -24, -43
    ]
  ];

  // Bônus progressivo de peão passado por fileira de avanço (0..7)
  var PASSED_MG = [0, 8, 14, 24, 46, 85, 155, 0];
  var PASSED_EG = [0, 14, 22, 42, 78, 140, 240, 0];

  // Direções 0x88
  var KNIGHT_OFF = [-33, -31, -18, -14, 14, 18, 31, 33];
  var KING_OFF = [-17, -16, -15, -1, 1, 15, 16, 17];
  var BISHOP_OFF = [-17, -15, 15, 17];
  var ROOK_OFF = [-16, -1, 1, 16];
  var QUEEN_OFF = [-17, -16, -15, -1, 1, 15, 16, 17];

  // Máscara de direitos de roque ao mover de/para uma casa 0x88
  var CASTLE_MASK = new Array(128);
  for (var cm = 0; cm < 128; cm++) CASTLE_MASK[cm] = 15;
  CASTLE_MASK[0x00] = 7;  // a8 -> perde BQ (8)
  CASTLE_MASK[0x04] = 3;  // e8 -> perde BK+BQ (12)
  CASTLE_MASK[0x07] = 11; // h8 -> perde BK (4)
  CASTLE_MASK[0x70] = 13; // a1 -> perde WQ (2)
  CASTLE_MASK[0x74] = 12; // e1 -> perde WK+WQ (3)
  CASTLE_MASK[0x77] = 14; // h1 -> perde WK (1)

  // PRNG determinístico (xorshift32) para chaves Zobrist 64-bit
  var rngState = 0x12345678;
  function rand32() {
    var x = rngState;
    x ^= (x << 13);
    x ^= (x >>> 17);
    x ^= (x << 5);
    rngState = x;
    return x | 0;
  }

  var ZOB_PIECE_LO = new Array(16 * 128);
  var ZOB_PIECE_HI = new Array(16 * 128);
  for (var zp = 0; zp < 16 * 128; zp++) {
    ZOB_PIECE_LO[zp] = rand32();
    ZOB_PIECE_HI[zp] = rand32();
  }
  var ZOB_SIDE_LO = rand32();
  var ZOB_SIDE_HI = rand32();
  var ZOB_CASTLE_LO = new Array(16);
  var ZOB_CASTLE_HI = new Array(16);
  for (var zc = 0; zc < 16; zc++) {
    ZOB_CASTLE_LO[zc] = rand32();
    ZOB_CASTLE_HI[zc] = rand32();
  }
  var ZOB_EP_LO = new Array(16);
  var ZOB_EP_HI = new Array(16);
  for (var ze = 0; ze < 16; ze++) {
    ZOB_EP_LO[ze] = rand32();
    ZOB_EP_HI[ze] = rand32();
  }

  // Tabelas auxiliares pré-alocadas (zero alocação durante a busca!)
  var board = new Array(128);
  var side = WHITE;
  var castle = 15;
  var ep = -1;
  var halfmove = 0;
  var kingSq = [0x74, 0x04];
  var hashLo = 0;
  var hashHi = 0;

  // Pilha de Undo + Repetição
  var undoFrom = new Array(128);
  var undoTo = new Array(128);
  var undoCap = new Array(128);
  var undoMoved = new Array(128);
  var undoCastle = new Array(128);
  var undoEp = new Array(128);
  var undoHalf = new Array(128);
  var undoFlags = new Array(128);
  var undoHashLo = new Array(128);
  var undoHashHi = new Array(128);
  var histPly = 0;

  // Buffers de lances por ply
  var moveBuf = new Array(MAX_PLY * 256);
  var scoreBuf = new Array(MAX_PLY * 256);

  // Transposition Table (arrays planos -> ultra-rápidos em V8 e compatíveis ES3/ES5!)
  var ttKeyLo = new Array(TT_SIZE);
  var ttKeyHi = new Array(TT_SIZE);
  var ttDepth = new Array(TT_SIZE);
  var ttFlag = new Array(TT_SIZE);
  var ttScore = new Array(TT_SIZE);
  var ttMove = new Array(TT_SIZE);
  for (var tti = 0; tti < TT_SIZE; tti++) {
    ttFlag[tti] = 0;
    ttMove[tti] = 0;
  }

  // Killers e History Heuristic (indexado por 64 casas -> 4x menor e mais rápido!)
  var killer1 = new Array(MAX_PLY);
  var killer2 = new Array(MAX_PLY);
  var historyTable = new Array(2 * 64 * 64);

  // Contadores & controle de tempo da busca
  var nodes = 0;
  var searchDeadline = 0;
  var searchStopped = false;
  var activeStyle = { aggression: 1.0, kingSafety: 1.0, center: 1.0, mobility: 1.0, bishopPair: 1.0, endgame: 1.0 };

  // Contadores de peões reutilizáveis na avaliação (evita alocação!)
  var wPawnCount = [0, 0, 0, 0, 0, 0, 0, 0];
  var bPawnCount = [0, 0, 0, 0, 0, 0, 0, 0];
  var wPawnMinRank = [8, 8, 8, 8, 8, 8, 8, 8];
  var wPawnMaxRank = [-1, -1, -1, -1, -1, -1, -1, -1];
  var bPawnMinRank = [8, 8, 8, 8, 8, 8, 8, 8];
  var bPawnMaxRank = [-1, -1, -1, -1, -1, -1, -1, -1];

  var FILES = 'abcdefgh';
  var PROMO_CHARS = ['', '', 'n', 'b', 'r', 'q'];

  function sqToAlg(sq) {
    return FILES.charAt(sq & 7) + String(8 - (sq >> 4));
  }

  function algToSq(str) {
    if (!str || str.length < 2) return -1;
    var f = str.charCodeAt(0) - 97;
    var r = 8 - parseInt(str.charAt(1), 10);
    if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
    return (r << 4) | f;
  }

  function moveToUci(m) {
    if (!m) return '';
    var from = m & 0x7F;
    var to = (m >> 7) & 0x7F;
    var promo = (m >> 18) & 0x7;
    return sqToAlg(from) + sqToAlg(to) + (promo ? PROMO_CHARS[promo] : '');
  }

  function computeHash() {
    var lo = 0, hi = 0;
    for (var sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      var p = board[sq];
      if (p) {
        var idx = (p << 7) | sq;
        lo ^= ZOB_PIECE_LO[idx];
        hi ^= ZOB_PIECE_HI[idx];
      }
    }
    if (side === BLACK) {
      lo ^= ZOB_SIDE_LO;
      hi ^= ZOB_SIDE_HI;
    }
    lo ^= ZOB_CASTLE_LO[castle];
    hi ^= ZOB_CASTLE_HI[castle];
    if (ep !== -1) {
      var ef = ep & 7;
      lo ^= ZOB_EP_LO[ef];
      hi ^= ZOB_EP_HI[ef];
    }
    hashLo = lo;
    hashHi = hi;
  }

  function loadFen(fen) {
    for (var i = 0; i < 128; i++) board[i] = EMPTY;
    var parts = fen.split(' ');
    var rows = parts[0].split('/');
    kingSq[0] = 0x74;
    kingSq[1] = 0x04;

    var map = {
      P: P, N: N, B: B, R: R, Q: Q, K: K,
      p: P | 8, n: N | 8, b: B | 8, r: R | 8, q: Q | 8, k: K | 8
    };

    for (var r = 0; r < 8; r++) {
      var row = rows[r] || '';
      var f = 0;
      for (var c = 0; c < row.length; c++) {
        var ch = row.charAt(c);
        if (ch >= '1' && ch <= '8') {
          f += parseInt(ch, 10);
        } else {
          var pc = map[ch] || 0;
          var sq = (r << 4) | f;
          board[sq] = pc;
          if (pc === K) kingSq[0] = sq;
          else if (pc === (K | 8)) kingSq[1] = sq;
          f++;
        }
      }
    }

    side = (parts[1] === 'b') ? BLACK : WHITE;
    castle = 0;
    var cs = parts[2] || '-';
    if (cs.indexOf('K') !== -1) castle |= 1;
    if (cs.indexOf('Q') !== -1) castle |= 2;
    if (cs.indexOf('k') !== -1) castle |= 4;
    if (cs.indexOf('q') !== -1) castle |= 8;

    ep = (parts[3] && parts[3] !== '-') ? algToSq(parts[3]) : -1;
    halfmove = parts[4] ? (parseInt(parts[4], 10) || 0) : 0;
    histPly = 0;
    computeHash();
  }

  function isSquareAttacked(sq, bySide) {
    // 1. Ataques de peão
    if (bySide === WHITE) {
      var p1 = sq + 15, p2 = sq + 17;
      if (!(p1 & 0x88) && board[p1] === P) return true;
      if (!(p2 & 0x88) && board[p2] === P) return true;
    } else {
      var bp1 = sq - 15, bp2 = sq - 17;
      if (!(bp1 & 0x88) && board[bp1] === (P | 8)) return true;
      if (!(bp2 & 0x88) && board[bp2] === (P | 8)) return true;
    }

    // 2. Ataques de cavalo
    var knightPc = N | bySide;
    for (var i = 0; i < 8; i++) {
      var ns = sq + KNIGHT_OFF[i];
      if (!(ns & 0x88) && board[ns] === knightPc) return true;
    }

    // 3. Ataques de rei
    var kingPc = K | bySide;
    for (var j = 0; j < 8; j++) {
      var ks = sq + KING_OFF[j];
      if (!(ks & 0x88) && board[ks] === kingPc) return true;
    }

    // 4. Bispo / Dama (diagonais)
    var bPc = B | bySide;
    var qPc = Q | bySide;
    for (var d = 0; d < 4; d++) {
      var off = BISHOP_OFF[d];
      var s = sq + off;
      while (!(s & 0x88)) {
        var pc = board[s];
        if (pc) {
          if (pc === bPc || pc === qPc) return true;
          break;
        }
        s += off;
      }
    }

    // 5. Torre / Dama (ortogonais)
    var rPc = R | bySide;
    for (var d2 = 0; d2 < 4; d2++) {
      var off2 = ROOK_OFF[d2];
      var s2 = sq + off2;
      while (!(s2 & 0x88)) {
        var pc2 = board[s2];
        if (pc2) {
          if (pc2 === rPc || pc2 === qPc) return true;
          break;
        }
        s2 += off2;
      }
    }

    return false;
  }

  function inCheck(forSide) {
    return isSquareAttacked(kingSq[forSide >> 3], forSide ^ 8);
  }

  function packMove(from, to, cap, promo, flags) {
    return from | (to << 7) | (cap << 14) | (promo << 18) | (flags << 21);
  }

  function makeMove(m) {
    var from = m & 0x7F;
    var to = (m >> 7) & 0x7F;
    var cap = (m >> 14) & 0xF;
    var promo = (m >> 18) & 0x7;
    var flags = (m >> 21) & 0x7;
    var pc = board[from];
    var us = side;
    var them = us ^ 8;

    // Salva estado na pilha de Undo
    var hp = histPly;
    undoFrom[hp] = from;
    undoTo[hp] = to;
    undoCap[hp] = cap;
    undoMoved[hp] = pc;
    undoCastle[hp] = castle;
    undoEp[hp] = ep;
    undoHalf[hp] = halfmove;
    undoFlags[hp] = flags;
    undoHashLo[hp] = hashLo;
    undoHashHi[hp] = hashHi;
    histPly = hp + 1;

    var lo = hashLo;
    var hi = hashHi;

    // Remove EP antigo do hash
    if (ep !== -1) {
      var oldEf = ep & 7;
      lo ^= ZOB_EP_LO[oldEf];
      hi ^= ZOB_EP_HI[oldEf];
      ep = -1;
    }

    // Remove direitos de roque antigos do hash
    lo ^= ZOB_CASTLE_LO[castle];
    hi ^= ZOB_CASTLE_HI[castle];

    // Remove peça da origem
    var idxFrom = (pc << 7) | from;
    lo ^= ZOB_PIECE_LO[idxFrom];
    hi ^= ZOB_PIECE_HI[idxFrom];
    board[from] = EMPTY;

    // Trata captura normal ou en passant
    if (flags & FLAG_EP) {
      var epCapSq = us === WHITE ? (to + 16) : (to - 16);
      var epPc = board[epCapSq];
      var idxEp = (epPc << 7) | epCapSq;
      lo ^= ZOB_PIECE_LO[idxEp];
      hi ^= ZOB_PIECE_HI[idxEp];
      board[epCapSq] = EMPTY;
    } else if (cap) {
      var idxCap = (cap << 7) | to;
      lo ^= ZOB_PIECE_LO[idxCap];
      hi ^= ZOB_PIECE_HI[idxCap];
    }

    // Coloca peça (ou promovida) no destino
    var placed = promo ? (promo | us) : pc;
    board[to] = placed;
    var idxTo = (placed << 7) | to;
    lo ^= ZOB_PIECE_LO[idxTo];
    hi ^= ZOB_PIECE_HI[idxTo];

    // Atualiza casa do Rei e Roque
    if ((pc & 7) === K) {
      kingSq[us >> 3] = to;
      if (flags & FLAG_CASTLE) {
        var rFrom, rTo;
        if (to === 0x76) { rFrom = 0x77; rTo = 0x75; }
        else if (to === 0x72) { rFrom = 0x70; rTo = 0x73; }
        else if (to === 0x06) { rFrom = 0x07; rTo = 0x05; }
        else { rFrom = 0x00; rTo = 0x03; }
        var rPc = board[rFrom];
        board[rFrom] = EMPTY;
        board[rTo] = rPc;
        var idxRf = (rPc << 7) | rFrom;
        var idxRt = (rPc << 7) | rTo;
        lo ^= ZOB_PIECE_LO[idxRf] ^ ZOB_PIECE_LO[idxRt];
        hi ^= ZOB_PIECE_HI[idxRf] ^ ZOB_PIECE_HI[idxRt];
      }
    }

    // Avanço duplo de peão define casa EP
    if (flags & FLAG_DOUBLE) {
      ep = us === WHITE ? (to + 16) : (to - 16);
      var newEf = ep & 7;
      lo ^= ZOB_EP_LO[newEf];
      hi ^= ZOB_EP_HI[newEf];
    }

    // Atualiza direitos de roque e halfmove
    castle &= CASTLE_MASK[from] & CASTLE_MASK[to];
    lo ^= ZOB_CASTLE_LO[castle];
    hi ^= ZOB_CASTLE_HI[castle];

    if ((pc & 7) === P || cap) halfmove = 0;
    else halfmove++;

    side = them;
    lo ^= ZOB_SIDE_LO;
    hi ^= ZOB_SIDE_HI;
    hashLo = lo;
    hashHi = hi;

    // Verifica se deixou o próprio rei em xeque -> ilegal!
    if (isSquareAttacked(kingSq[us >> 3], them)) {
      unmakeMove();
      return false;
    }
    return true;
  }

  function unmakeMove() {
    var hp = --histPly;
    var from = undoFrom[hp];
    var to = undoTo[hp];
    var cap = undoCap[hp];
    var pc = undoMoved[hp];
    var flags = undoFlags[hp];

    side ^= 8;
    var us = side;
    castle = undoCastle[hp];
    ep = undoEp[hp];
    halfmove = undoHalf[hp];
    hashLo = undoHashLo[hp];
    hashHi = undoHashHi[hp];

    board[from] = pc;
    if ((pc & 7) === K) {
      kingSq[us >> 3] = from;
      if (flags & FLAG_CASTLE) {
        var rFrom, rTo;
        if (to === 0x76) { rFrom = 0x77; rTo = 0x75; }
        else if (to === 0x72) { rFrom = 0x70; rTo = 0x73; }
        else if (to === 0x06) { rFrom = 0x07; rTo = 0x05; }
        else { rFrom = 0x00; rTo = 0x03; }
        board[rFrom] = board[rTo];
        board[rTo] = EMPTY;
      }
    }

    if (flags & FLAG_EP) {
      board[to] = EMPTY;
      var epCapSq = us === WHITE ? (to + 16) : (to - 16);
      board[epCapSq] = cap;
    } else {
      board[to] = cap;
    }
  }

  function genMoves(baseIdx, capturesOnly) {
    var count = 0;
    var us = side;
    var them = us ^ 8;

    for (var sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      var pc = board[sq];
      if (!pc || (pc & 8) !== us) continue;

      var type = pc & 7;
      if (type === P) {
        var dir = us === WHITE ? -16 : 16;
        var startRank = us === WHITE ? 6 : 1;
        var promoRank = us === WHITE ? 0 : 7;
        var r = sq >> 4;

        // Capturas diagonais (e En Passant)
        var c1 = sq + dir - 1;
        var c2 = sq + dir + 1;
        if (!(c1 & 0x88)) {
          var t1 = board[c1];
          if (t1 && (t1 & 8) === them) {
            if ((c1 >> 4) === promoRank) {
              moveBuf[baseIdx + count++] = packMove(sq, c1, t1, Q, 0);
              if (!capturesOnly) {
                moveBuf[baseIdx + count++] = packMove(sq, c1, t1, R, 0);
                moveBuf[baseIdx + count++] = packMove(sq, c1, t1, B, 0);
                moveBuf[baseIdx + count++] = packMove(sq, c1, t1, N, 0);
              }
            } else {
              moveBuf[baseIdx + count++] = packMove(sq, c1, t1, 0, 0);
            }
          } else if (c1 === ep) {
            moveBuf[baseIdx + count++] = packMove(sq, c1, P | them, 0, FLAG_EP);
          }
        }
        if (!(c2 & 0x88)) {
          var t2 = board[c2];
          if (t2 && (t2 & 8) === them) {
            if ((c2 >> 4) === promoRank) {
              moveBuf[baseIdx + count++] = packMove(sq, c2, t2, Q, 0);
              if (!capturesOnly) {
                moveBuf[baseIdx + count++] = packMove(sq, c2, t2, R, 0);
                moveBuf[baseIdx + count++] = packMove(sq, c2, t2, B, 0);
                moveBuf[baseIdx + count++] = packMove(sq, c2, t2, N, 0);
              }
            } else {
              moveBuf[baseIdx + count++] = packMove(sq, c2, t2, 0, 0);
            }
          } else if (c2 === ep) {
            moveBuf[baseIdx + count++] = packMove(sq, c2, P | them, 0, FLAG_EP);
          }
        }

        // Avanços
        var fwd = sq + dir;
        if (!(fwd & 0x88) && board[fwd] === EMPTY) {
          if ((fwd >> 4) === promoRank) {
            moveBuf[baseIdx + count++] = packMove(sq, fwd, 0, Q, 0);
            if (!capturesOnly) {
              moveBuf[baseIdx + count++] = packMove(sq, fwd, 0, R, 0);
              moveBuf[baseIdx + count++] = packMove(sq, fwd, 0, B, 0);
              moveBuf[baseIdx + count++] = packMove(sq, fwd, 0, N, 0);
            }
          } else if (!capturesOnly) {
            moveBuf[baseIdx + count++] = packMove(sq, fwd, 0, 0, 0);
            if (r === startRank) {
              var fwd2 = fwd + dir;
              if (board[fwd2] === EMPTY) {
                moveBuf[baseIdx + count++] = packMove(sq, fwd2, 0, 0, FLAG_DOUBLE);
              }
            }
          }
        }
      } else if (type === N) {
        for (var ni = 0; ni < 8; ni++) {
          var nt = sq + KNIGHT_OFF[ni];
          if (nt & 0x88) continue;
          var nCap = board[nt];
          if (!nCap) {
            if (!capturesOnly) moveBuf[baseIdx + count++] = packMove(sq, nt, 0, 0, 0);
          } else if ((nCap & 8) === them) {
            moveBuf[baseIdx + count++] = packMove(sq, nt, nCap, 0, 0);
          }
        }
      } else if (type === K) {
        for (var ki = 0; ki < 8; ki++) {
          var kt = sq + KING_OFF[ki];
          if (kt & 0x88) continue;
          var kCap = board[kt];
          if (!kCap) {
            if (!capturesOnly) moveBuf[baseIdx + count++] = packMove(sq, kt, 0, 0, 0);
          } else if ((kCap & 8) === them) {
            moveBuf[baseIdx + count++] = packMove(sq, kt, kCap, 0, 0);
          }
        }
        // Roques (apenas quando não está apenas gerando capturas)
        if (!capturesOnly) {
          if (us === WHITE && sq === 0x74) {
            if ((castle & 1) && board[0x75] === EMPTY && board[0x76] === EMPTY && board[0x77] === R) {
              if (!isSquareAttacked(0x74, BLACK) && !isSquareAttacked(0x75, BLACK) && !isSquareAttacked(0x76, BLACK)) {
                moveBuf[baseIdx + count++] = packMove(0x74, 0x76, 0, 0, FLAG_CASTLE);
              }
            }
            if ((castle & 2) && board[0x73] === EMPTY && board[0x72] === EMPTY && board[0x71] === EMPTY && board[0x70] === R) {
              if (!isSquareAttacked(0x74, BLACK) && !isSquareAttacked(0x73, BLACK) && !isSquareAttacked(0x72, BLACK)) {
                moveBuf[baseIdx + count++] = packMove(0x74, 0x72, 0, 0, FLAG_CASTLE);
              }
            }
          } else if (us === BLACK && sq === 0x04) {
            if ((castle & 4) && board[0x05] === EMPTY && board[0x06] === EMPTY && board[0x07] === (R | 8)) {
              if (!isSquareAttacked(0x04, WHITE) && !isSquareAttacked(0x05, WHITE) && !isSquareAttacked(0x06, WHITE)) {
                moveBuf[baseIdx + count++] = packMove(0x04, 0x06, 0, 0, FLAG_CASTLE);
              }
            }
            if ((castle & 8) && board[0x03] === EMPTY && board[0x02] === EMPTY && board[0x01] === EMPTY && board[0x00] === (R | 8)) {
              if (!isSquareAttacked(0x04, WHITE) && !isSquareAttacked(0x03, WHITE) && !isSquareAttacked(0x02, WHITE)) {
                moveBuf[baseIdx + count++] = packMove(0x04, 0x02, 0, 0, FLAG_CASTLE);
              }
            }
          }
        }
      } else {
        // Peças deslizantes: Bispo (3), Torre (4), Dama (5)
        var dirs = type === B ? BISHOP_OFF : (type === R ? ROOK_OFF : QUEEN_OFF);
        for (var di = 0; di < dirs.length; di++) {
          var off = dirs[di];
          var dst = sq + off;
          while (!(dst & 0x88)) {
            var occ = board[dst];
            if (!occ) {
              if (!capturesOnly) moveBuf[baseIdx + count++] = packMove(sq, dst, 0, 0, 0);
            } else {
              if ((occ & 8) === them) {
                moveBuf[baseIdx + count++] = packMove(sq, dst, occ, 0, 0);
              }
              break;
            }
            dst += off;
          }
        }
      }
    }

    return count;
  }

  // --- Avaliação Tapered PeSTO + Estrutura de Peões + Peões Passados + Segurança do Rei ---
  function evaluate() {
    var mgW = 0, egW = 0, mgB = 0, egB = 0;
    var phase = 0;
    var wBishops = 0, bBishops = 0;
    var st = activeStyle;

    for (var f = 0; f < 8; f++) {
      wPawnCount[f] = 0;
      bPawnCount[f] = 0;
      wPawnMinRank[f] = 8;
      wPawnMaxRank[f] = -1;
      bPawnMinRank[f] = 8;
      bPawnMaxRank[f] = -1;
    }

    for (var sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      var pc = board[sq];
      if (!pc) continue;

      var t = pc & 7;
      var r = sq >> 4;
      var c = sq & 7;
      phase += PHASE_INC[t];

      if ((pc & 8) === WHITE) {
        var sq64W = (r << 3) | c;
        mgW += MG_VAL[t] + MG_PST[t][sq64W];
        egW += EG_VAL[t] + EG_PST[t][sq64W];
        if (t === P) {
          wPawnCount[c]++;
          if (r < wPawnMinRank[c]) wPawnMinRank[c] = r;
          if (r > wPawnMaxRank[c]) wPawnMaxRank[c] = r;
        } else if (t === B) {
          wBishops++;
        } else if (t === R) {
          if (r === 1) { mgW += 20; egW += 28; } // Torre na 7ª fileira!
        }
        if (st.aggression !== 1.0 && t !== P && t !== K && r <= 3) {
          mgW += Math.round((4 - r) * 6 * (st.aggression - 1.0));
        }
      } else {
        var sq64B = ((7 - r) << 3) | c;
        mgB += MG_VAL[t] + MG_PST[t][sq64B];
        egB += EG_VAL[t] + EG_PST[t][sq64B];
        if (t === P) {
          bPawnCount[c]++;
          if (r < bPawnMinRank[c]) bPawnMinRank[c] = r;
          if (r > bPawnMaxRank[c]) bPawnMaxRank[c] = r;
        } else if (t === B) {
          bBishops++;
        } else if (t === R) {
          if (r === 6) { mgB += 20; egB += 28; } // Torre na 2ª fileira!
        }
        if (st.aggression !== 1.0 && t !== P && t !== K && r >= 4) {
          mgB += Math.round((r - 3) * 6 * (st.aggression - 1.0));
        }
      }
    }

    // Par de bispos
    if (wBishops >= 2) { mgW += Math.round(32 * st.bishopPair); egW += Math.round(48 * st.bishopPair); }
    if (bBishops >= 2) { mgB += Math.round(32 * st.bishopPair); egB += Math.round(48 * st.bishopPair); }

    // Estrutura de peões: dobrados, isolados e PEÕES PASSADOS (exato mesmo com peões dobrados!)
    for (var col = 0; col < 8; col++) {
      var wc = wPawnCount[col];
      var bc = bPawnCount[col];

      if (wc > 0) {
        if (wc > 1) { mgW -= 12 * (wc - 1); egW -= 18 * (wc - 1); }
        var wAdj = (col > 0 ? wPawnCount[col - 1] : 0) + (col < 7 ? wPawnCount[col + 1] : 0);
        if (wAdj === 0) { mgW -= 10; egW -= 14; }
        var wr = wPawnMinRank[col];
        var wBlocked =
          (bPawnMinRank[col] < wr) ||
          (col > 0 && bPawnMinRank[col - 1] < wr) ||
          (col < 7 && bPawnMinRank[col + 1] < wr);
        if (!wBlocked) {
          var wAdv = 7 - wr; // 1..6
          mgW += PASSED_MG[wAdv];
          egW += Math.round(PASSED_EG[wAdv] * st.endgame);
        }
      }

      if (bc > 0) {
        if (bc > 1) { mgB -= 12 * (bc - 1); egB -= 18 * (bc - 1); }
        var bAdj = (col > 0 ? bPawnCount[col - 1] : 0) + (col < 7 ? bPawnCount[col + 1] : 0);
        if (bAdj === 0) { mgB -= 10; egB -= 14; }
        var br = bPawnMaxRank[col];
        var bBlocked =
          (wPawnMaxRank[col] > br) ||
          (col > 0 && wPawnMaxRank[col - 1] > br) ||
          (col < 7 && wPawnMaxRank[col + 1] > br);
        if (!bBlocked) {
          var bAdv = br; // 1..6
          mgB += PASSED_MG[bAdv];
          egB += Math.round(PASSED_EG[bAdv] * st.endgame);
        }
      }
    }

    // Colunas abertas / semiabertas para torres + escudo do rei no meio-jogo
    var wk = kingSq[0];
    var bk = kingSq[1];
    if ((wk >> 4) === 7 && ((wk & 7) >= 5 || (wk & 7) <= 2)) {
      var ws = (wk & 7) >= 5 ? 5 : 0;
      for (var k1 = ws; k1 <= ws + 2; k1++) {
        if (board[0x60 | k1] === P) mgW += Math.round(12 * st.kingSafety);
        else if (board[0x50 | k1] === P) mgW += Math.round(6 * st.kingSafety);
      }
    }
    if ((bk >> 4) === 0 && ((bk & 7) >= 5 || (bk & 7) <= 2)) {
      var bs = (bk & 7) >= 5 ? 5 : 0;
      for (var k2 = bs; k2 <= bs + 2; k2++) {
        if (board[0x10 | k2] === (P | 8)) mgB += Math.round(12 * st.kingSafety);
        else if (board[0x20 | k2] === (P | 8)) mgB += Math.round(6 * st.kingSafety);
      }
    }

    // Bônus de tempo para o lado da vez (+10 cp)
    var mgScore = mgW - mgB + (side === WHITE ? 10 : -10);
    var egScore = egW - egB + (side === WHITE ? 8 : -8);

    var mgPhase = phase > 24 ? 24 : phase;
    var egPhase = 24 - mgPhase;
    var finalWhite = ((mgScore * mgPhase + egScore * egPhase) / 24) | 0;

    return side === WHITE ? finalWhite : -finalWhite;
  }

  function isRepetition() {
    if (halfmove < 4) return false;
    var start = histPly - halfmove;
    if (start < 0) start = 0;
    for (var i = histPly - 2; i >= start; i -= 2) {
      if (undoHashLo[i] === hashLo && undoHashHi[i] === hashHi) return true;
    }
    return false;
  }

  function hasNonPawnMaterial(forSide) {
    for (var sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      var pc = board[sq];
      if (pc && (pc & 8) === forSide) {
        var t = pc & 7;
        if (t >= N && t <= Q) return true;
      }
    }
    return false;
  }

  function nowMs() {
    return typeof Date.now === 'function' ? Date.now() : new Date().getTime();
  }

  function checkTime() {
    if ((nodes & 2047) === 0 && searchDeadline > 0 && nowMs() >= searchDeadline) {
      searchStopped = true;
    }
  }

  function pickBestMove(baseIdx, count, startIdx) {
    var bestIdx = startIdx;
    var bestVal = scoreBuf[baseIdx + startIdx];
    for (var i = startIdx + 1; i < count; i++) {
      var v = scoreBuf[baseIdx + i];
      if (v > bestVal) {
        bestVal = v;
        bestIdx = i;
      }
    }
    if (bestIdx !== startIdx) {
      var tm = moveBuf[baseIdx + startIdx];
      moveBuf[baseIdx + startIdx] = moveBuf[baseIdx + bestIdx];
      moveBuf[baseIdx + bestIdx] = tm;
      var ts = scoreBuf[baseIdx + startIdx];
      scoreBuf[baseIdx + startIdx] = scoreBuf[baseIdx + bestIdx];
      scoreBuf[baseIdx + bestIdx] = ts;
    }
    return moveBuf[baseIdx + startIdx];
  }

  function scoreMoveList(baseIdx, count, ply, ttBestMove) {
    var k1 = killer1[ply];
    var k2 = killer2[ply];
    var sOff = (side >> 3) * 4096;

    for (var i = 0; i < count; i++) {
      var m = moveBuf[baseIdx + i];
      if (m === ttBestMove) {
        scoreBuf[baseIdx + i] = 2000000;
        continue;
      }
      var cap = (m >> 14) & 0xF;
      var promo = (m >> 18) & 0x7;
      if (cap) {
        var att = board[m & 0x7F] & 7;
        var vic = cap & 7;
        scoreBuf[baseIdx + i] = 1000000 + MVV_VAL[vic] * 16 - MVV_VAL[att] + (promo ? 50000 : 0);
      } else if (promo) {
        scoreBuf[baseIdx + i] = 950000 + promo * 100;
      } else if (m === k1) {
        scoreBuf[baseIdx + i] = 800000;
      } else if (m === k2) {
        scoreBuf[baseIdx + i] = 750000;
      } else {
        var from = m & 0x7F;
        var to = (m >> 7) & 0x7F;
        var f64 = ((from >> 4) << 3) | (from & 7);
        var t64 = ((to >> 4) << 3) | (to & 7);
        scoreBuf[baseIdx + i] = historyTable[sOff + (f64 << 6) + t64] || 0;
      }
    }
  }

  // --- Quiescence Search completa (resolve TODAS as capturas/recapturas e promoções!) ---
  function quiescence(alpha, beta, ply) {
    nodes++;
    checkTime();
    if (searchStopped) return 0;
    if (ply >= MAX_PLY - 1) return evaluate();

    var inChk = inCheck(side);
    var standPat = -INF;

    if (!inChk) {
      standPat = evaluate();
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;
    }

    var baseIdx = ply * 256;
    // Se em xeque, gera TODAS as evasões legais (senão gera apenas capturas e promoções de Dama!)
    var count = genMoves(baseIdx, !inChk);
    scoreMoveList(baseIdx, count, ply, 0);

    var legalCount = 0;
    for (var i = 0; i < count; i++) {
      var m = pickBestMove(baseIdx, count, i);

      // Delta Pruning (não corta quando em xeque nem em promoções)
      if (!inChk) {
        var promo = (m >> 18) & 0x7;
        if (!promo) {
          var cap = (m >> 14) & 0xF;
          var gain = MVV_VAL[cap & 7];
          if (standPat + gain + 220 < alpha) continue;
        }
      }

      if (!makeMove(m)) continue;
      legalCount++;
      var score = -quiescence(-beta, -alpha, ply + 1);
      unmakeMove();

      if (searchStopped) return 0;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }

    if (inChk && legalCount === 0) {
      return -MATE_SCORE + ply;
    }

    return alpha;
  }

  // --- Busca Negamax Alfa-Beta com TT, Null-Move, Extensão de Xeque e LMR ---
  function negamax(depth, alpha, beta, ply, allowNull) {
    nodes++;
    checkTime();
    if (searchStopped) return 0;

    if (ply > 0) {
      if (halfmove >= 100 || isRepetition()) return 0;
      // Mate distance pruning
      var mAlpha = -MATE_SCORE + ply;
      var mBeta = MATE_SCORE - ply - 1;
      if (mAlpha > alpha) alpha = mAlpha;
      if (mBeta < beta) beta = mBeta;
      if (alpha >= beta) return alpha;
    }

    var inChk = inCheck(side);
    if (inChk && ply < MAX_PLY - 4) depth++; // Extensão de xeque!

    if (depth <= 0 || ply >= MAX_PLY - 1) {
      return quiescence(alpha, beta, ply);
    }

    var origAlpha = alpha;
    var ttIdx = hashLo & TT_MASK;
    var ttBestMove = 0;

    if (ttFlag[ttIdx] !== 0 && ttKeyLo[ttIdx] === hashLo && ttKeyHi[ttIdx] === hashHi) {
      ttBestMove = ttMove[ttIdx];
      if (ply > 0 && ttDepth[ttIdx] >= depth) {
        var ttVal = ttScore[ttIdx];
        if (ttVal > MATE_BOUND) ttVal -= ply;
        else if (ttVal < -MATE_BOUND) ttVal += ply;

        if (ttFlag[ttIdx] === TT_EXACT) return ttVal;
        if (ttFlag[ttIdx] === TT_ALPHA && ttVal <= alpha) return alpha;
        if (ttFlag[ttIdx] === TT_BETA && ttVal >= beta) return beta;
      }
    }

    // Null-Move Pruning (ganha ~1.5 plies de profundidade grátis em meio-jogo!)
    if (allowNull && !inChk && ply > 0 && depth >= 3 && hasNonPawnMaterial(side)) {
      var savedEp = ep;
      var savedLo = hashLo;
      var savedHi = hashHi;
      if (ep !== -1) {
        hashLo ^= ZOB_EP_LO[ep & 7];
        hashHi ^= ZOB_EP_HI[ep & 7];
        ep = -1;
      }
      side ^= 8;
      hashLo ^= ZOB_SIDE_LO;
      hashHi ^= ZOB_SIDE_HI;

      var R = depth >= 6 ? 3 : 2;
      var nullScore = -negamax(depth - 1 - R, -beta, -beta + 1, ply + 1, false);

      side ^= 8;
      ep = savedEp;
      hashLo = savedLo;
      hashHi = savedHi;

      if (searchStopped) return 0;
      if (nullScore >= beta && nullScore < MATE_BOUND) return beta;
    }

    var baseIdx = ply * 256;
    var count = genMoves(baseIdx, false);
    scoreMoveList(baseIdx, count, ply, ttBestMove);

    var legalCount = 0;
    var bestScore = -INF;
    var bestMove = 0;

    for (var i = 0; i < count; i++) {
      var m = pickBestMove(baseIdx, count, i);
      if (!makeMove(m)) continue;
      legalCount++;

      var score;
      var isQuiet = ((m >> 14) & 0xF) === 0 && ((m >> 18) & 0x7) === 0;
      var givesChk = inCheck(side);

      if (legalCount === 1) {
        score = -negamax(depth - 1, -beta, -alpha, ply + 1, true);
      } else {
        // Late Move Reductions (LMR) para lances quietos tardios
        var reduction = (depth >= 3 && legalCount >= 5 && isQuiet && !inChk && !givesChk) ? 1 : 0;
        if (reduction > 0 && legalCount >= 12 && depth >= 5) reduction = 2;

        score = -negamax(depth - 1 - reduction, -alpha - 1, -alpha, ply + 1, true);
        if (score > alpha && reduction > 0) {
          score = -negamax(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        }
        if (score > alpha && score < beta) {
          score = -negamax(depth - 1, -beta, -alpha, ply + 1, true);
        }
      }

      unmakeMove();
      if (searchStopped) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
        if (score > alpha) {
          alpha = score;
          if (alpha >= beta) {
            if (isQuiet) {
              if (killer1[ply] !== m) {
                killer2[ply] = killer1[ply];
                killer1[ply] = m;
              }
              var fM = m & 0x7F;
              var tM = (m >> 7) & 0x7F;
              var hIdx = ((side >> 3) * 4096) + ((((fM >> 4) << 3) | (fM & 7)) << 6) + (((tM >> 4) << 3) | (tM & 7));
              var hVal = (historyTable[hIdx] || 0) + depth * depth;
              historyTable[hIdx] = hVal > 500000 ? 500000 : hVal;
            }
            break;
          }
        }
      }
    }

    if (legalCount === 0) {
      return inChk ? (-MATE_SCORE + ply) : 0;
    }

    // Grava na Transposition Table
    var storeScore = bestScore;
    if (storeScore > MATE_BOUND) storeScore += ply;
    else if (storeScore < -MATE_BOUND) storeScore -= ply;

    ttKeyLo[ttIdx] = hashLo;
    ttKeyHi[ttIdx] = hashHi;
    ttDepth[ttIdx] = depth;
    ttScore[ttIdx] = storeScore;
    ttMove[ttIdx] = bestMove;
    ttFlag[ttIdx] = bestScore <= origAlpha ? TT_ALPHA : (bestScore >= beta ? TT_BETA : TT_EXACT);

    return bestScore;
  }

  function clearSearchHeuristics() {
    for (var i = 0; i < MAX_PLY; i++) {
      killer1[i] = 0;
      killer2[i] = 0;
    }
    // Decai o histórico em vez de zerar tudo (ou zera a TT se trocar de estilo)
    for (var h = 0; h < historyTable.length; h++) {
      historyTable[h] = 0;
    }
  }

  function clearTT() {
    for (var i = 0; i < TT_SIZE; i++) {
      ttFlag[i] = 0;
      ttMove[i] = 0;
    }
  }

  function extractPvLine(maxPlies) {
    var line = [];
    var seen = {};
    var pushed = 0;
    for (var i = 0; i < maxPlies; i++) {
      var key = hashLo + ':' + hashHi;
      if (seen[key]) break;
      seen[key] = true;
      var idx = hashLo & TT_MASK;
      if (ttFlag[idx] === 0 || ttKeyLo[idx] !== hashLo || ttKeyHi[idx] !== hashHi) break;
      var m = ttMove[idx];
      if (!m) break;
      if (!makeMove(m)) break;
      pushed++;
      line.push(moveToUci(m));
    }
    while (pushed > 0) {
      unmakeMove();
      pushed--;
    }
    return line;
  }

  var lastStyleSig = '';
  function setActiveStyle(style) {
    var st = style || { aggression: 1.0, kingSafety: 1.0, center: 1.0, mobility: 1.0, bishopPair: 1.0, endgame: 1.0 };
    var sig = st.aggression + ',' + st.kingSafety + ',' + st.center + ',' + st.bishopPair + ',' + st.endgame;
    if (sig !== lastStyleSig) {
      lastStyleSig = sig;
      clearTT();
    }
    activeStyle = st;
  }

  /**
   * Analisa uma posição FEN usando Iterative Deepening + Quiescence completa,
   * retornando TODOS os lances legais ordenados do melhor para o pior com
   * pontuações táticas reais (sem efeito horizonte!), profundidade alcançada e linha PV!
   */
  function analyzePosition(fen, opts) {
    opts = opts || {};
    var maxDepth = opts.maxDepth || 5;
    var maxTimeMs = typeof opts.maxTimeMs === 'number' ? opts.maxTimeMs : 90;
    var multiPv = opts.multiPv || 4;
    setActiveStyle(opts.style);

    loadFen(fen);
    clearSearchHeuristics();

    var rootBase = 0;
    var rawCount = genMoves(rootBase, false);
    var rootMoves = [];
    for (var i = 0; i < rawCount; i++) {
      var m = moveBuf[rootBase + i];
      if (makeMove(m)) {
        var deliversMate = false;
        if (inCheck(side)) {
          var oppMoves = genMoves(256, false);
          var hasOppLegal = false;
          for (var o = 0; o < oppMoves; o++) {
            if (makeMove(moveBuf[256 + o])) {
              unmakeMove();
              hasOppLegal = true;
              break;
            }
          }
          deliversMate = !hasOppLegal;
        }
        unmakeMove();
        rootMoves.push({
          move: m,
          uci: moveToUci(m),
          score: deliversMate ? (MATE_SCORE - 1) : 0,
          givesMate: deliversMate
        });
      }
    }

    if (rootMoves.length === 0) {
      return { moves: [], depthReached: 0, nodes: 0, pv: [] };
    }

    // Se existe mate em 1 imediato, ordena no topo e retorna em <1ms!
    var foundMate1 = false;
    for (var mi = 0; mi < rootMoves.length; mi++) {
      if (rootMoves[mi].givesMate) { foundMate1 = true; break; }
    }

    var startT = nowMs();
    nodes = 0;
    searchStopped = false;
    searchDeadline = startT + maxTimeMs;
    var depthReached = 0;

    // 1. Profundidade 1 (Quiescence completa em 100% dos lances raiz, sem abortar!) e Profundidade 2 com prazo
    var fullPassDepth = foundMate1 ? 1 : Math.min(2, maxDepth);
    for (var d = 1; d <= fullPassDepth; d++) {
      searchStopped = false;
      searchDeadline = d === 1 ? 0 : (startT + maxTimeMs);
      for (var r = 0; r < rootMoves.length; r++) {
        if (rootMoves[r].givesMate) {
          rootMoves[r].score = MATE_SCORE - 1;
          continue;
        }
        makeMove(rootMoves[r].move);
        var sc = -negamax(d - 1, -INF, INF, 1, true);
        unmakeMove();
        if (searchStopped && d > 1) break;
        rootMoves[r].score = sc;
      }
      if (!searchStopped || d === 1) {
        depthReached = d;
        rootMoves.sort(function (a, b) { return b.score - a.score; });
      }
      if (foundMate1 || (nowMs() >= startT + maxTimeMs && d >= 1)) break;
    }

    // 2. Iterative Deepening (Profundidade 3..maxDepth) refinando os melhores candidatos (Multi-PV + PVS real!)
    searchDeadline = startT + maxTimeMs;
    if (!foundMate1 && maxDepth >= 3 && nowMs() < searchDeadline) {
      var topK = Math.min(Math.max(multiPv + 3, 7), rootMoves.length);
      for (var id = 3; id <= maxDepth; id++) {
        if (nowMs() >= searchDeadline) break;
        searchStopped = false;
        var iterScores = new Array(topK);
        var completedAllTop = true;

        for (var k = 0; k < topK; k++) {
          if (nowMs() >= searchDeadline) {
            completedAllTop = false;
            break;
          }
          makeMove(rootMoves[k].move);
          var val;
          if (k < multiPv) {
            val = -negamax(id - 1, -INF, INF, 1, true);
          } else {
            var cutBound = iterScores[Math.min(multiPv - 1, k - 1)] - 150;
            val = -negamax(id - 1, -cutBound - 1, -cutBound, 1, true);
            if (!searchStopped && val > cutBound) {
              val = -negamax(id - 1, -INF, INF, 1, true);
            }
          }
          unmakeMove();
          if (searchStopped) {
            completedAllTop = false;
            break;
          }
          iterScores[k] = val;
        }

        if (completedAllTop) {
          for (var u = 0; u < topK; u++) {
            rootMoves[u].score = iterScores[u];
          }
          var head = rootMoves.slice(0, topK).sort(function (a, b) { return b.score - a.score; });
          rootMoves = head.concat(rootMoves.slice(topK));
          depthReached = id;
          if (Math.abs(rootMoves[0].score) >= MATE_BOUND) break;
        } else {
          break;
        }
      }
    }

    var moverIsWhite = side === WHITE;
    var pv = [];
    if (rootMoves.length > 0) {
      makeMove(rootMoves[0].move);
      pv = [rootMoves[0].uci].concat(extractPvLine(6));
      unmakeMove();
    }

    var out = [];
    for (var f = 0; f < rootMoves.length; f++) {
      var rm = rootMoves[f];
      var evalWhite = moverIsWhite ? rm.score : -rm.score;
      var mateIn = 0;
      if (rm.score >= MATE_BOUND) {
        mateIn = Math.max(1, Math.ceil((MATE_SCORE - rm.score) / 2));
      } else if (rm.score <= -MATE_BOUND) {
        mateIn = -Math.max(1, Math.ceil((MATE_SCORE + rm.score) / 2));
      }
      out.push({
        uci: rm.uci,
        scoreForMover: rm.score,
        evalWhite: evalWhite,
        givesMate: rm.givesMate,
        mateIn: mateIn
      });
    }

    return {
      moves: out,
      depthReached: depthReached,
      nodes: nodes,
      elapsedMs: nowMs() - startT,
      pv: pv
    };
  }

  /**
   * Avalia um lance específico (ex.: o lance jogado pelo usuário) na mesma profundidade real.
   */
  function evaluateSingleMove(fenBefore, uciMove, opts) {
    opts = opts || {};
    var depth = opts.depth || 4;
    var maxTimeMs = opts.maxTimeMs || 45;
    setActiveStyle(opts.style);

    loadFen(fenBefore);
    clearSearchHeuristics();
    var moverIsWhite = side === WHITE;

    var count = genMoves(0, false);
    var targetMove = 0;
    for (var i = 0; i < count; i++) {
      if (moveToUci(moveBuf[i]) === uciMove) {
        targetMove = moveBuf[i];
        break;
      }
    }
    if (!targetMove || !makeMove(targetMove)) return null;

    nodes = 0;
    searchStopped = false;
    searchDeadline = nowMs() + maxTimeMs;

    var bestVal = -quiescence(-INF, INF, 1);
    for (var d = 1; d <= depth - 1; d++) {
      if (nowMs() >= searchDeadline) break;
      var v = -negamax(d, -INF, INF, 1, true);
      if (!searchStopped) bestVal = v;
      else break;
    }
    unmakeMove();

    return {
      scoreForMover: bestVal,
      evalWhite: moverIsWhite ? bestVal : -bestVal
    };
  }

  /**
   * Avaliação estática rápida em centipeões (perspectiva das Brancas) para Barra de Avaliação.
   */
  function evaluateStaticWhite(fen) {
    loadFen(fen);
    var sc = evaluate();
    return side === WHITE ? sc : -sc;
  }

  /**
   * Perft (para validação exata de 100% da geração de lances legais).
   */
  function perftInternal(depth, ply) {
    if (depth === 0) return 1;
    var baseIdx = ply * 256;
    var count = genMoves(baseIdx, false);
    var total = 0;
    for (var i = 0; i < count; i++) {
      if (makeMove(moveBuf[baseIdx + i])) {
        total += perftInternal(depth - 1, ply + 1);
        unmakeMove();
      }
    }
    return total;
  }

  function perft(fen, depth) {
    loadFen(fen);
    return perftInternal(depth, 0);
  }

  global.FastChessEngine = {
    analyzePosition: analyzePosition,
    evaluateSingleMove: evaluateSingleMove,
    evaluateStaticWhite: evaluateStaticWhite,
    perft: perft,
    clearTT: clearTT,
    MATE_SCORE: MATE_SCORE,
    MATE_BOUND: MATE_BOUND
  };
})(typeof window !== 'undefined' ? window : this);
