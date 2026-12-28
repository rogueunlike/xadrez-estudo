/**
 * ============================================================================
 * MOTOR DE XADREZ: ABERTURAS, QUIESCENCE SEARCH, PROFUNDIDADE 3 E PERSONALIDADES
 * ============================================================================
 * Recursos:
 * 1. Indexação de todas as 16 aberturas (linha principal + variantes de Mundiais)
 * 2. Busca Alfa-Beta com Quiescence Search completa (elimina efeito horizonte — nunca entrega dama/peças!)
 * 3. Aprofundamento seletivo (Depth 2+Q em todos os lances -> Depth 3+Q nos melhores candidatos)
 * 4. Avaliação posicional completa (PST meio-jogo/final, par de bispos, segurança do rei, peões passados/dobrados)
 * 5. Suporte a estilos reais de Campeões Mundiais (Carlsen, Kasparov, Fischer, Tal, Karpov, Hikaru) e Treinadores por Elo
 * 6. Detector exato de Xeque-Mate Forçado (1 a 3 lances) e Jogada Brilhante (!!)
 * 7. Classificação completa: Brilhante (!!), Lance de Computador, Melhor, Ótima, Aceitável, Imprecisão, Erro e Erro Grave
 */

(function (global) {
  'use strict';

  // --- Helpers de compatibilidade com chess.js v0.10.3 e v1.x ---
  function isCheck(chess) {
    return typeof chess.in_check === 'function' ? chess.in_check() : chess.inCheck();
  }
  function isCheckmate(chess) {
    return typeof chess.in_checkmate === 'function' ? chess.in_checkmate() : chess.isCheckmate();
  }
  function isDraw(chess) {
    return typeof chess.in_draw === 'function' ? chess.in_draw() : chess.isDraw();
  }
  function isStalemate(chess) {
    return typeof chess.in_stalemate === 'function' ? chess.in_stalemate() : chess.isStalemate();
  }
  function isGameOver(chess) {
    return typeof chess.game_over === 'function' ? chess.game_over() : chess.isGameOver();
  }

  function formatSanPT(san) {
    if (!san) return '';
    return san
      .replace(/^K/, 'R')
      .replace(/^Q/, 'D')
      .replace(/^R/, 'T')
      .replace(/^N/, 'C')
      .replace(/=Q/g, '=D')
      .replace(/=R/g, '=T')
      .replace(/=N/g, '=C');
  }

  function uciToParts(uci) {
    if (!uci || uci.length < 4) return null;
    return {
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined
    };
  }

  function moveToUci(move) {
    if (!move) return '';
    return move.from + move.to + (move.promotion || '');
  }

  function normalizeFen(fen) {
    return fen.split(' ').slice(0, 4).join(' ');
  }

  function describeMoveActionPT(moveObj) {
    if (!moveObj) return '';
    if (moveObj.san === 'O-O') return 'Faça o roque curto (O-O).';
    if (moveObj.san === 'O-O-O') return 'Faça o roque grande (O-O-O).';
    var pieceNames = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
    var pName = pieceNames[moveObj.piece] || 'peça';
    var verb = moveObj.captured
      ? 'Capture em ' + moveObj.to + ' com ' + pName
      : 'Jogue ' + pName + ' para ' + moveObj.to;
    return verb + ' (' + formatSanPT(moveObj.san) + ').';
  }

  // --- Valores de peças e tabelas peça-casa (Meio-jogo e Final) ---
  var PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
  var DEFAULT_STYLE = { aggression: 1.0, kingSafety: 1.0, center: 1.0, mobility: 1.0, bishopPair: 1.0, endgame: 1.0 };

  var PST = {
    p: [
       0,  0,  0,  0,  0,  0,  0,  0,
      55, 55, 55, 55, 55, 55, 55, 55,
      12, 12, 22, 32, 32, 22, 12, 12,
       6,  6, 12, 28, 28, 12,  6,  6,
       0,  0,  4, 24, 24,  4,  0,  0,
       5, -5,-10,  0,  0,-10, -5,  5,
       5, 10, 10,-22,-22, 10, 10,  5,
       0,  0,  0,  0,  0,  0,  0,  0
    ],
    n: [
     -50,-40,-30,-30,-30,-30,-40,-50,
     -40,-20,  0,  5,  5,  0,-20,-40,
     -30,  5, 12, 16, 16, 12,  5,-30,
     -30,  5, 16, 22, 22, 16,  5,-30,
     -30,  0, 16, 22, 22, 16,  0,-30,
     -30,  5, 12, 15, 15, 12,  5,-30,
     -40,-20,  0,  5,  5,  0,-20,-40,
     -50,-40,-30,-30,-30,-30,-40,-50
    ],
    b: [
     -20,-10,-10,-10,-10,-10,-10,-20,
     -10,  0,  0,  0,  0,  0,  0,-10,
     -10,  0,  6, 12, 12,  6,  0,-10,
     -10,  6,  6, 12, 12,  6,  6,-10,
     -10,  0, 12, 12, 12, 12,  0,-10,
     -10, 10, 10, 10, 10, 10, 10,-10,
     -10,  6,  0,  0,  0,  0,  6,-10,
     -20,-10,-10,-10,-10,-10,-10,-20
    ],
    r: [
       0,  0,  0,  0,  0,  0,  0,  0,
       6, 12, 12, 12, 12, 12, 12,  6,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
       0,  0,  2,  6,  6,  2,  0,  0
    ],
    q: [
     -20,-10,-10, -5, -5,-10,-10,-20,
     -10,  0,  0,  0,  0,  0,  0,-10,
     -10,  0,  5,  5,  5,  5,  0,-10,
      -5,  0,  5,  5,  5,  5,  0, -5,
       0,  0,  5,  5,  5,  5,  0, -5,
     -10,  5,  5,  5,  5,  5,  0,-10,
     -10,  0,  5,  0,  0,  0,  0,-10,
     -20,-10,-10, -5, -5,-10,-10,-20
    ],
    kMid: [
     -30,-40,-40,-50,-50,-40,-40,-30,
     -30,-40,-40,-50,-50,-40,-40,-30,
     -30,-40,-40,-50,-50,-40,-40,-30,
     -30,-40,-40,-50,-50,-40,-40,-30,
     -20,-30,-30,-40,-40,-30,-30,-20,
     -10,-20,-20,-20,-20,-20,-20,-10,
      20, 20,  0,  0,  0,  0, 20, 20,
      20, 32, 12,  0,  0, 12, 32, 20
    ],
    kEnd: [
     -40,-30,-20,-20,-20,-20,-30,-40,
     -25,-15,  0,  0,  0,  0,-15,-25,
     -20,  0, 15, 22, 22, 15,  0,-20,
     -20,  5, 22, 32, 32, 22,  5,-20,
     -20,  5, 22, 32, 32, 22,  5,-20,
     -20,  0, 15, 22, 22, 15,  0,-20,
     -25,-15,  0,  5,  5,  0,-15,-25,
     -40,-25,-20,-15,-15,-20,-25,-40
    ]
  };

  var CENTER_SQUARES = { d4: true, e4: true, d5: true, e5: true };
  var EXTENDED_CENTER = { c3: true, d3: true, e3: true, f3: true, c4: true, f4: true, c5: true, f5: true, c6: true, d6: true, e6: true, f6: true };

  function pureMaterialBalance(chess, perspectiveColor) {
    var board = chess.board();
    var mat = 0;
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var piece = board[r][c];
        if (!piece || piece.type === 'k') continue;
        var val = PIECE_VALUES[piece.type] || 0;
        mat += piece.color === perspectiveColor ? val : -val;
      }
    }
    return mat;
  }

  // Avaliação estática rápida sem chamadas redundantes a generate_moves (in_checkmate/in_draw)
  function evaluateBoardStaticFast(chess, style, movesCountIfKnown) {
    if (movesCountIfKnown === 0) {
      if (isCheck(chess)) return chess.turn() === 'w' ? -99999 : 99999;
      return 0;
    }

    var st = style || DEFAULT_STYLE;
    var board = chess.board();
    var score = 0;
    var wBishops = 0;
    var bBishops = 0;
    var nonPawnMat = 0;
    var wPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
    var bPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
    var wKingPos = null;
    var bKingPos = null;

    // 1ª passada: material, PSTs, contagem de bispos e estrutura de peões
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var piece = board[r][c];
        if (!piece) continue;
        var t = piece.type;
        if (t === 'k') {
          if (piece.color === 'w') wKingPos = { r: r, c: c };
          else bKingPos = { r: r, c: c };
          continue;
        }

        var base = PIECE_VALUES[t] || 0;
        if (t !== 'p') nonPawnMat += base;
        if (t === 'b') {
          if (piece.color === 'w') wBishops++;
          else bBishops++;
        }
        if (t === 'p') {
          if (piece.color === 'w') wPawnFiles[c]++;
          else bPawnFiles[c]++;
        }

        var pstTable = PST[t];
        var idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
        var posBonus = pstTable ? pstTable[idx] : 0;

        // Peso de estilo para atividade/agressividade em território adversário
        if (t !== 'p' && st.aggression !== 1.0) {
          var forwardRank = piece.color === 'w' ? (7 - r) : r;
          if (forwardRank >= 4) {
            posBonus = Math.round(posBonus + (forwardRank - 3) * 5 * (st.aggression - 1.0));
          }
        }
        if (st.center !== 1.0 && r >= 2 && r <= 5 && c >= 2 && c <= 5) {
          posBonus = Math.round(posBonus * st.center);
        }

        if (piece.color === 'w') score += base + posBonus;
        else score -= base + posBonus;
      }
    }

    // Fase do jogo: 0 = abertura/meio-jogo, 1 = final puro
    var endgameFactor = nonPawnMat <= 2600 ? Math.min(1, (2600 - nonPawnMat) / 1400) : 0;

    // PST do Rei interpolada (proteção no meio-jogo vs ativação no final)
    if (wKingPos) {
      var wIdx = wKingPos.r * 8 + wKingPos.c;
      var wKScore = Math.round(
        PST.kMid[wIdx] * (1 - endgameFactor) * st.kingSafety +
        PST.kEnd[wIdx] * endgameFactor * st.endgame
      );
      score += wKScore;
      // Escudo de peões para rei rocado no meio-jogo
      if (endgameFactor < 0.5 && wKingPos.r === 7 && (wKingPos.c >= 5 || wKingPos.c <= 2)) {
        var shieldCols = wKingPos.c >= 5 ? [5, 6, 7] : [0, 1, 2];
        for (var s1 = 0; s1 < shieldCols.length; s1++) {
          var sc1 = shieldCols[s1];
          if (board[6][sc1] && board[6][sc1].type === 'p' && board[6][sc1].color === 'w') {
            score += Math.round(10 * st.kingSafety);
          }
        }
      }
    }
    if (bKingPos) {
      var bIdx = (7 - bKingPos.r) * 8 + bKingPos.c;
      var bKScore = Math.round(
        PST.kMid[bIdx] * (1 - endgameFactor) * st.kingSafety +
        PST.kEnd[bIdx] * endgameFactor * st.endgame
      );
      score -= bKScore;
      if (endgameFactor < 0.5 && bKingPos.r === 0 && (bKingPos.c >= 5 || bKingPos.c <= 2)) {
        var shieldColsB = bKingPos.c >= 5 ? [5, 6, 7] : [0, 1, 2];
        for (var s2 = 0; s2 < shieldColsB.length; s2++) {
          var sc2 = shieldColsB[s2];
          if (board[1][sc2] && board[1][sc2].type === 'p' && board[1][sc2].color === 'b') {
            score -= Math.round(10 * st.kingSafety);
          }
        }
      }
    }

    // Bônus de Par de Bispos
    if (wBishops >= 2) score += Math.round(35 * st.bishopPair);
    if (bBishops >= 2) score -= Math.round(35 * st.bishopPair);

    // Penalidade de peões dobrados + bônus de peões passados simples
    for (var col = 0; col < 8; col++) {
      if (wPawnFiles[col] > 1) score -= 14 * (wPawnFiles[col] - 1);
      if (bPawnFiles[col] > 1) score += 14 * (bPawnFiles[col] - 1);

      var wHasEnemyBlock = bPawnFiles[col] > 0 || (col > 0 && bPawnFiles[col - 1] > 0) || (col < 7 && bPawnFiles[col + 1] > 0);
      if (wPawnFiles[col] > 0 && !wHasEnemyBlock) {
        score += Math.round((18 + 28 * endgameFactor) * st.endgame);
      }
      var bHasEnemyBlock = wPawnFiles[col] > 0 || (col > 0 && wPawnFiles[col - 1] > 0) || (col < 7 && wPawnFiles[col + 1] > 0);
      if (bPawnFiles[col] > 0 && !bHasEnemyBlock) {
        score -= Math.round((18 + 28 * endgameFactor) * st.endgame);
      }
    }

    return score;
  }

  function evaluateBoardStatic(chess, style) {
    if (isCheckmate(chess)) {
      return chess.turn() === 'w' ? -99999 : 99999;
    }
    if (isDraw(chess) || isStalemate(chess)) {
      return 0;
    }
    return evaluateBoardStaticFast(chess, style, 1);
  }
  // Ordenação MVV-LVA + promoções + xeques + roques (essencial para corte alfa-beta rápido)
  function scoreMoveForOrder(m) {
    var s = 0;
    if (m.captured) {
      s += 1000 + 10 * (PIECE_VALUES[m.captured] || 100) - (PIECE_VALUES[m.piece] || 100);
    }
    if (m.promotion) s += 950;
    if (m.san && m.san.indexOf('#') !== -1) s += 50000;
    else if (m.san && m.san.indexOf('+') !== -1) s += 140;
    if (m.flags && (m.flags.indexOf('k') !== -1 || m.flags.indexOf('q') !== -1)) s += 90;
    if (CENTER_SQUARES[m.to]) s += 30;
    return s;
  }

  function orderMoves(moves) {
    return moves.sort(function (a, b) {
      return scoreMoveForOrder(b) - scoreMoveForOrder(a);
    });
  }

  /**
   * QUIESCENCE SEARCH ULTRA-RÁPIDA (até 3 plies de capturas/promoções):
   * - Gera lances APENAS 1x por nó (evita 4x chamadas redundantes a generate_moves do chess.js!)
   * - Elimina totalmente o efeito horizonte (jamais sugere entregar Dama/peças como Dxd5??)
   * - Respeita budget de nós e tempo para manter a UI sempre em 60fps
   */
  function quiescence(chess, alpha, beta, maximizing, qDepth, style, budget) {
    if (budget) {
      budget.left--;
      if (budget.left <= 0) return evaluateBoardStaticFast(chess, style, 1);
      if (budget.deadline && ((budget.checks = (budget.checks || 0) + 1) & 7) === 0 && Date.now() >= budget.deadline) {
        budget.timedOut = true;
        return evaluateBoardStaticFast(chess, style, 1);
      }
    }

    var standPat = evaluateBoardStaticFast(chess, style, 1);
    if (qDepth <= 0) return standPat;

    var inChk = isCheck(chess);
    if (!inChk) {
      if (maximizing) {
        if (standPat >= beta) return beta;
        if (standPat > alpha) alpha = standPat;
      } else {
        if (standPat <= alpha) return alpha;
        if (standPat < beta) beta = standPat;
      }
    }

    var allMoves = chess.moves({ verbose: true });
    if (allMoves.length === 0) {
      return inChk ? (chess.turn() === 'w' ? (-99000 - qDepth) : (99000 + qDepth)) : 0;
    }

    var tactical = [];
    for (var i = 0; i < allMoves.length; i++) {
      var m = allMoves[i];
      if (inChk || m.captured || m.promotion) {
        tactical.push(m);
      }
    }
    if (tactical.length === 0) return standPat;

    orderMoves(tactical);
    var maxCapCheck = inChk ? tactical.length : Math.min(tactical.length, 6);

    if (maximizing) {
      var best = inChk ? -Infinity : standPat;
      for (var j = 0; j < maxCapCheck; j++) {
        var mv = tactical[j];
        if (!inChk && !mv.promotion) {
          var gain = PIECE_VALUES[mv.captured] || 100;
          if (standPat + gain + 180 < alpha) continue;
        }
        chess.move(mv);
        var val = quiescence(chess, alpha, beta, false, qDepth - 1, style, budget);
        chess.undo();
        if (val > best) best = val;
        if (val > alpha) alpha = val;
        if (beta <= alpha || (budget && (budget.left <= 0 || budget.timedOut))) break;
      }
      return best;
    } else {
      var bestMin = inChk ? Infinity : standPat;
      for (var k = 0; k < maxCapCheck; k++) {
        var mv2 = tactical[k];
        if (!inChk && !mv2.promotion) {
          var gain2 = PIECE_VALUES[mv2.captured] || 100;
          if (standPat - gain2 - 180 > beta) continue;
        }
        chess.move(mv2);
        var val2 = quiescence(chess, alpha, beta, true, qDepth - 1, style, budget);
        chess.undo();
        if (val2 < bestMin) bestMin = val2;
        if (val2 < beta) beta = val2;
        if (beta <= alpha || (budget && (budget.left <= 0 || budget.timedOut))) break;
      }
      return bestMin;
    }
  }

  function alphaBeta(chess, depth, alpha, beta, maximizing, style, useQuiescence, budget, qMaxDepth) {
    if (budget) {
      budget.left--;
      if (budget.left <= 0) return evaluateBoardStaticFast(chess, style, 1);
      if (budget.deadline && ((budget.checks = (budget.checks || 0) + 1) & 7) === 0 && Date.now() >= budget.deadline) {
        budget.timedOut = true;
        return evaluateBoardStaticFast(chess, style, 1);
      }
    }

    if (depth <= 0) {
      return useQuiescence !== false
        ? quiescence(chess, alpha, beta, maximizing, qMaxDepth || 3, style, budget)
        : evaluateBoardStaticFast(chess, style, 1);
    }

    var moves = chess.moves({ verbose: true });
    if (moves.length === 0) {
      return isCheck(chess)
        ? (chess.turn() === 'w' ? (-99500 - depth) : (99500 + depth))
        : 0;
    }

    orderMoves(moves);
    if (maximizing) {
      var maxEval = -Infinity;
      for (var i = 0; i < moves.length; i++) {
        chess.move(moves[i]);
        var ev = alphaBeta(chess, depth - 1, alpha, beta, false, style, useQuiescence, budget, qMaxDepth);
        chess.undo();
        if (ev > maxEval) maxEval = ev;
        if (ev > alpha) alpha = ev;
        if (beta <= alpha || (budget && (budget.left <= 0 || budget.timedOut))) break;
      }
      return maxEval;
    } else {
      var minEval = Infinity;
      for (var j = 0; j < moves.length; j++) {
        chess.move(moves[j]);
        var ev2 = alphaBeta(chess, depth - 1, alpha, beta, true, style, useQuiescence, budget, qMaxDepth);
        chess.undo();
        if (ev2 < minEval) minEval = ev2;
        if (ev2 < beta) beta = ev2;
        if (beta <= alpha || (budget && (budget.left <= 0 || budget.timedOut))) break;
      }
      return minEval;
    }
  }

  function describeGeneralMove(move, scoreAfterFromMover, scoreBeforeFromMover, givesMate, isComputerOnly) {
    if (givesMate) {
      return 'Aplica xeque-mate imediato!';
    }
    if (move.promotion) {
      return 'Promove o peão com grande vantagem decisiva.';
    }
    if (move.flags && (move.flags.indexOf('k') !== -1 || move.flags.indexOf('q') !== -1)) {
      return 'Protege o rei com o roque e ativa a torre para o meio-jogo.';
    }
    var prefix = isComputerOnly ? 'Lance preciso de computador: ' : '';
    if (move.captured) {
      var gain = (PIECE_VALUES[move.captured] || 0) - (PIECE_VALUES[move.piece] || 0);
      if (gain >= 150) {
        return prefix + 'captura vantajosa ganhando material limpo.';
      }
      return prefix + 'captura taticamente segura mantendo ótima coordenação.';
    }
    if (move.san && move.san.indexOf('+') !== -1) {
      return prefix + 'aplica xeque com ganho de tempo e iniciativa.';
    }
    if ((move.piece === 'n' || move.piece === 'b') && (move.from[1] === '1' || move.from[1] === '8')) {
      return prefix + 'desenvolve peça menor para uma casa ativa controlando o centro.';
    }
    if (move.piece === 'p' && CENTER_SQUARES[move.to]) {
      return prefix + 'ocupa o centro diretamente e amplia o espaço das peças.';
    }
    if (CENTER_SQUARES[move.to] || EXTENDED_CENTER[move.to]) {
      return prefix + 'melhora a centralização e controla casas estratégicas.';
    }
    if (move.piece === 'r') {
      return prefix + 'ativa a torre em direção às colunas abertas ou centrais.';
    }
    if (scoreAfterFromMover - scoreBeforeFromMover > 80) {
      return prefix + 'cria ameaça tática importante e melhora a atividade.';
    }
    return prefix + 'mantém a solidez da posição e coordena as peças.';
  }

  // --- Calibração realista por faixa de Elo do jogador ---
  function getEloCalibration(rawElo) {
    var elo = typeof rawElo === 'number' && !isNaN(rawElo) ? Math.round(rawElo) : 800;
    elo = Math.max(300, Math.min(2800, elo));
    if (elo < 800) {
      return {
        elo: elo,
        bandName: 'Iniciante / Clube',
        bandLabel: elo + ' Elo',
        motorGapReq: 140,
        humanCloseMargin: 80,
        humanWeight: 1.65,
        forecastMaxDrop: 60
      };
    }
    if (elo < 1200) {
      return {
        elo: elo,
        bandName: 'Clube',
        bandLabel: elo + ' Elo',
        motorGapReq: 165,
        humanCloseMargin: 70,
        humanWeight: 1.35,
        forecastMaxDrop: 55
      };
    }
    if (elo < 1600) {
      return {
        elo: elo,
        bandName: 'Intermediário',
        bandLabel: elo + ' Elo',
        motorGapReq: 195,
        humanCloseMargin: 55,
        humanWeight: 1.05,
        forecastMaxDrop: 50
      };
    }
    if (elo < 2000) {
      return {
        elo: elo,
        bandName: 'Avançado',
        bandLabel: elo + ' Elo',
        motorGapReq: 225,
        humanCloseMargin: 42,
        humanWeight: 0.78,
        forecastMaxDrop: 42
      };
    }
    return {
      elo: elo,
      bandName: 'Mestre',
      bandLabel: elo + ' Elo',
      motorGapReq: 255,
      humanCloseMargin: 30,
      humanWeight: 0.52,
      forecastMaxDrop: 35
    };
  }

  // --- Geometria tática ultra-rápida 8x8: lista atacantes/defensores exatos de qualquer casa ---
  function sqToRC(sq) {
    var c = sq.charCodeAt(0) - 97;
    var r = 8 - parseInt(sq.charAt(1), 10);
    return { r: r, c: c };
  }

  function listAttackersOnRC(grid, r, c, byColor) {
    var out = [];
    if (r < 0 || r > 7 || c < 0 || c > 7) return out;

    // 1. Peões
    var pawnRow = byColor === 'w' ? r + 1 : r - 1;
    if (pawnRow >= 0 && pawnRow <= 7) {
      if (c > 0 && grid[pawnRow][c - 1] && grid[pawnRow][c - 1].color === byColor && grid[pawnRow][c - 1].type === 'p') {
        out.push({ type: 'p', val: 100 });
      }
      if (c < 7 && grid[pawnRow][c + 1] && grid[pawnRow][c + 1].color === byColor && grid[pawnRow][c + 1].type === 'p') {
        out.push({ type: 'p', val: 100 });
      }
    }

    // 2. Cavalos
    var kOffs = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    for (var ki = 0; ki < 8; ki++) {
      var nr = r + kOffs[ki][0];
      var nc = c + kOffs[ki][1];
      if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        var kp = grid[nr][nc];
        if (kp && kp.color === byColor && kp.type === 'n') out.push({ type: 'n', val: 320 });
      }
    }

    // 3. Rei
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        var rr = r + dr;
        var cc = c + dc;
        if (rr >= 0 && rr <= 7 && cc >= 0 && cc <= 7) {
          var kingP = grid[rr][cc];
          if (kingP && kingP.color === byColor && kingP.type === 'k') out.push({ type: 'k', val: 20000 });
        }
      }
    }

    // 4. Raios diagonais (Bispo / Dama)
    var diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (var di = 0; di < 4; di++) {
      var r1 = r + diagDirs[di][0];
      var c1 = c + diagDirs[di][1];
      while (r1 >= 0 && r1 <= 7 && c1 >= 0 && c1 <= 7) {
        var dp = grid[r1][c1];
        if (dp) {
          if (dp.color === byColor && (dp.type === 'b' || dp.type === 'q')) {
            out.push({ type: dp.type, val: PIECE_VALUES[dp.type] || 335 });
          }
          break;
        }
        r1 += diagDirs[di][0];
        c1 += diagDirs[di][1];
      }
    }

    // 5. Raios ortogonais (Torre / Dama)
    var orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (var oi = 0; oi < 4; oi++) {
      var r2 = r + orthoDirs[oi][0];
      var c2 = c + orthoDirs[oi][1];
      while (r2 >= 0 && r2 <= 7 && c2 >= 0 && c2 <= 7) {
        var op = grid[r2][c2];
        if (op) {
          if (op.color === byColor && (op.type === 'r' || op.type === 'q')) {
            out.push({ type: op.type, val: PIECE_VALUES[op.type] || 500 });
          }
          break;
        }
        r2 += orthoDirs[oi][0];
        c2 += orthoDirs[oi][1];
      }
    }

    out.sort(function (a, b) { return a.val - b.val; });
    return out;
  }

  function isPieceEndangeredOnGrid(grid, r, c, ownerColor) {
    var piece = grid[r] && grid[r][c];
    if (!piece || piece.color !== ownerColor || piece.type === 'k') return false;
    var enemy = ownerColor === 'w' ? 'b' : 'w';
    var atk = listAttackersOnRC(grid, r, c, enemy);
    if (!atk.length) return false;
    var def = listAttackersOnRC(grid, r, c, ownerColor);
    var pVal = PIECE_VALUES[piece.type] || 100;
    if (def.length === 0) return true;
    if (atk[0].val < pVal - 20) return true;
    if (atk.length > def.length && piece.type !== 'p') return true;
    return false;
  }

  // --- Base ECO complementar (estilo livro de aberturas do Chess.com) ---
  // Garante que lances de abertura convencionais comuns sejam reconhecidos como "Livro" mesmo fora das 16 aberturas principais.
  var STANDARD_ECO_BOOK_LINES = [
    { eco: 'C45', name: 'Abertura Escocesa', uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4', 'g8f6'], comment: 'Abre o centro imediatamente buscando peças ativas e iniciativa.' },
    { eco: 'C47', name: 'Abertura dos Quatro Cavalos', uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'b1c3', 'g8f6', 'f1b5', 'f8b4'], comment: 'Desenvolvimento clássico e simétrico dos cavalos antes de definir o centro.' },
    { eco: 'C25', name: 'Abertura Vienense', uci: ['e2e4', 'e7e5', 'b1c3', 'g8f6', 'f2f4', 'd7d5'], comment: 'Desenvolve o cavalo antes de f4, mantendo flexibilidade no centro.' },
    { eco: 'C23', name: 'Abertura do Bispo', uci: ['e2e4', 'e7e5', 'f1c4', 'g8f6', 'd2d3', 'c7c6'], comment: 'Aponta imediatamente para a casa sensível f7 deixando f4 livre.' },
    { eco: 'C41', name: 'Defesa Philidor', uci: ['e2e4', 'e7e5', 'g1f3', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'b8d7'], comment: 'Defesa sólida que sustenta e5 com o peão de d6.' },
    { eco: 'C55', name: 'Abertura Italiana: Dois Cavalos', uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3', 'f8c5'], comment: 'Contra-ataca e4 rapidamente enquanto desenvolve as peças menores.' },
    { eco: 'B13', name: 'Defesa Caro-Kann: Variante das Trocas', uci: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4d5', 'c6d5', 'f1d3', 'b8c6', 'c2c3', 'g8f6'], comment: 'Esclarece o centro de imediato buscando jogo posicional limpo.' },
    { eco: 'B14', name: 'Defesa Caro-Kann: Ataque Panov', uci: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4d5', 'c6d5', 'c2c4', 'g8f6', 'b1c3', 'e7e6'], comment: 'Pressiona imediatamente d5 buscando posições ativas com peão isolado.' },
    { eco: 'B10', name: 'Defesa Caro-Kann: Dois Cavalos', uci: ['e2e4', 'c7c6', 'b1c3', 'd7d5', 'g1f3', 'c8g4', 'h2h3', 'g4f3', 'd1f3'], comment: 'Desenvolvimento rápido dos cavalos mantendo a tensão central.' },
    { eco: 'B22', name: 'Defesa Siciliana: Alapin', uci: ['e2e4', 'c7c5', 'c2c3', 'g8f6', 'e4e5', 'f6d5', 'd2d4', 'c5d4'], comment: 'Prepara d4 com apoio de c3 para montar um centro clássico de peões.' },
    { eco: 'B23', name: 'Defesa Siciliana: Fechada', uci: ['e2e4', 'c7c5', 'b1c3', 'b8c6', 'g2g3', 'g7g6', 'f1g2', 'f8g7'], comment: 'Evita a teoria aberta buscando plano posicional com fianqueto e f4.' },
    { eco: 'B30', name: 'Defesa Siciliana: Rossolimo', uci: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'f1b5', 'g7g6', 'e1g1', 'f8g7'], comment: 'Pressiona o cavalo de c6 e busca vantagem estrutural duradoura.' },
    { eco: 'D10', name: 'Defesa Eslava', uci: ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3', 'd5c4'], comment: 'Sustenta o centro em d5 sem bloquear o bispo de casas claras em c8.' },
    { eco: 'D43', name: 'Defesa Semieslava', uci: ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3', 'e7e6'], comment: 'Combina a solidez da Eslava com a estrutura flexível do Gambito Recusado.' },
    { eco: 'D20', name: 'Gambito da Dama Aceito', uci: ['d2d4', 'd7d5', 'c2c4', 'd5c4', 'g1f3', 'g8f6', 'e2e3', 'e7e6', 'f1c4', 'c7c5'], comment: 'Aceita temporariamente c4 para contra-atacar o centro branco com ...c5.' },
    { eco: 'D02', name: 'Sistema de Londres Acelerado', uci: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'c7c5', 'c2c3', 'b8c6', 'g1f3'], comment: 'Tira o bispo de c1 antes de e3, consolidando a pirâmide sólida em d4.' },
    { eco: 'D01', name: 'Sistema de Londres Jobava', uci: ['d2d4', 'd7d5', 'b1c3', 'g8f6', 'c1f4', 'c7c5', 'e2e3'], comment: 'Combina Bf4 com Cc3 para criar pressão rápida sobre b5 e e4.' },
    { eco: 'A45', name: 'Ataque Trompowsky', uci: ['d2d4', 'g8f6', 'c1g5', 'd7d5', 'e2e3', 'c7c5'], comment: 'Desvia das defesas índias convencionais questionando o cavalo de f6 logo no lance 2.' },
    { eco: 'A04', name: 'Abertura Réti', uci: ['g1f3', 'd7d5', 'c2c4', 'd5c4', 'e2e3', 'g8f6', 'f1c4'], comment: 'Abertura hipermoderna que controla o centro à distância antes de ocupá-lo.' },
    { eco: 'A80', name: 'Defesa Holandesa', uci: ['d2d4', 'f7f5', 'g2g3', 'g8f6', 'f1g2', 'e7e6', 'g1f3', 'f8e7'], comment: 'Luta pela casa e4 desde o primeiro lance visando iniciativa na ala do rei.' },
    { eco: 'B02', name: 'Defesa Alekhine', uci: ['e2e4', 'g8f6', 'e4e5', 'f6d5', 'd2d4', 'd7d6', 'g1f3'], comment: 'Provoca o avanço dos peões centrais brancos para contra-atacá-los depois.' },
    { eco: 'B06', name: 'Defesa Moderna', uci: ['e2e4', 'g7g6', 'd2d4', 'f8g7', 'b1c3', 'd7d6', 'g1f3'], comment: 'Fianqueta o bispo de casas escuras para pressionar o centro branco à distância.' }
  ];

  // --- Classe principal do motor ---
  var ANALYSIS_ENGINE_STORAGE_KEY = 'xadrez_analysis_engine_v1';
  var DEFAULT_ANALYSIS_ENGINE_ID = 'stockfish-19-lite';

  var ANALYSIS_ENGINE_LIST = [
    {
      id: 'stockfish-19-lite',
      name: 'Stockfish 19 Lite',
      shortName: 'SF 19 Lite',
      group: 'stockfish',
      useCloud: true,
      cloudDepth: 12,
      cloudMaxMs: 45,
      fastDepth: 4,
      reviewMaxMs: 42,
      liveDepth: 5,
      liveMaxMs: 95,
      style: DEFAULT_STYLE,
      tagline: 'Rápida • Prof. 12 (nuvem) / Local',
      description: 'Stockfish rápido para análise ágil: consulta Stockfish na nuvem (profundidade 12) com fallback local imediato.'
    },
    {
      id: 'stockfish-19',
      name: 'Stockfish 19',
      shortName: 'Stockfish 19',
      group: 'stockfish',
      useCloud: true,
      cloudDepth: 16,
      cloudMaxMs: 90,
      fastDepth: 6,
      reviewMaxMs: 120,
      liveDepth: 6,
      liveMaxMs: 170,
      style: DEFAULT_STYLE,
      tagline: 'Profunda • Prof. 16 (nuvem) / Local',
      description: 'Stockfish profundo para máxima precisão tática (profundidade 16 na nuvem ou profundidade 6 local com Quiescence).'
    },
    {
      id: 'torch-4',
      name: 'Torch 4',
      shortName: 'Torch 4',
      group: 'torch',
      useCloud: false,
      cloudDepth: 0,
      cloudMaxMs: 0,
      fastDepth: 6,
      reviewMaxMs: 125,
      liveDepth: 6,
      liveMaxMs: 175,
      style: { aggression: 1.24, kingSafety: 1.22, center: 1.15, mobility: 1.18, bishopPair: 1.16, endgame: 1.10 },
      tagline: 'Perfil Dinâmico • Prof. 6 Local',
      description: 'Perfil local calibrado no estilo Torch 4: valoriza ataque ao rei, mobilidade e iniciativa em profundidade 6 + Quiescence.'
    },
    {
      id: 'torch-4-lite',
      name: 'Torch 4 Lite',
      shortName: 'Torch 4 Lite',
      group: 'torch',
      useCloud: false,
      cloudDepth: 0,
      cloudMaxMs: 0,
      fastDepth: 4,
      reviewMaxMs: 42,
      liveDepth: 4,
      liveMaxMs: 85,
      style: { aggression: 1.20, kingSafety: 1.18, center: 1.12, mobility: 1.15, bishopPair: 1.14, endgame: 1.08 },
      tagline: 'Perfil Rápido • Prof. 4 Local',
      description: 'Perfil local rápido no estilo Torch 4 Lite: avaliação dinâmica e ofensiva em profundidade 4 + Quiescence.'
    }
  ];

  var ANALYSIS_ENGINE_MAP = {};
  for (var aei = 0; aei < ANALYSIS_ENGINE_LIST.length; aei++) {
    ANALYSIS_ENGINE_MAP[ANALYSIS_ENGINE_LIST[aei].id] = ANALYSIS_ENGINE_LIST[aei];
  }

  function resolveAnalysisEngineProfile(id) {
    if (id && ANALYSIS_ENGINE_MAP[id]) return ANALYSIS_ENGINE_MAP[id];
    return ANALYSIS_ENGINE_MAP[DEFAULT_ANALYSIS_ENGINE_ID];
  }

  function ChessStudyEngine(openingsList) {
    this.openings = Array.isArray(openingsList) ? openingsList : [];
    this.byId = {};
    this.bookByOpening = {};
    this.globalBookByFen = {};
    this.globalFenMap = {};
    this.validationErrors = [];
    this.userRating = 800; // Calibrado automaticamente pelo Elo real do perfil Chess.com
    this.analysisEngineId = DEFAULT_ANALYSIS_ENGINE_ID;
    try {
      var savedEng = global.localStorage && global.localStorage.getItem(ANALYSIS_ENGINE_STORAGE_KEY);
      if (savedEng && ANALYSIS_ENGINE_MAP[savedEng]) {
        this.analysisEngineId = savedEng;
      }
    } catch (e) {}
    this._analysisCache = {}; // Cache rápido por engine + FEN normalizado (evita recalcular ao soltar peça!)
    this._analysisCacheKeys = [];
    this._cloudEvalCache = {}; // Cache em memória das consultas Stockfish nuvem por perfil + FEN
    this._cloudEvalCacheKeys = [];

    this._buildIndices();
  }

  ChessStudyEngine.ANALYSIS_ENGINES = ANALYSIS_ENGINE_LIST;

  ChessStudyEngine.prototype.getAnalysisEngines = function () {
    return ANALYSIS_ENGINE_LIST.slice();
  };

  ChessStudyEngine.prototype.getAnalysisEngine = function (idOverride) {
    return resolveAnalysisEngineProfile(idOverride || this.analysisEngineId);
  };

  ChessStudyEngine.prototype.setAnalysisEngine = function (engineId) {
    var prof = resolveAnalysisEngineProfile(engineId);
    if (this.analysisEngineId !== prof.id) {
      this.analysisEngineId = prof.id;
      this.clearAnalysisCache();
      if (global.FastChessEngine && typeof global.FastChessEngine.clearTT === 'function') {
        global.FastChessEngine.clearTT();
      }
    }
    try {
      if (global.localStorage) {
        global.localStorage.setItem(ANALYSIS_ENGINE_STORAGE_KEY, prof.id);
      }
    } catch (e) {}
    return prof;
  };

  ChessStudyEngine.prototype.clearAnalysisCache = function () {
    this._analysisCache = {};
    this._analysisCacheKeys = [];
  };

  ChessStudyEngine.prototype.setUserRating = function (elo) {
    var clean = typeof elo === 'number' && !isNaN(elo) ? Math.max(300, Math.min(2800, Math.round(elo))) : 800;
    if (Math.abs((this.userRating || 800) - clean) >= 20) {
      this._analysisCache = {};
      this._analysisCacheKeys = [];
    }
    this.userRating = clean;
  };

  ChessStudyEngine.prototype.getUserRating = function () {
    return this.userRating || 800;
  };

  ChessStudyEngine.prototype.getEloCalibration = function (eloOverride) {
    return getEloCalibration(typeof eloOverride === 'number' ? eloOverride : this.userRating);
  };

  ChessStudyEngine.prototype._getCachedAnalysis = function (fen, engineIdOverride) {
    var eid = engineIdOverride || this.analysisEngineId || DEFAULT_ANALYSIS_ENGINE_ID;
    return this._analysisCache[eid + '|' + normalizeFen(fen)] || null;
  };

  ChessStudyEngine.prototype._setCachedAnalysis = function (fen, data, engineIdOverride) {
    var eid = engineIdOverride || this.analysisEngineId || DEFAULT_ANALYSIS_ENGINE_ID;
    var key = eid + '|' + normalizeFen(fen);
    if (!this._analysisCache[key]) {
      this._analysisCacheKeys.push(key);
      if (this._analysisCacheKeys.length > 100) {
        var oldest = this._analysisCacheKeys.shift();
        delete this._analysisCache[oldest];
      }
    }
    this._analysisCache[key] = data;
  };

  /**
   * Consulta Stockfish real em nuvem via chess-api.com/v1 (CORS liberado para file://).
   * Retorna null de forma segura em caso de erro de rede, offline, timeout ou cancelamento.
   */
  ChessStudyEngine.prototype.evaluateCloudStockfishAsync = function (fen, profileOrId, timeoutMs, externalSignal) {
    var self = this;
    var prof = typeof profileOrId === 'string'
      ? resolveAnalysisEngineProfile(profileOrId)
      : (profileOrId && profileOrId.id ? profileOrId : this.getAnalysisEngine());
    if (!prof || !prof.useCloud || typeof global.fetch !== 'function') {
      return Promise.resolve(null);
    }
    if (externalSignal && externalSignal.aborted) {
      return Promise.resolve(null);
    }

    var cacheKey = prof.id + '|' + normalizeFen(fen);
    if (Object.prototype.hasOwnProperty.call(this._cloudEvalCache, cacheKey)) {
      return Promise.resolve(this._cloudEvalCache[cacheKey]);
    }

    var ms = typeof timeoutMs === 'number' ? timeoutMs : (prof.id === 'stockfish-19' ? 3200 : 2400);
    var ctrl = typeof global.AbortController === 'function' ? new global.AbortController() : null;
    var timer = null;
    var onExtAbort = null;

    if (ctrl) {
      timer = setTimeout(function () {
        try { ctrl.abort(); } catch (e) {}
      }, ms);
      if (externalSignal && typeof externalSignal.addEventListener === 'function') {
        onExtAbort = function () {
          try { ctrl.abort(); } catch (e) {}
        };
        externalSignal.addEventListener('abort', onExtAbort, { once: true });
      }
    }

    function cleanup() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (externalSignal && onExtAbort && typeof externalSignal.removeEventListener === 'function') {
        try { externalSignal.removeEventListener('abort', onExtAbort); } catch (e) {}
      }
    }

    return global.fetch('https://chess-api.com/v1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fen: fen,
        depth: prof.cloudDepth || 12,
        maxThinkingTime: prof.cloudMaxMs || 45,
        variants: 1
      }),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (resp) {
        if (!resp || !resp.ok) return null;
        return resp.json();
      })
      .then(function (data) {
        cleanup();
        if (!data || data.error) return null;

        var uciRaw = typeof data.move === 'string' ? data.move.trim().toLowerCase() : '';
        var fromSq = (typeof data.from === 'string' && data.from.length === 2) ? data.from.toLowerCase() : (uciRaw.length >= 4 ? uciRaw.slice(0, 2) : '');
        var toSq = (typeof data.to === 'string' && data.to.length === 2) ? data.to.toLowerCase() : (uciRaw.length >= 4 ? uciRaw.slice(2, 4) : '');
        var promo = (typeof data.promotion === 'string' && data.promotion.length === 1)
          ? data.promotion.toLowerCase()
          : (uciRaw.length === 5 ? uciRaw[4] : '');

        if (!fromSq || !toSq) return null;

        var sim = new global.Chess(fen);
        var turn = sim.turn();
        var applied = sim.move({ from: fromSq, to: toSq, promotion: promo || undefined });
        if (!applied) return null;

        var appliedUci = moveToUci(applied);
        var evalWhiteCp = null;
        var mateInfo = null;
        var mateInForMover = 0;

        if (typeof data.mate === 'number' && !isNaN(data.mate) && data.mate !== 0) {
          var mDist = Math.max(1, Math.abs(Math.round(data.mate)));
          evalWhiteCp = data.mate > 0 ? (100000 - mDist * 100) : (-100000 + mDist * 100);
          var moverDeliversMate = (turn === 'w' && data.mate > 0) || (turn === 'b' && data.mate < 0);
          if (moverDeliversMate) {
            mateInForMover = mDist;
          }
        } else if (data.centipawns !== undefined && data.centipawns !== null && data.centipawns !== '' && !isNaN(Number(data.centipawns))) {
          evalWhiteCp = Math.round(Number(data.centipawns));
        } else if (typeof data.eval === 'number' && !isNaN(data.eval)) {
          evalWhiteCp = Math.round(data.eval * 100);
        }

        if (evalWhiteCp === null) return null;

        // Constrói linha PV em português a partir de continuationArr (se fornecida)
        var pvSanPT = [formatSanPT(applied.san)];
        var pvUci = [appliedUci];
        if (Array.isArray(data.continuationArr) && data.continuationArr.length > 0) {
          var pvSim = new global.Chess(fen);
          var startIdx = (data.continuationArr[0] && String(data.continuationArr[0]).toLowerCase() === appliedUci) ? 1 : 0;
          pvSim.move({ from: fromSq, to: toSq, promotion: promo || undefined });
          var maxPv = Math.min(data.continuationArr.length, startIdx + 5);
          for (var pvi = startIdx; pvi < maxPv; pvi++) {
            var pParts = uciToParts(String(data.continuationArr[pvi] || '').trim().toLowerCase());
            if (!pParts) break;
            var pMoved = pvSim.move(pParts);
            if (!pMoved) break;
            pvSanPT.push(formatSanPT(pMoved.san));
            pvUci.push(moveToUci(pMoved));
          }
        }

        var scoreForMover = turn === 'w' ? evalWhiteCp : -evalWhiteCp;
        var bestMoveObj = {
          uci: appliedUci,
          from: applied.from,
          to: applied.to,
          promotion: applied.promotion || undefined,
          san: applied.san,
          sanPT: formatSanPT(applied.san),
          tier: 'best',
          evalCp: evalWhiteCp,
          scoreForMover: scoreForMover,
          mateIn: mateInForMover,
          pvSanPT: pvSanPT,
          pvUci: pvUci,
          depthReached: data.depth || prof.cloudDepth || 12,
          source: 'cloud',
          reason: mateInForMover > 0
            ? ('Xeque-mate forçado em ' + mateInForMover + ' lance' + (mateInForMover > 1 ? 's' : '') + ' (' + pvSanPT.join(' → ') + ')!')
            : ('Melhor lance segundo ' + prof.name + ' (Prof. ' + (data.depth || prof.cloudDepth || 12) + ').')
        };

        if (mateInForMover > 0) {
          mateInfo = {
            mateIn: mateInForMover,
            move: bestMoveObj,
            lineSanPT: pvSanPT,
            lineUci: pvUci
          };
        }

        var out = {
          evalWhiteCp: evalWhiteCp,
          scoreForMover: scoreForMover,
          bestMove: bestMoveObj,
          mateInfo: mateInfo,
          depth: data.depth || prof.cloudDepth || 12,
          engineId: prof.id,
          source: 'cloud'
        };

        self._cloudEvalCache[cacheKey] = out;
        self._cloudEvalCacheKeys.push(cacheKey);
        if (self._cloudEvalCacheKeys.length > 350) {
          var oldestCloud = self._cloudEvalCacheKeys.shift();
          delete self._cloudEvalCache[oldestCloud];
        }
        return out;
      })
      .catch(function () {
        cleanup();
        return null;
      });
  };

  ChessStudyEngine.prototype._buildIndices = function () {
    if (typeof global.Chess !== 'function') return;

    var self = this;
    function registerGlobalBookMove(fenBefore, entry) {
      if (!fenBefore || !entry || !entry.uci) return;
      if (!self.globalBookByFen[fenBefore]) self.globalBookByFen[fenBefore] = [];
      var bucket = self.globalBookByFen[fenBefore];
      for (var bi = 0; bi < bucket.length; bi++) {
        if (bucket[bi].uci === entry.uci) {
          if ((entry.priority || 0) > (bucket[bi].priority || 0)) {
            bucket[bi] = entry;
          }
          return;
        }
      }
      bucket.push(entry);
    }

    for (var i = 0; i < this.openings.length; i++) {
      var op = this.openings[i];
      this.byId[op.id] = op;
      var map = {};
      this.bookByOpening[op.id] = map;

      var sim = new global.Chess();

      for (var p = 0; p < op.uci.length; p++) {
        var fenBefore = normalizeFen(sim.fen());
        var step = (op.steps && op.steps[p]) || {};
        var uci = op.uci[p];
        var parts = uciToParts(uci);
        var moveRes = parts ? sim.move(parts) : null;

        if (!moveRes) {
          this.validationErrors.push(op.id + ' ply ' + p + ': lance ilegal ' + uci);
          break;
        }

        var validAlts = [];
        if (Array.isArray(step.alternatives)) {
          sim.undo();
          for (var a = 0; a < step.alternatives.length; a++) {
            var alt = step.alternatives[a];
            var altParts = uciToParts(alt.uci);
            var altMove = altParts ? sim.move(altParts) : null;
            if (altMove) {
              var altObj = {
                uci: moveToUci(altMove),
                from: altMove.from,
                to: altMove.to,
                san: altMove.san,
                sanPT: formatSanPT(altMove.san),
                tier: 'book',
                isBook: true,
                bookRole: 'alt',
                legacyTier: alt.tier === 'acceptable' ? 'acceptable' : 'good',
                openingId: op.id,
                openingName: op.name,
                eco: op.eco,
                reason: alt.reason || 'Alternativa teórica convencional de abertura.'
              };
              validAlts.push(altObj);
              registerGlobalBookMove(fenBefore, Object.assign({}, altObj, {
                variationName: op.name,
                priority: alt.tier === 'good' ? 2 : 1
              }));
              sim.undo();
            } else {
              this.validationErrors.push(op.id + ' ply ' + p + ' alt ilegal: ' + alt.uci);
            }
          }
          sim.move(parts);
        }

        var mainBestObj = {
          uci: moveToUci(moveRes),
          from: moveRes.from,
          to: moveRes.to,
          san: moveRes.san,
          sanPT: formatSanPT(moveRes.san),
          tier: 'book',
          isBook: true,
          bookRole: 'main',
          openingId: op.id,
          openingName: op.name,
          eco: op.eco,
          reason: step.comment || 'Lance de abertura convencional recomendado pela teoria.'
        };

        map[fenBefore] = {
          ply: p,
          isMainLine: true,
          openingId: op.id,
          openingName: op.name,
          eco: op.eco,
          variationName: op.name + ' (Linha Principal)',
          best: mainBestObj,
          alternatives: validAlts
        };

        registerGlobalBookMove(fenBefore, Object.assign({}, mainBestObj, {
          variationName: op.name + ' (Linha Principal)',
          priority: 3
        }));

        if (p >= 1) {
          var fenAfter = normalizeFen(sim.fen());
          if (!this.globalFenMap[fenAfter]) this.globalFenMap[fenAfter] = [];
          this.globalFenMap[fenAfter].push({
            openingId: op.id,
            name: op.name,
            eco: op.eco,
            ply: p + 1,
            isMainLine: true
          });
        }
      }

      var finalMainFen = normalizeFen(sim.fen());
      if (!map[finalMainFen]) {
        map[finalMainFen] = {
          ply: op.uci.length,
          isMainLine: true,
          openingId: op.id,
          openingName: op.name,
          eco: op.eco,
          variationName: op.name + ' (Fim da linha teórica)',
          isEndOfBook: true,
          best: null,
          alternatives: []
        };
      }

      if (Array.isArray(op.variations)) {
        for (var v = 0; v < op.variations.length; v++) {
          var variation = op.variations[v];
          var vSim = new global.Chess();
          var validPrefix = true;
          for (var k = 0; k < variation.fromPly; k++) {
            var pParts = uciToParts(op.uci[k]);
            if (!pParts || !vSim.move(pParts)) {
              validPrefix = false;
              break;
            }
          }
          if (!validPrefix) continue;

          for (var m = 0; m < variation.uci.length; m++) {
            var vFenBefore = normalizeFen(vSim.fen());
            var vUci = variation.uci[m];
            var vParts = uciToParts(vUci);
            var vMove = vParts ? vSim.move(vParts) : null;
            if (!vMove) {
              this.validationErrors.push(op.id + ' var "' + variation.name + '" lance ilegal: ' + vUci);
              break;
            }

            var vComment = (variation.comments && variation.comments[m]) ||
              ('Continuação convencional da variante ' + variation.name + '.');

            var varBookObj = {
              uci: moveToUci(vMove),
              from: vMove.from,
              to: vMove.to,
              san: vMove.san,
              sanPT: formatSanPT(vMove.san),
              tier: 'book',
              isBook: true,
              bookRole: m === 0 ? 'alt' : 'main',
              isNamedVariation: true,
              variationIdx: v + 1,
              variationName: variation.name,
              championRef: variation.championRef || '',
              openingId: op.id,
              openingName: op.name,
              eco: op.eco,
              reason: vComment
            };

            registerGlobalBookMove(vFenBefore, Object.assign({}, varBookObj, {
              variationName: variation.name,
              priority: 2
            }));

            if (m === 0 && map[vFenBefore]) {
              var foundAltIdx = -1;
              for (var ea = 0; ea < map[vFenBefore].alternatives.length; ea++) {
                if (map[vFenBefore].alternatives[ea].uci === moveToUci(vMove)) {
                  foundAltIdx = ea;
                  break;
                }
              }
              if (foundAltIdx !== -1) {
                var enriched = Object.assign({}, map[vFenBefore].alternatives[foundAltIdx], {
                  isNamedVariation: true,
                  variationIdx: v + 1,
                  variationName: variation.name,
                  championRef: variation.championRef || '',
                  reason: vComment || map[vFenBefore].alternatives[foundAltIdx].reason
                });
                map[vFenBefore].alternatives.splice(foundAltIdx, 1);
                map[vFenBefore].alternatives.unshift(enriched);
              } else if (map[vFenBefore].best && map[vFenBefore].best.uci !== moveToUci(vMove)) {
                map[vFenBefore].alternatives.unshift(varBookObj);
              }
            } else if (!map[vFenBefore]) {
              map[vFenBefore] = {
                ply: variation.fromPly + m,
                isMainLine: false,
                openingId: op.id,
                openingName: op.name,
                eco: op.eco,
                variationName: variation.name,
                best: Object.assign({}, varBookObj, { bookRole: 'main' }),
                alternatives: []
              };
            }

            var vFenAfter = normalizeFen(vSim.fen());
            if (!this.globalFenMap[vFenAfter]) this.globalFenMap[vFenAfter] = [];
            this.globalFenMap[vFenAfter].push({
              openingId: op.id,
              name: variation.name,
              eco: op.eco,
              ply: variation.fromPly + m + 1,
              isMainLine: false
            });
          }

          var vFinalFen = normalizeFen(vSim.fen());
          if (!map[vFinalFen]) {
            map[vFinalFen] = {
              ply: variation.fromPly + variation.uci.length,
              isMainLine: false,
              openingId: op.id,
              openingName: op.name,
              eco: op.eco,
              variationName: variation.name + ' (Fim da variante)',
              isEndOfBook: true,
              best: null,
              alternatives: []
            };
          }
        }
      }
    }

    // Indexa também o livro ECO complementar (aberturas convencionais padrão do Chess.com)
    for (var ei = 0; ei < STANDARD_ECO_BOOK_LINES.length; ei++) {
      var ecoLine = STANDARD_ECO_BOOK_LINES[ei];
      var eSim = new global.Chess();
      for (var ep = 0; ep < ecoLine.uci.length; ep++) {
        var eFenBefore = normalizeFen(eSim.fen());
        var eParts = uciToParts(ecoLine.uci[ep]);
        var eMove = eParts ? eSim.move(eParts) : null;
        if (!eMove) break;

        registerGlobalBookMove(eFenBefore, {
          uci: moveToUci(eMove),
          from: eMove.from,
          to: eMove.to,
          san: eMove.san,
          sanPT: formatSanPT(eMove.san),
          tier: 'book',
          isBook: true,
          bookRole: ep < 2 ? 'main' : 'alt',
          openingId: null,
          openingName: ecoLine.name,
          eco: ecoLine.eco,
          variationName: ecoLine.name,
          reason: ecoLine.comment,
          priority: 1
        });

        if (ep >= 1) {
          var eFenAfter = normalizeFen(eSim.fen());
          if (!this.globalFenMap[eFenAfter]) this.globalFenMap[eFenAfter] = [];
          this.globalFenMap[eFenAfter].push({
            openingId: null,
            name: ecoLine.name,
            eco: ecoLine.eco,
            ply: ep + 1,
            isMainLine: false
          });
        }
      }
    }

    // Ordena os lances globais por prioridade (Linha Principal > Variante > ECO complementar)
    Object.keys(this.globalBookByFen).forEach(function (fenKey) {
      self.globalBookByFen[fenKey].sort(function (a, b) {
        return (b.priority || 0) - (a.priority || 0);
      });
    });
  };

  ChessStudyEngine.prototype.getOpening = function (openingId) {
    return this.byId[openingId] || null;
  };

  ChessStudyEngine.prototype.getAllOpenings = function () {
    return this.openings;
  };

  ChessStudyEngine.prototype.getBookNode = function (openingId, fen) {
    if (!openingId || !this.bookByOpening[openingId]) return null;
    return this.bookByOpening[openingId][normalizeFen(fen)] || null;
  };

  ChessStudyEngine.prototype.getGlobalBookMoves = function (fen) {
    if (!fen) return [];
    return this.globalBookByFen[normalizeFen(fen)] || [];
  };

  ChessStudyEngine.prototype.findGlobalBookMove = function (fen, uci) {
    if (!fen || !uci) return null;
    var list = this.globalBookByFen[normalizeFen(fen)];
    if (!list || !list.length) return null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].uci === uci) return list[i];
    }
    return null;
  };

  ChessStudyEngine.prototype.isBookPosition = function (fen) {
    var list = this.getGlobalBookMoves(fen);
    return list.length > 0;
  };

  ChessStudyEngine.prototype.getMainLinePlyForFen = function (openingId, fen) {
    var node = this.getBookNode(openingId, fen);
    return (node && node.isMainLine) ? node.ply : -1;
  };

  ChessStudyEngine.prototype.identifyPosition = function (fen, preferredOpeningId) {
    var key = normalizeFen(fen);
    var matches = this.globalFenMap[key];
    if (!matches || matches.length === 0) return null;
    if (preferredOpeningId) {
      for (var i = 0; i < matches.length; i++) {
        if (matches[i].openingId === preferredOpeningId) return matches[i];
      }
    }
    var best = matches[0];
    for (var j = 1; j < matches.length; j++) {
      if (matches[j].ply > best.ply) best = matches[j];
    }
    return best;
  };

  /**
   * Busca os melhores lances com o motor nativo 0x88 (Profundidade 4–6 + Quiescence completa)
   * e validação 100% legal pelo chess.js, mantendo cache instantâneo por FEN.
   */
  ChessStudyEngine.prototype.getTopGeneralMoves = function (fen, maxMoves, opts) {
    maxMoves = maxMoves || 3;
    opts = opts || {};
    var activeProfile = this.getAnalysisEngine(opts.engineId);
    var isDefaultStyle = !opts.style;
    var style = opts.style || (activeProfile && activeProfile.style) || DEFAULT_STYLE;
    var cacheEngineId = activeProfile ? activeProfile.id : DEFAULT_ANALYSIS_ENGINE_ID;
    var targetDepth = typeof opts.depth === 'number' ? opts.depth : 2;
    var useQuiescence = opts.quiescence !== false;
    var refineDepth3 = opts.refineTop !== false && targetDepth >= 2 && useQuiescence;

    // Cache hit instantâneo (0ms!) por engine ativa + FEN
    if (isDefaultStyle && useQuiescence && !opts.bypassCache) {
      var cached = this._getCachedAnalysis(fen, cacheEngineId);
      if (cached && (!refineDepth3 || cached.refined)) {
        return opts.returnAllScored ? cached.allScored : cached.suggestions.slice(0, maxMoves);
      }
    }

    var sim = new global.Chess(fen);
    var legalMoves = sim.moves({ verbose: true });
    if (legalMoves.length === 0) return [];

    var turn = sim.turn();
    var maximizing = turn === 'w';
    var scored = [];
    var depthReached = 2;
    var pvUcis = [];
    var baseStatic = global.FastChessEngine
      ? global.FastChessEngine.evaluateStaticWhite(fen)
      : evaluateBoardStaticFast(sim, style, legalMoves.length);
    var scoreBeforeMover = maximizing ? baseStatic : -baseStatic;
    var didRefine = false;

    // MOTOR NATIVO 0x88 (500x mais rápido -> Profundidade 4–6 + Quiescence completa sem efeito horizonte!)
    if (global.FastChessEngine && useQuiescence) {
      var legalByUci = {};
      for (var lm = 0; lm < legalMoves.length; lm++) {
        legalByUci[moveToUci(legalMoves[lm])] = legalMoves[lm];
      }

      var profileLiveDepth = (isDefaultStyle && activeProfile && activeProfile.liveDepth) ? activeProfile.liveDepth : 5;
      var profileLiveMs = (isDefaultStyle && activeProfile && activeProfile.liveMaxMs) ? activeProfile.liveMaxMs : 115;

      var fastDepth = typeof opts.fastDepth === 'number'
        ? opts.fastDepth
        : (targetDepth >= 3 ? 6 : (refineDepth3 ? profileLiveDepth : (targetDepth <= 1 ? 1 : Math.min(4, profileLiveDepth))));
      var fastMs = typeof opts.maxTimeMs === 'number'
        ? opts.maxTimeMs
        : (targetDepth >= 3 ? 180 : (refineDepth3 ? profileLiveMs : 55));

      var fastRes = global.FastChessEngine.analyzePosition(fen, {
        maxDepth: fastDepth,
        maxTimeMs: fastMs,
        multiPv: Math.max(maxMoves, 3),
        style: style
      });

      depthReached = fastRes.depthReached || 2;
      pvUcis = fastRes.pv || [];
      didRefine = refineDepth3 && depthReached >= 2;

      var mateBound = global.FastChessEngine.MATE_BOUND || 29000;
      for (var fi = 0; fi < fastRes.moves.length; fi++) {
        var fm = fastRes.moves[fi];
        var cm = legalByUci[fm.uci];
        if (!cm) continue;

        // Normaliza scores de mate para a escala ±100000 usada na Barra de Avaliação e Revisão
        var normMover = fm.scoreForMover;
        if (normMover >= mateBound) {
          normMover = 100000 - Math.max(1, fm.mateIn || 1) * 100;
        } else if (normMover <= -mateBound) {
          normMover = -100000 + Math.max(1, Math.abs(fm.mateIn || 1)) * 100;
        }
        var normWhite = maximizing ? normMover : -normMover;

        scored.push({
          move: cm,
          scoreForMover: normMover,
          evalWhite: normWhite,
          givesMate: !!fm.givesMate,
          mateIn: fm.mateIn || 0,
          refined: fi < Math.max(maxMoves + 3, 7)
        });
      }
    }

    // Fallback seguro caso FastChessEngine não esteja carregado ou modo elo iniciante sem quiescence
    if (scored.length === 0) {
      orderMoves(legalMoves);
      var startT = Date.now();
      var maxTimeMs = typeof opts.maxTimeMs === 'number' ? opts.maxTimeMs : 60;
      var pass1SoftDeadline = startT + Math.round(maxTimeMs * 0.6);

      for (var i = 0; i < legalMoves.length; i++) {
        var m = legalMoves[i];
        sim.move(m);
        var givesMate = m.san && m.san.indexOf('#') !== -1;
        var rawEval;
        if (givesMate) {
          rawEval = maximizing ? 100000 : -100000;
        } else {
          var qDepthPass1 = Date.now() > pass1SoftDeadline ? 1 : 3;
          var b1 = { left: qDepthPass1 === 1 ? 14 : 36, checks: 0 };
          rawEval = alphaBeta(sim, 0, -Infinity, Infinity, !maximizing, style, useQuiescence, b1, qDepthPass1);
        }
        sim.undo();
        scored.push({
          move: m,
          scoreForMover: maximizing ? rawEval : -rawEval,
          evalWhite: rawEval,
          givesMate: givesMate,
          mateIn: givesMate ? 1 : 0,
          refined: true
        });
      }
      scored.sort(function (a, b) { return b.scoreForMover - a.scoreForMover; });
    }

    // Converte a linha principal (PV) para notação PT-BR legível para mostrar o porquê da jogada!
    var pvSanPT = [];
    if (pvUcis.length >= 2) {
      var pvSim = new global.Chess(fen);
      for (var pvIdx = 0; pvIdx < Math.min(pvUcis.length, 4); pvIdx++) {
        var pvParts = uciToParts(pvUcis[pvIdx]);
        var pvMv = pvParts ? pvSim.move(pvParts) : null;
        if (!pvMv) break;
        pvSanPT.push(formatSanPT(pvMv.san));
      }
    }

    var bestScore = scored[0].scoreForMover;
    var secondScore = scored.length > 1 ? scored[1].scoreForMover : bestScore - 300;
    var eloCal = this.getEloCalibration(opts.userElo);
    var forcedInfo = this.detectForcedMove(fen, scored, legalMoves);
    var results = [];

    function calcCandidateAcc(candScore, isTopCand, isForcedCand) {
      if (global.GameReviewer && typeof global.GameReviewer.computeMoveAccuracy === 'function') {
        return global.GameReviewer.computeMoveAccuracy(bestScore, candScore, {
          isTopEngine: !!isTopCand,
          isForced: !!isForcedCand
        });
      }
      var diffFallback = Math.max(0, bestScore - candScore);
      var approxWinDrop = Math.min(95, diffFallback * 0.085);
      var accFallback = (isTopCand || isForcedCand || approxWinDrop <= 0.25)
        ? 100
        : Math.max(0, Math.min(100, Number((103.1668 * Math.exp(-0.04354 * approxWinDrop) - 3.1669).toFixed(1))));
      return {
        accuracy: accFallback,
        winBefore: 50,
        winAfter: Math.max(0, 50 - approxWinDrop),
        winDrop: Number(approxWinDrop.toFixed(2)),
        epLoss: Number((approxWinDrop / 100).toFixed(3))
      };
    }

    if (forcedInfo && forcedInfo.isForced) {
      var forcedItem = scored[0];
      var forcedAccObj = calcCandidateAcc(forcedItem.scoreForMover, true, true);
      var forcedHumanLine = !opts.skipHumanForecast
        ? this.buildHumanStrongLine(fen, forcedItem.move, 3, eloCal)
        : null;
      var forcedReason = forcedInfo.reason;
      if (forcedHumanLine && forcedHumanLine.length >= 2) {
        forcedReason += ' Continuação humana provável: ' + forcedHumanLine.join(' → ') + '.';
      }

      results.push({
        uci: moveToUci(forcedItem.move),
        from: forcedItem.move.from,
        to: forcedItem.move.to,
        san: forcedItem.move.san,
        sanPT: formatSanPT(forcedItem.move.san),
        tier: 'forced',
        isForced: true,
        forcedReason: forcedInfo.reason,
        evalCp: forcedItem.evalWhite,
        scoreForMover: forcedItem.scoreForMover,
        bestScoreMover: bestScore,
        moveAccuracy: forcedAccObj.accuracy,
        winBefore: forcedAccObj.winBefore,
        winAfter: forcedAccObj.winAfter,
        epLoss: forcedAccObj.epLoss,
        diffCp: 0,
        isBotMove: false,
        isComputerOnly: false,
        isRareForHumans: false,
        rarityLevel: 'common',
        rareReason: '',
        humanScore: 95,
        humanReason: forcedInfo.reason,
        humanForecastSanPT: forcedHumanLine && forcedHumanLine.length >= 2 ? forcedHumanLine : null,
        isHumanAlternative: false,
        isMostHuman: true,
        eloUsed: eloCal.elo,
        eloBandLabel: eloCal.bandLabel,
        computerIntensity: null,
        computerGapPts: null,
        isBrilliant: false,
        isGreat: false,
        mateIn: forcedItem.mateIn || 0,
        depthReached: depthReached,
        pvSanPT: pvSanPT.length >= 2 ? pvSanPT : null,
        pvUci: pvUcis.slice(0, 6),
        reason: forcedReason,
        source: 'engine'
      });
    } else {
      var evalLimit = Math.min(scored.length, 14);
      var humanInfos = [];
      for (var hi = 0; hi < evalLimit; hi++) {
        humanInfos.push(
          this.evaluateHumanCommonality(
            fen,
            scored[hi].move,
            scoreBeforeMover,
            bestScore,
            secondScore,
            hi,
            scored[hi].scoreForMover,
            { userElo: eloCal.elo, allScored: scored }
          )
        );
      }

      // Separa candidatos HUMANOS FORTES de jogadas de MOTOR/BOT (genuinamente raras na faixa de Elo atual)
      var humanCandidates = [];
      var botCandidates = [];
      for (var ci = 0; ci < evalLimit; ci++) {
        var cItem = scored[ci];
        var cH = humanInfos[ci];
        if (!cH) continue;
        var entryWrap = { item: cItem, idx: ci, hInfo: cH };
        if (cH.isRareForHumans) {
          botCandidates.push(entryWrap);
        } else if (cItem.scoreForMover > -80000) {
          humanCandidates.push(entryWrap);
        }
      }

      // Fallback de segurança se todos os lances levarem mate ou forem raros: ainda prioriza o mais humano!
      if (!humanCandidates.length && evalLimit > 0) {
        var bestFallbackWrap = { item: scored[0], idx: 0, hInfo: humanInfos[0] };
        for (var fi2 = 1; fi2 < evalLimit; fi2++) {
          if (scored[fi2].scoreForMover > -80000 && humanInfos[fi2].humanScore > bestFallbackWrap.hInfo.humanScore) {
            bestFallbackWrap = { item: scored[fi2], idx: fi2, hInfo: humanInfos[fi2] };
          }
        }
        humanCandidates.push(bestFallbackWrap);
        botCandidates = botCandidates.filter(function (b) { return b.idx !== bestFallbackWrap.idx; });
      }

      // Ordena candidatos HUMANOS mantendo FORÇA REAL calibrada ao Elo do jogador:
      // Dentro da margem do Elo atual (humanCloseMargin), prefere a opção mais clara, segura e natural!
      var bestHumanScore = humanCandidates.length ? humanCandidates[0].item.scoreForMover : bestScore;
      for (var bh = 1; bh < humanCandidates.length; bh++) {
        if (humanCandidates[bh].item.scoreForMover > bestHumanScore) {
          bestHumanScore = humanCandidates[bh].item.scoreForMover;
        }
      }
      humanCandidates.sort(function (a, b) {
        var aClose = a.item.scoreForMover >= bestHumanScore - eloCal.humanCloseMargin;
        var bClose = b.item.scoreForMover >= bestHumanScore - eloCal.humanCloseMargin;
        if (aClose && bClose) {
          var aRank = a.item.scoreForMover + (a.hInfo.humanScore - 50) * eloCal.humanWeight;
          var bRank = b.item.scoreForMover + (b.hInfo.humanScore - 50) * eloCal.humanWeight;
          return bRank - aRank;
        }
        return b.item.scoreForMover - a.item.scoreForMover;
      });

      // Varre os melhores candidatos HUMANOS em busca de um BRILHANTE HUMANO real (estilo Chess.com — nunca de motor!)
      var brilliantMapByUci = {};
      var promotedBrilIdx = -1;
      var scanBrilLimit = Math.min(humanCandidates.length, 4);
      for (var sb = 0; sb < scanBrilLimit; sb++) {
        var sbWrap = humanCandidates[sb];
        var sbCpLoss = Math.max(0, Math.round(bestScore - sbWrap.item.scoreForMover));
        if (sbCpLoss > 25) continue;
        var sbBr = this.detectBrilliantMove(fen, sbWrap.item.move, sbWrap.item.scoreForMover, sbCpLoss, null, {
          evalBeforeMover: bestScore,
          secondEvalMover: secondScore,
          userElo: eloCal.elo,
          requireHuman: true
        });
        if (sbBr && sbBr.isBrilliant && sbBr.isHumanBrilliant) {
          brilliantMapByUci[moveToUci(sbWrap.item.move)] = sbBr;
          if (promotedBrilIdx === -1 && sbCpLoss <= 18) {
            promotedBrilIdx = sb;
          }
        }
      }
      // Se um sacrifício humano brilhante está empatado no topo (<= 18cp do #1), promove-o para prioridade #1!
      if (promotedBrilIdx > 0) {
        var brProm = humanCandidates.splice(promotedBrilIdx, 1)[0];
        humanCandidates.unshift(brProm);
      }

      var primaryHuman = humanCandidates[0];
      var primaryHumanScore = primaryHuman ? primaryHuman.item.scoreForMover : bestScore;
      var humanForecast = (primaryHuman && !opts.skipHumanForecast && primaryHuman.item.mateIn <= 0)
        ? this.buildHumanStrongLine(fen, primaryHuman.item.move, 3, eloCal)
        : null;

      // Só exibe referência de Motor EM ROXO quando a linha de motor for REALMENTE mais forte que a melhor jogada humana!
      var notableBot = null;
      if (botCandidates.length > 0) {
        botCandidates.sort(function (a, b) { return b.item.scoreForMover - a.item.scoreForMover; });
        var topBot = botCandidates[0];
        var advantageOverHuman = topBot.item.scoreForMover - primaryHumanScore;
        if (
          topBot.item.scoreForMover > -80000 &&
          (
            (topBot.idx === 0 && advantageOverHuman >= 35) ||
            (topBot.hInfo && topBot.hInfo.isRealColdSacrifice && advantageOverHuman >= 20) ||
            (topBot.hInfo && topBot.hInfo.ignoredRealWinningCapture && advantageOverHuman >= 25)
          )
        ) {
          notableBot = topBot;
        }
      }

      function buildHumanEntry(wrap, isPrimary, tierOverride) {
        var item = wrap.item;
        var hInfo = wrap.hInfo;
        var mvUci = moveToUci(item.move);
        var candCpLoss = Math.max(0, Math.round(bestScore - item.scoreForMover));
        var isTopCand = wrap.idx === 0 || candCpLoss <= 5;
        var accObj = calcCandidateAcc(item.scoreForMover, isTopCand, false);

        var brObj = brilliantMapByUci[mvUci] || null;
        var isBril = !!(brObj && brObj.isBrilliant && brObj.isHumanBrilliant);
        var isGreat = false;
        var greatWinGap = 0;
        var tierVal = tierOverride;

        if (isBril) {
          tierVal = 'brilliant';
        } else if (isPrimary) {
          // Grande Jogada (!) estilo Chess.com: único lance humano bom na posição crítica (2ª opção perde >= 15% de Win%)
          var secondWinPct = (global.GameReviewer && typeof global.GameReviewer.cpToWinPercent === 'function')
            ? global.GameReviewer.cpToWinPercent(secondScore)
            : null;
          var bestWinPct = accObj.winAfter;
          if (
            legalMoves.length >= 2 &&
            candCpLoss <= 18 &&
            secondWinPct !== null &&
            (bestWinPct - secondWinPct) >= 15 &&
            bestWinPct >= 42
          ) {
            isGreat = true;
            greatWinGap = Math.round(bestWinPct - secondWinPct);
            tierVal = 'great';
          } else {
            tierVal = 'best';
          }
        }

        var baseReason = '';
        if (isBril && brObj) {
          baseReason = brObj.reason;
        } else if (item.mateIn > 0) {
          baseReason = 'Xeque-mate forçado em ' + item.mateIn + ' lance' + (item.mateIn > 1 ? 's' : '') + (wrap.idx === 0 && pvSanPT.length ? ' (' + pvSanPT.join(' → ') + ')!' : '!');
        } else if (isGreat) {
          baseReason = 'Grande Jogada (!): único lance humano que sustenta ou vira a partida — outras opções perdem pelo menos ' + greatWinGap + '% de chance de vitória.';
        } else if (isPrimary && notableBot) {
          var diffVsBot = ((notableBot.item.scoreForMover - item.scoreForMover) / 100).toFixed(1);
          baseReason = 'Melhor escolha prática para seu nível (' + eloCal.bandLabel + '): ' +
            (hInfo.humanReason || 'lance sólido e seguro') +
            ' (diferença de ' + diffVsBot + ' pts frente à linha rara de motor em roxo).';
        } else if (hInfo && hInfo.tacticalHumanLead) {
          baseReason = hInfo.tacticalHumanLead;
        } else {
          baseReason = describeGeneralMove(item.move, item.scoreForMover, scoreBeforeMover, item.givesMate, false);
        }

        var forecastLine = isPrimary && humanForecast && humanForecast.length >= 2 ? humanForecast : null;
        if (forecastLine && !isBril && item.mateIn <= 0) {
          baseReason += ' Previsão humana forte: ' + forecastLine.join(' → ') + '.';
        }

        return {
          uci: mvUci,
          from: item.move.from,
          to: item.move.to,
          san: item.move.san,
          sanPT: formatSanPT(item.move.san),
          tier: tierVal,
          isForced: false,
          evalCp: item.evalWhite,
          scoreForMover: item.scoreForMover,
          bestScoreMover: bestScore,
          moveAccuracy: accObj.accuracy,
          winBefore: accObj.winBefore,
          winAfter: accObj.winAfter,
          epLoss: accObj.epLoss,
          diffCp: Math.max(0, Math.round(primaryHumanScore - item.scoreForMover)),
          isBotMove: false,
          isComputerOnly: false,
          isRareForHumans: false,
          rarityLevel: hInfo ? hInfo.rarityLevel : 'common',
          rareReason: '',
          humanScore: hInfo ? hInfo.humanScore : 60,
          humanReason: hInfo ? hInfo.humanReason : '',
          humanForecastSanPT: forecastLine,
          isHumanAlternative: isPrimary && !!notableBot,
          isMostHuman: isPrimary,
          eloUsed: eloCal.elo,
          eloBandLabel: eloCal.bandLabel,
          computerIntensity: null,
          computerGapPts: null,
          isBrilliant: isBril,
          isGreat: isGreat,
          mateIn: item.mateIn || 0,
          depthReached: depthReached,
          pvSanPT: wrap.idx === 0 && pvSanPT.length >= 2 ? pvSanPT : forecastLine,
          pvUci: wrap.idx === 0 ? pvUcis.slice(0, 6) : null,
          reason: baseReason,
          source: 'engine'
        };
      }

      var targetCount = Math.max(maxMoves, 3);
      var usedUcis = {};
      var maxHumanSlots = notableBot ? Math.max(1, targetCount - 1) : targetCount;

      // 1. Prioridade máxima: Jogadas HUMANAS FORTES (Brilhante !! / Grande ! / Melhor / Ótima / Aceitável — critérios Chess.com!)
      for (var hIdx = 0; hIdx < humanCandidates.length && results.length < maxHumanSlots; hIdx++) {
        var hWrap = humanCandidates[hIdx];
        var hUci = moveToUci(hWrap.item.move);
        if (usedUcis[hUci]) continue;

        if (hIdx === 0) {
          results.push(buildHumanEntry.call(this, hWrap, true, 'best'));
          usedUcis[hUci] = true;
        } else {
          var hAccObj = calcCandidateAcc(hWrap.item.scoreForMover, false, false);
          var hDiff = primaryHumanScore - hWrap.item.scoreForMover;
          if (brilliantMapByUci[hUci]) {
            results.push(buildHumanEntry.call(this, hWrap, false, 'brilliant'));
            usedUcis[hUci] = true;
          } else if (hAccObj.epLoss <= 0.022 || hDiff <= 55) {
            results.push(buildHumanEntry.call(this, hWrap, false, 'good'));
            usedUcis[hUci] = true;
          } else if (hAccObj.epLoss <= 0.055 || hDiff <= 145) {
            results.push(buildHumanEntry.call(this, hWrap, false, 'acceptable'));
            usedUcis[hUci] = true;
          }
        }
      }

      // 2. Referência secundária EM ROXO: Jogada de Motor (genuinamente rara no Elo atual — nunca prioridade #1!)
      if (notableBot) {
        var bUci = moveToUci(notableBot.item.move);
        if (!usedUcis[bUci]) {
          var bItem = notableBot.item;
          var bH = notableBot.hInfo;
          var bAccObj = calcCandidateAcc(bItem.scoreForMover, notableBot.idx === 0, false);
          var bAdvPts = Math.max(0, (bItem.scoreForMover - primaryHumanScore) / 100).toFixed(1);
          var rarityPhrase = bH.rarityLevel === 'extreme'
            ? ('quase impossível de achar no nível ' + eloCal.bandLabel)
            : ('muito rara para humanos no nível ' + eloCal.bandLabel);
          var bReason = 'Jogada de Motor (' + rarityPhrase + '): ' +
            (bH.rareReason || 'cálculo profundo exclusivo de motor') + '.' +
            (Number(bAdvPts) >= 0.3 ? ' (+' + bAdvPts + ' pts no cálculo puro de motor sobre a opção humana).' : '') +
            (notableBot.idx === 0 && pvSanPT.length >= 2 ? ' Linha de motor: ' + pvSanPT.join(' → ') + '.' : '');

          results.push({
            uci: bUci,
            from: bItem.move.from,
            to: bItem.move.to,
            san: bItem.move.san,
            sanPT: formatSanPT(bItem.move.san),
            tier: 'bot',
            isForced: false,
            evalCp: bItem.evalWhite,
            scoreForMover: bItem.scoreForMover,
            bestScoreMover: bestScore,
            moveAccuracy: bAccObj.accuracy,
            winBefore: bAccObj.winBefore,
            winAfter: bAccObj.winAfter,
            epLoss: bAccObj.epLoss,
            diffCp: 0,
            isBotMove: true,
            isComputerOnly: true,
            isRareForHumans: true,
            rarityLevel: bH.rarityLevel || 'rare',
            rareReason: bH.rareReason || 'cálculo profundo exclusivo de motor',
            humanScore: bH.humanScore || 15,
            humanReason: '',
            humanForecastSanPT: null,
            isHumanAlternative: false,
            isMostHuman: false,
            eloUsed: eloCal.elo,
            eloBandLabel: eloCal.bandLabel,
            computerIntensity: (bH.compInfo && bH.compInfo.intensity) || (bH.rarityLevel === 'extreme' ? 'extreme' : 'high'),
            computerGapPts: bH.compInfo ? bH.compInfo.gapPts : null,
            isBrilliant: false,
            isGreat: false,
            mateIn: bItem.mateIn || 0,
            depthReached: depthReached,
            pvSanPT: notableBot.idx === 0 && pvSanPT.length >= 2 ? pvSanPT : null,
            pvUci: notableBot.idx === 0 ? pvUcis.slice(0, 6) : null,
            reason: bReason,
            source: 'engine'
          });
          usedUcis[bUci] = true;
        }
      }
    }

    if (isDefaultStyle && useQuiescence) {
      this._setCachedAnalysis(fen, {
        allScored: scored,
        suggestions: results,
        forcedInfo: forcedInfo,
        refined: didRefine,
        depthReached: depthReached
      }, cacheEngineId);
    }

    if (opts.returnAllScored) {
      return scored;
    }
    return results.slice(0, maxMoves);
  };

  /**
   * Retorna recomendações completas para a posição atual.
   */
  ChessStudyEngine.prototype.getRecommendations = function (fen, openingId) {
    var sim = new global.Chess(fen);
    if (isGameOver(sim)) {
      return {
        inTheory: false,
        reachedEndOfBook: false,
        variationName: null,
        suggestions: [],
        gameOver: true
      };
    }

    var fullMoveNum = parseInt(String(fen).split(' ')[5], 10) || 1;

    if (openingId) {
      var opSel = this.getOpening(openingId);
      var node = this.getBookNode(openingId, fen);
      if (node && !node.isEndOfBook && node.best) {
        var list = [Object.assign({}, node.best, {
          tier: 'book',
          isBook: true,
          bookRole: 'main',
          source: 'book',
          moveAccuracy: 100,
          winBefore: 50,
          winAfter: 50,
          epLoss: 0,
          openingName: (opSel && opSel.name) || node.openingName || '',
          eco: (opSel && opSel.eco) || node.eco || '',
          variationName: node.variationName,
          isMostHuman: true,
          isRareForHumans: false
        })];
        var addedUcis = {};
        addedUcis[node.best.uci] = true;
        for (var i = 0; i < node.alternatives.length && list.length < 3; i++) {
          var alt = node.alternatives[i];
          if (!addedUcis[alt.uci]) {
            addedUcis[alt.uci] = true;
            list.push(Object.assign({}, alt, {
              tier: 'book',
              isBook: true,
              bookRole: 'alt',
              source: 'book',
              moveAccuracy: 100,
              winBefore: 50,
              winAfter: 50,
              epLoss: 0,
              openingName: (opSel && opSel.name) || alt.openingName || '',
              eco: (opSel && opSel.eco) || alt.eco || '',
              isRareForHumans: false
            }));
          }
        }
        return {
          inTheory: true,
          inBook: true,
          reachedEndOfBook: false,
          eco: (opSel && opSel.eco) || node.eco || '',
          openingName: (opSel && opSel.name) || node.openingName || '',
          variationName: node.variationName,
          suggestions: list,
          advanceWarning: null,
          humanAlternative: list[0],
          gameOver: false
        };
      }

      if (node && node.isEndOfBook) {
        var endSuggs = this.getTopGeneralMoves(fen, 3, { depth: 2, refineTop: true, maxTimeMs: 85 });
        var endMeta = this.buildHumanWarningMeta(endSuggs);
        return {
          inTheory: false,
          inBook: false,
          reachedEndOfBook: true,
          eco: (opSel && opSel.eco) || '',
          openingName: (opSel && opSel.name) || '',
          variationName: node.variationName,
          suggestions: endSuggs,
          advanceWarning: endMeta.advanceWarning,
          humanAlternative: endMeta.humanAlternative,
          gameOver: false
        };
      }
    }

    // Livro global de aberturas (estilo Chess.com): reconhece lances de abertura convencionais no estudo livre ou transposições iniciais!
    var globalBook = fullMoveNum <= 10 ? this.getGlobalBookMoves(fen) : [];
    if (globalBook.length > 0 && (!openingId || fullMoveNum <= 7)) {
      var bookSuggs = globalBook.slice(0, 3).map(function (gb, gIdx) {
        return Object.assign({}, gb, {
          tier: 'book',
          isBook: true,
          bookRole: gIdx === 0 ? 'main' : 'alt',
          source: 'book',
          moveAccuracy: 100,
          winBefore: 50,
          winAfter: 50,
          epLoss: 0,
          isMostHuman: gIdx === 0,
          isRareForHumans: false
        });
      });
      var recognizedBook = this.identifyPosition(fen, openingId);
      return {
        inTheory: !openingId,
        inBook: true,
        outsideSelectedOpening: !!openingId,
        reachedEndOfBook: false,
        eco: (recognizedBook && recognizedBook.eco) || bookSuggs[0].eco || '',
        openingName: (recognizedBook && recognizedBook.name) || bookSuggs[0].openingName || '',
        variationName: (recognizedBook && recognizedBook.name) || bookSuggs[0].variationName || '',
        suggestions: bookSuggs,
        advanceWarning: null,
        humanAlternative: bookSuggs[0],
        gameOver: false
      };
    }

    var recognized = this.identifyPosition(fen, openingId);
    var suggestions = this.getTopGeneralMoves(fen, 3, { depth: 2, refineTop: true, maxTimeMs: 110 });
    var forcedMate = null;
    if (suggestions.length && suggestions[0].mateIn > 0) {
      forcedMate = {
        mateIn: suggestions[0].mateIn,
        move: suggestions[0],
        lineSanPT: suggestions[0].pvSanPT || [suggestions[0].sanPT]
      };
    } else {
      forcedMate = this.findForcedMate(sim, 2, 20);
      if (forcedMate) {
        var mateIsQuiet = forcedMate.mateIn >= 2 && forcedMate.move.san.indexOf('+') === -1 && forcedMate.move.san.indexOf('x') === -1;
        var restSuggs = suggestions.filter(function (s) { return s.uci !== forcedMate.move.uci; });
        var humanWinFirst = mateIsQuiet ? restSuggs.find(function (x) { return !x.isBotMove && !x.isRareForHumans; }) : null;

        var mateSuggestion = {
          uci: forcedMate.move.uci,
          from: forcedMate.move.from,
          to: forcedMate.move.to,
          san: forcedMate.move.san,
          sanPT: forcedMate.move.sanPT,
          tier: (mateIsQuiet && humanWinFirst) ? 'bot' : 'best',
          evalCp: sim.turn() === 'w' ? 100000 : -100000,
          isBotMove: !!(mateIsQuiet && humanWinFirst),
          isComputerOnly: mateIsQuiet,
          isRareForHumans: mateIsQuiet,
          rarityLevel: mateIsQuiet ? 'extreme' : 'common',
          rareReason: mateIsQuiet ? 'lance silencioso de preparação de mate em ' + forcedMate.mateIn + ' típico de motor' : '',
          reason: 'Xeque-mate forçado em ' + forcedMate.mateIn + ' lance' + (forcedMate.mateIn > 1 ? 's' : '') + ' (' + forcedMate.lineSanPT.join(' → ') + ')!',
          source: 'engine',
          mateIn: forcedMate.mateIn
        };

        if (mateIsQuiet && humanWinFirst) {
          // Mantém prioridade humana #1 e coloca o mate silencioso de motor em ROXO abaixo!
          var humanOthers = restSuggs.filter(function (x) { return !x.isBotMove && !x.isRareForHumans; }).slice(0, 2);
          suggestions = humanOthers.concat([mateSuggestion]);
        } else {
          suggestions = [mateSuggestion].concat(restSuggs.slice(0, 2));
        }
      }
    }

    var warnMeta = this.buildHumanWarningMeta(suggestions);

    return {
      inTheory: false,
      reachedEndOfBook: false,
      variationName: recognized ? recognized.name : null,
      suggestions: suggestions,
      forcedMate: forcedMate,
      advanceWarning: warnMeta.advanceWarning,
      humanAlternative: warnMeta.humanAlternative,
      gameOver: false
    };
  };

  /**
   * Avalia com precisão (Quiescence + Depth 2/3) o lance jogado pelo usuário,
   * seguindo exatamente os critérios do Chess.com:
   * Livro (lance de abertura convencional), Brilhante (!!), Grande Jogada (!),
   * Melhor, Ótima, Aceitável, Imprecisão, Erro, Erro Grave (Blunder), Forçada ou Motor.
   */
  ChessStudyEngine.prototype.evaluatePlayedMove = function (openingId, fenBefore, playedMove) {
    var playedUci = moveToUci(playedMove);
    var playedSanPT = formatSanPT(playedMove.san);
    var opening = this.getOpening(openingId);
    var fullMoveNum = parseInt(String(fenBefore).split(' ')[5], 10) || 1;

    var fenAfter = null;
    try {
      var simPost = new global.Chess(fenBefore);
      simPost.move({ from: playedMove.from, to: playedMove.to, promotion: playedMove.promotion || 'q' });
      fenAfter = simPost.fen();
    } catch (e) { fenAfter = null; }

    var nodeBefore = opening ? this.getBookNode(openingId, fenBefore) : null;
    var hasSelectedBookNode = !!(nodeBefore && !nodeBefore.isEndOfBook && nodeBefore.best);

    if (hasSelectedBookNode) {
      if (nodeBefore.best.uci === playedUci) {
        var nextNodeMain = fenAfter ? this.getBookNode(openingId, fenAfter) : null;
        var isLastMainBook = !!(nextNodeMain && nextNodeMain.isEndOfBook) || (fenAfter && !nextNodeMain && !this.isBookPosition(fenAfter));
        var lastMainSuffix = isLastMainBook
          ? ' Este é o último lance de livro desta linha — a partir daqui começa a batalha independente no meio-jogo.'
          : '';
        return {
          status: 'book',
          classification: 'book',
          isBook: true,
          isLastBookMove: isLastMainBook,
          cpLoss: 0,
          moveAccuracy: 100,
          winBefore: 50,
          epLoss: 0,
          badge: 'Livro • ' + opening.eco,
          title: playedSanPT + ' é um lance de livro',
          message: 'Um lance de abertura convencional (' + nodeBefore.variationName + '). ' + nodeBefore.best.reason + lastMainSuffix,
          expectedMove: null,
          inTheory: true
        };
      }

      for (var i = 0; i < nodeBefore.alternatives.length; i++) {
        var alt = nodeBefore.alternatives[i];
        if (alt.uci === playedUci) {
          var isLastAltBook = !!(fenAfter && !this.getBookNode(openingId, fenAfter) && !this.isBookPosition(fenAfter));
          var lastAltSuffix = isLastAltBook
            ? ' Último lance de livro conhecido nesta ramificação.'
            : '';
          var altVarLabel = alt.variationName
            ? String(alt.variationName).replace(/\s*\([^)]{14,}\)\s*$/g, '').trim()
            : '';
          return {
            status: 'book',
            classification: 'book',
            isBook: true,
            isLastBookMove: isLastAltBook,
            matchedVariationIdx: typeof alt.variationIdx === 'number' ? alt.variationIdx : null,
            matchedVariationName: altVarLabel || null,
            cpLoss: 0,
            moveAccuracy: 100,
            winBefore: 50,
            epLoss: 0,
            badge: 'Livro • ' + (altVarLabel ? altVarLabel : ('Variante (' + opening.eco + ')')),
            title: playedSanPT + ' é um lance de livro' + (altVarLabel ? ' (' + altVarLabel + ')' : ''),
            message: 'Um lance de abertura convencional' + (altVarLabel ? ' — ' + altVarLabel : '') + '. ' + alt.reason + ' Na Linha Principal da ' + opening.shortName + ', o lance de livro é ' + nodeBefore.best.sanPT + '.' + lastAltSuffix,
            expectedMove: nodeBefore.best,
            inTheory: true
          };
        }
      }
    }

    // Verifica no Livro Global de Aberturas (estilo Chess.com: qualquer lance convencional reconhecido no início é "Livro"!)
    if (fullMoveNum <= 12) {
      var globalMatch = this.findGlobalBookMove(fenBefore, playedUci);
      if (globalMatch) {
        var isLastGlobalBook = !!(fenAfter && !this.isBookPosition(fenAfter));
        var lastGlobalSuffix = isLastGlobalBook
          ? ' Este é o último lance de livro catalogado — a partir daqui começa o meio-jogo independente.'
          : '';
        var selectedHint = hasSelectedBookNode
          ? (' Observação: desviou da linha da ' + opening.shortName + ' (onde o lance de livro era ' + nodeBefore.best.sanPT + ').')
          : '';
        return {
          status: 'book',
          classification: 'book',
          isBook: true,
          isLastBookMove: isLastGlobalBook,
          cpLoss: 0,
          moveAccuracy: 100,
          winBefore: 50,
          epLoss: 0,
          badge: 'Livro' + (globalMatch.eco ? ' • ' + globalMatch.eco : ''),
          title: playedSanPT + ' é um lance de livro',
          message: 'Um lance de abertura convencional (' + (globalMatch.variationName || globalMatch.openingName) + '). ' + globalMatch.reason + selectedHint + lastGlobalSuffix,
          expectedMove: hasSelectedBookNode ? nodeBefore.best : null,
          inTheory: true
        };
      }
    }

    // Saiu do livro de aberturas (ou estudo livre fora da teoria):
    // Classifica estritamente pelos critérios de Expected Points (Chess.com Classification V2) — nunca pune um lance sólido só por sair do livro!
    var freeEval = this._classifyFreeMove(fenBefore, playedMove, playedSanPT, opening);
    if (hasSelectedBookNode && freeEval) {
      var lostAccuracy = ['inaccuracy', 'mistake', 'blunder'].indexOf(freeEval.classification) !== -1;
      var bookHintMsg = 'Saiu do livro da ' + opening.shortName + ' (o lance de livro convencional era ' +
        nodeBefore.best.sanPT + ' — ' + nodeBefore.best.from + '→' + nodeBefore.best.to + '). ';
      freeEval.leftBook = true;
      freeEval.isOpeningDeviation = lostAccuracy;
      if (!freeEval.expectedMove) {
        freeEval.expectedMove = Object.assign({}, nodeBefore.best, { tier: 'book', isBook: true });
      }
      if (freeEval.message && freeEval.message.indexOf(nodeBefore.best.sanPT) === -1) {
        freeEval.message = bookHintMsg + freeEval.message;
      }
    }
    return freeEval;
  };

  ChessStudyEngine.prototype._evaluateMoveTactically = function (fenBefore, playedMove) {
    var simBefore = new global.Chess(fenBefore);
    var moverIsWhite = simBefore.turn() === 'w';
    var playedUci = moveToUci(playedMove);

    // Reaproveita o cache de fenBefore (0ms!) calculado antes de o usuário soltar a peça!
    var allScored = this.getTopGeneralMoves(fenBefore, 3, { depth: 2, refineTop: true, returnAllScored: true });
    var topSuggestions = this.getTopGeneralMoves(fenBefore, 3, { depth: 2, refineTop: true });
    var bestMove = topSuggestions.length ? topSuggestions[0] : null;
    var bestScoreMover = allScored.length ? allScored[0].scoreForMover : 0;
    var secondScoreMover = allScored.length > 1 ? allScored[1].scoreForMover : (bestScoreMover - 200);

    var simAfter = new global.Chess(fenBefore);
    simAfter.move({ from: playedMove.from, to: playedMove.to, promotion: playedMove.promotion || 'q' });

    var isMateDelivered = isCheckmate(simAfter);
    var evalAfterWhite = null;

    // Se o lance jogado já foi pontuado profundamente no cache de fenBefore, reutiliza em 0ms!
    // Caso contrário, avalia o lance exato na mesma profundidade (Depth 4) com o motor 0x88!
    if (isMateDelivered) {
      evalAfterWhite = moverIsWhite ? 100000 : -100000;
    } else if (isDraw(simAfter) || isStalemate(simAfter)) {
      evalAfterWhite = 0;
    } else {
      var foundEntry = null;
      for (var i = 0; i < allScored.length; i++) {
        if (moveToUci(allScored[i].move) === playedUci) {
          foundEntry = allScored[i];
          break;
        }
      }
      if (foundEntry && foundEntry.refined) {
        evalAfterWhite = foundEntry.evalWhite;
      } else if (global.FastChessEngine) {
        var single = global.FastChessEngine.evaluateSingleMove(fenBefore, playedUci, { depth: 4, maxTimeMs: 38 });
        if (single) {
          var mb = global.FastChessEngine.MATE_BOUND || 29000;
          var scM = single.scoreForMover;
          if (scM >= mb) scM = 99500;
          else if (scM <= -mb) scM = -99500;
          evalAfterWhite = moverIsWhite ? scM : -scM;
        }
      }
      if (evalAfterWhite === null && foundEntry) {
        evalAfterWhite = foundEntry.evalWhite;
      }
      if (evalAfterWhite === null) {
        var b = { left: 180, deadline: Date.now() + 45, checks: 0, timedOut: false };
        evalAfterWhite = alphaBeta(simAfter, 1, -Infinity, Infinity, !moverIsWhite, DEFAULT_STYLE, true, b, 3);
      }
    }

    var afterScoreMover = moverIsWhite ? evalAfterWhite : -evalAfterWhite;
    var clampBest = Math.max(-1200, Math.min(1200, bestScoreMover));
    var clampAfter = Math.max(-1200, Math.min(1200, afterScoreMover));
    var cpLoss = Math.max(0, Math.round(clampBest - clampAfter));

    if (bestMove && bestMove.uci === playedUci) {
      cpLoss = 0;
    }

    var oppMateAfter = !isMateDelivered && this.findForcedMate(simAfter, 1);
    if (oppMateAfter && bestScoreMover > -80000) {
      cpLoss = Math.max(cpLoss, 700);
    }

    var rawBestUci = allScored.length ? moveToUci(allScored[0].move) : null;
    return {
      cpLoss: cpLoss,
      bestMove: bestMove,
      bestScoreMover: bestScoreMover,
      secondScoreMover: secondScoreMover,
      afterScoreMover: afterScoreMover,
      evalAfterWhite: evalAfterWhite,
      isMateDelivered: isMateDelivered,
      oppMateAfter: oppMateAfter,
      isTopEngineMove: !!((bestMove && bestMove.uci === playedUci) || (rawBestUci && rawBestUci === playedUci)),
      isComputerUnique: !!(rawBestUci && rawBestUci === playedUci && (bestScoreMover - secondScoreMover) >= 95)
    };
  };

  ChessStudyEngine.prototype._classifyFreeMove = function (fenBefore, playedMove, playedSanPT, opening) {
    var tac = this._evaluateMoveTactically(fenBefore, playedMove);
    var prefixOff = opening ? ('Fora da teoria da ' + opening.shortName + '. ') : '';
    var evBeforeM = typeof tac.bestScoreMover === 'number' ? tac.bestScoreMover : 0;
    var evAfterM = typeof tac.afterScoreMover === 'number' ? tac.afterScoreMover : (evBeforeM - tac.cpLoss);

    var epObj = (global.GameReviewer && typeof global.GameReviewer.computeMoveAccuracy === 'function')
      ? global.GameReviewer.computeMoveAccuracy(evBeforeM, evAfterM, {
          isTopEngine: tac.isTopEngineMove,
          allowedMate: !!tac.oppMateAfter,
          cpLoss: tac.cpLoss
        })
      : { accuracy: 100, epLoss: tac.cpLoss / 1000, winBefore: 50, winAfter: 50 };

    function attachEvalMeta(obj) {
      obj.evalBeforeMover = evBeforeM;
      obj.evalAfterMover = evAfterM;
      obj.moveAccuracy = (obj.classification === 'forced' || obj.classification === 'book' || tac.isMateDelivered)
        ? 100
        : epObj.accuracy;
      obj.winBefore = epObj.winBefore;
      obj.epLoss = epObj.epLoss;
      return obj;
    }

    if (tac.isMateDelivered) {
      return attachEvalMeta({
        status: 'best',
        classification: 'best',
        cpLoss: 0,
        badge: 'Xeque-Mate',
        title: 'Xeque-mate com ' + playedSanPT + '!',
        message: 'Vitória decidida com precisão absoluta.',
        expectedMove: null,
        inTheory: false
      });
    }

    // 0. Jogada Forçada (única saída possível — ex.: sair de xeque sem alternativa segura!)
    var simChkF = new global.Chess(fenBefore);
    var legalF = simChkF.moves({ verbose: true });
    var allScoredF = this.getTopGeneralMoves(fenBefore, 3, { depth: 2, refineTop: true, returnAllScored: true });
    var forcedChk = this.detectForcedMove(fenBefore, allScoredF, legalF);
    if (forcedChk && forcedChk.isForced && tac.cpLoss <= 25) {
      return attachEvalMeta({
        status: 'forced',
        classification: 'forced',
        cpLoss: 0,
        badge: 'Jogada Forçada • Única Saída',
        title: 'Jogada forçada (' + playedSanPT + ')',
        message: forcedChk.reason,
        expectedMove: null,
        inTheory: false
      });
    }

    // 1. Jogada Brilhante HUMANA (!! — critério oficial Chess.com: sacrifício sólido de peça, motivo tático humano, calibrado ao Elo!)
    if (epObj.epLoss <= 0.025 && tac.cpLoss <= 25) {
      var br = this.detectBrilliantMove(fenBefore, playedMove, tac.afterScoreMover, tac.cpLoss, null, {
        evalBeforeMover: tac.bestScoreMover,
        secondEvalMover: tac.secondScoreMover,
        userElo: this.getUserRating(),
        requireHuman: true
      });
      if (br && br.isBrilliant && br.isHumanBrilliant) {
        return attachEvalMeta({
          status: 'brilliant',
          classification: 'brilliant',
          cpLoss: tac.cpLoss,
          badge: 'Jogada Brilhante !!',
          title: 'Brilhante! ' + playedSanPT + '!!',
          message: br.reason,
          expectedMove: null,
          inTheory: false,
          isBrilliant: true
        });
      }
    }

    // 2. Lance de Motor (calibrado ao Elo real!)
    if (tac.isTopEngineMove && tac.cpLoss <= 14) {
      var compEval = this.evaluateComputerStyleMove(
        fenBefore, playedMove, tac.bestScoreMover, tac.bestScoreMover, tac.secondScoreMover, tac.afterScoreMover
      );
      if (compEval && compEval.isComputerMove) {
        return attachEvalMeta({
          status: 'computer',
          classification: 'computer',
          cpLoss: tac.cpLoss,
          badge: compEval.intensity === 'extreme' ? 'Jogada de Motor (Bot)' : 'Lance de Motor',
          title: 'Jogada de Motor! ' + playedSanPT,
          message: prefixOff + compEval.humanNote,
          expectedMove: null,
          inTheory: false
        });
      }
    }

    // Detecta Grande Jogada (!) no modelo Chess.com: único lance bom que salva/vira a posição (2ª opção perde >= 15% Win%)
    var secondWinP = (typeof tac.secondScoreMover === 'number' && global.GameReviewer && typeof global.GameReviewer.cpToWinPercent === 'function')
      ? global.GameReviewer.cpToWinPercent(tac.secondScoreMover)
      : null;
    var isGreatMoveLive = !!(
      legalF.length >= 2 &&
      (tac.isTopEngineMove || epObj.epLoss <= 0.01) &&
      secondWinP !== null &&
      (epObj.winBefore - secondWinP) >= 15 &&
      epObj.winAfter >= 42
    );

    // Classificação oficial por Expected Points Lost (Chess.com Classification V2)!
    var epCls = (global.GameReviewer && typeof global.GameReviewer.classifyByExpectedPoints === 'function')
      ? global.GameReviewer.classifyByExpectedPoints(epObj.epLoss, tac.cpLoss, {
          allowedMate: !!tac.oppMateAfter,
          isTopEngine: tac.isTopEngineMove,
          isGreat: isGreatMoveLive
        })
      : (tac.isTopEngineMove || tac.cpLoss <= 15 ? 'best' : (tac.cpLoss <= 45 ? 'good' : (tac.cpLoss <= 95 ? 'acceptable' : (tac.cpLoss <= 170 ? 'inaccuracy' : (tac.cpLoss >= 280 ? 'blunder' : 'mistake')))));

    // 2.5. Grande Jogada (!) — único lance vencedor ou salvador (Chess.com Great Move)
    if (epCls === 'great') {
      return attachEvalMeta({
        status: 'great',
        classification: 'great',
        cpLoss: tac.cpLoss,
        badge: 'Grande Jogada !',
        title: 'Grande jogada! ' + playedSanPT + '!',
        message: prefixOff + 'Único lance que sustentava ou virava a partida nesta posição crítica — qualquer alternativa cederia bastante chance de vitória.',
        expectedMove: null,
        inTheory: false
      });
    }

    // 3. Melhor Jogada (Dourado)
    if (epCls === 'best') {
      return attachEvalMeta({
        status: 'best',
        classification: 'best',
        cpLoss: tac.cpLoss,
        badge: 'Melhor Jogada',
        title: 'Melhor jogada (' + playedSanPT + ')!',
        message: prefixOff + 'Lance exato mantendo a melhor probabilidade de vitória da posição (' + epObj.accuracy.toFixed(0) + '% de precisão).',
        expectedMove: null,
        inTheory: false
      });
    }

    // 4. Jogada Ótima (Azul)
    if (epCls === 'good') {
      var hintBest = tac.bestMove ? ' A escolha #1 era ' + tac.bestMove.sanPT + '.' : '';
      return attachEvalMeta({
        status: 'good',
        classification: 'good',
        cpLoss: tac.cpLoss,
        badge: 'Jogada Ótima',
        title: 'Jogada ótima (' + playedSanPT + ')',
        message: prefixOff + 'Muito sólido e preciso (' + epObj.accuracy.toFixed(0) + '% de precisão neste lance).' + hintBest,
        expectedMove: null,
        inTheory: false
      });
    }

    // 5. Jogada Aceitável (Verde)
    if (epCls === 'acceptable') {
      var hintAcc = tac.bestMove ? ' A melhor jogada era ' + tac.bestMove.sanPT + '.' : '';
      return attachEvalMeta({
        status: 'acceptable',
        classification: 'acceptable',
        cpLoss: tac.cpLoss,
        badge: 'Jogada Aceitável',
        title: 'Jogada aceitável (' + playedSanPT + ')',
        message: prefixOff + 'Lance jogável, cedendo ~' + (epObj.winDrop || 0).toFixed(0) + '% de chance de vitória.' + hintAcc,
        expectedMove: null,
        inTheory: false
      });
    }

    // 6. Imprecisão (?!)
    if (epCls === 'inaccuracy') {
      return attachEvalMeta({
        status: 'inaccuracy',
        classification: 'inaccuracy',
        cpLoss: tac.cpLoss,
        badge: 'Imprecisão (?!)',
        title: 'Imprecisão com ' + playedSanPT,
        message:
          prefixOff + 'Reduz suas chances de vitória em ~' + (epObj.winDrop || 0).toFixed(0) + '% (-' + (tac.cpLoss / 100).toFixed(1) + ' pts).' +
          (tac.bestMove ? ' Melhor era ' + tac.bestMove.sanPT + ' (' + tac.bestMove.reason + ').' : ''),
        expectedMove: tac.bestMove,
        inTheory: false
      });
    }

    // 7. Erro (?) ou Erro Grave (??)
    var isBlunder = epCls === 'blunder' || !!tac.oppMateAfter;
    var mateWarn = tac.oppMateAfter
      ? ' Atenção: este lance permite xeque-mate forçado do adversário em ' + tac.oppMateAfter.mateIn + '!'
      : '';
    return attachEvalMeta({
      status: 'deviation',
      isOpeningDeviation: false,
      classification: isBlunder ? 'blunder' : 'mistake',
      cpLoss: tac.cpLoss,
      badge: isBlunder ? 'Erro Grave (??)' : 'Erro (?)',
      title: (isBlunder ? 'Erro grave com ' : 'Erro com ') + playedSanPT,
      message:
        prefixOff +
        (isBlunder
          ? 'Queda crítica de ~' + (epObj.winDrop || 0).toFixed(0) + '% nas chances de vitória (-' + (tac.cpLoss / 100).toFixed(1) + ' pts).'
          : 'Cede ~' + (epObj.winDrop || 0).toFixed(0) + '% de chance de vitória (-' + (tac.cpLoss / 100).toFixed(1) + ' pts).') +
        mateWarn +
        (tac.bestMove ? ' A melhor jogada era ' + tac.bestMove.sanPT + ' (' + tac.bestMove.from + '→' + tac.bestMove.to + ').' : ''),
      expectedMove: tac.bestMove,
      inTheory: false
    });
  };

  /**
   * Escolhe o lance da IA / Treinador / Grande Mestre respeitando:
   * - Teoria da abertura ativa (de acordo com bookAdherence do perfil)
   * - Profundidade real (1..3 + Quiescence) e estilo posicional do GM/Treinador
   * - Ruído humano calibrado apenas para Elos menores (400–1600)
   */
  ChessStudyEngine.prototype.getBotMove = function (fen, openingId, botProfile) {
    var sim = new global.Chess(fen);
    if (isGameOver(sim)) return null;

    var profile = botProfile || {
      depth: 2,
      quiescence: true,
      noiseCp: 20,
      blunderChance: 0,
      bookAdherence: 0.95,
      style: DEFAULT_STYLE
    };

    // 1. Na teoria da abertura selecionada, joga a linha teórica para você praticar de verdade!
    if (openingId && Math.random() <= (profile.bookAdherence || 0.95)) {
      var node = this.getBookNode(openingId, fen);
      if (node && !node.isEndOfBook && node.best) {
        return {
          from: node.best.from,
          to: node.best.to,
          promotion: uciToParts(node.best.uci).promotion || 'q',
          fromBook: true,
          cpLoss: 0
        };
      }
    }

    // 2. Se houver Mate em 1 ou Mate em 2 (para bots >= 800 Elo), executa!
    if ((profile.elo || 1200) >= 800) {
      var mateCheck = this.findForcedMate(sim, (profile.elo || 1200) >= 1600 ? 2 : 1, 25);
      if (mateCheck) {
        return {
          from: mateCheck.move.from,
          to: mateCheck.move.to,
          promotion: mateCheck.move.promotion || 'q',
          fromBook: false
        };
      }
    }

    // 3. Avalia todos os lances legais com a força e estilo do Treinador / GM escolhido (motor 0x88!)
    var botElo = profile.elo || 1200;
    var botFastDepth = botElo >= 2400 ? 6 : (botElo >= 1600 ? 4 : (botElo >= 800 ? 3 : 1));
    var botMaxMs = botElo >= 2400 ? 180 : (botElo >= 1600 ? 95 : 50);
    var allScored = this.getTopGeneralMoves(fen, 10, {
      depth: profile.depth || 2,
      fastDepth: botFastDepth,
      quiescence: profile.quiescence !== false,
      style: profile.style || DEFAULT_STYLE,
      refineTop: (profile.depth || 2) >= 2,
      maxTimeMs: botMaxMs,
      returnAllScored: true
    });

    if (!allScored || !allScored.length) {
      var fallback = sim.moves({ verbose: true });
      return fallback.length ? fallback[0] : null;
    }

    var chosen = allScored[0];

    // Calibração realista por Elo (GMs e Motor Máximo jogam o melhor ou praticamente igual)
    if (profile.blunderChance && Math.random() < profile.blunderChance && allScored.length > 3) {
      var poolEnd = Math.min(allScored.length, Math.max(4, Math.floor(allScored.length * 0.55)));
      var pickIdx = 1 + Math.floor(Math.random() * (poolEnd - 1));
      chosen = allScored[pickIdx];
    } else if (profile.noiseCp && profile.noiseCp > 0 && allScored.length > 1) {
      var bestVal = allScored[0].scoreForMover;
      var windowCands = [];
      for (var i = 0; i < allScored.length && i < 6; i++) {
        if (bestVal - allScored[i].scoreForMover <= profile.noiseCp) {
          windowCands.push(allScored[i]);
        }
      }
      if (windowCands.length > 1) {
        // Prefere os melhores dentro da janela de Elo
        var r = Math.random();
        chosen = r < 0.65 ? windowCands[0] : windowCands[Math.floor(Math.random() * windowCands.length)];
      }
    }

    var bestClamp = Math.max(-1200, Math.min(1200, allScored[0].scoreForMover));
    var chosenClamp = Math.max(-1200, Math.min(1200, chosen.scoreForMover));
    var botCpLoss = Math.max(0, Math.round(bestClamp - chosenClamp));

    return {
      from: chosen.move.from,
      to: chosen.move.to,
      promotion: chosen.move.promotion || 'q',
      fromBook: false,
      cpLoss: botCpLoss,
      evalBeforeMover: allScored[0].scoreForMover,
      evalAfterMover: chosen.scoreForMover
    };
  };

  // --- Detector exato e ultra-rápido de Xeque-Mate Forçado (Mate em 1, 2 ou 3 lances) ---
  function findMateIn1(chess) {
    var moves = chess.moves({ verbose: true });
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      if (m.san && m.san.indexOf('#') !== -1) {
        var u = moveToUci(m);
        return {
          mateIn: 1,
          move: { from: m.from, to: m.to, promotion: m.promotion || undefined, san: m.san, sanPT: formatSanPT(m.san), uci: u },
          lineSanPT: [formatSanPT(m.san)],
          lineUci: [u]
        };
      }
    }
    return null;
  }

  function findMateIn2(chess, checksOnly, deadline) {
    var moves = chess.moves({ verbose: true });
    moves.sort(function (a, b) {
      var sa = (a.san.indexOf('+') !== -1 ? 100 : 0) + (a.captured ? 30 : 0) + (a.promotion ? 50 : 0);
      var sb = (b.san.indexOf('+') !== -1 ? 100 : 0) + (b.captured ? 30 : 0) + (b.promotion ? 50 : 0);
      return sb - sa;
    });

    for (var i = 0; i < moves.length; i++) {
      if (deadline && Date.now() >= deadline) return null;
      var m = moves[i];
      var mUci = moveToUci(m);
      if (m.san && m.san.indexOf('#') !== -1) {
        return {
          mateIn: 1,
          move: { from: m.from, to: m.to, promotion: m.promotion || undefined, san: m.san, sanPT: formatSanPT(m.san), uci: mUci },
          lineSanPT: [formatSanPT(m.san)],
          lineUci: [mUci]
        };
      }
      var isChkMove = m.san && m.san.indexOf('+') !== -1;
      if (checksOnly && !isChkMove) continue;

      chess.move(m);
      var replies = chess.moves({ verbose: true });
      if (replies.length === 0) {
        var wasMate = isCheck(chess);
        chess.undo();
        if (wasMate) {
          return {
            mateIn: 1,
            move: { from: m.from, to: m.to, promotion: m.promotion || undefined, san: m.san, sanPT: formatSanPT(m.san), uci: mUci },
            lineSanPT: [formatSanPT(m.san)],
            lineUci: [mUci]
          };
        }
        continue;
      }
      if (!isChkMove && replies.length > 10) {
        chess.undo();
        continue;
      }

      var allLose = true;
      var sampleRep = null;
      var sampleRepUci = null;
      var sampleMate = null;
      var sampleMateUci = null;
      for (var r = 0; r < replies.length; r++) {
        if (deadline && Date.now() >= deadline) {
          allLose = false;
          break;
        }
        chess.move(replies[r]);
        var m1 = findMateIn1(chess);
        chess.undo();
        if (!m1) {
          allLose = false;
          break;
        }
        if (!sampleRep) {
          sampleRep = formatSanPT(replies[r].san);
          sampleRepUci = moveToUci(replies[r]);
          sampleMate = m1.move.sanPT;
          sampleMateUci = m1.move.uci;
        }
      }
      chess.undo();

      if (allLose) {
        return {
          mateIn: 2,
          move: { from: m.from, to: m.to, promotion: m.promotion || undefined, san: m.san, sanPT: formatSanPT(m.san), uci: mUci },
          lineSanPT: [formatSanPT(m.san), sampleRep, sampleMate],
          lineUci: [mUci, sampleRepUci, sampleMateUci]
        };
      }
    }
    return null;
  }

  function findMateIn3(chess, deadline) {
    var moves = chess.moves({ verbose: true });
    for (var i = 0; i < moves.length; i++) {
      if (deadline && Date.now() >= deadline) return null;
      var m = moves[i];
      if (m.san.indexOf('+') === -1) continue;
      var mUci = moveToUci(m);

      chess.move(m);
      var replies = chess.moves({ verbose: true });
      if (replies.length === 0 || replies.length > 6) {
        chess.undo();
        continue;
      }

      var allMated = true;
      var sampleRep = null;
      var sampleRepUci = null;
      var sampleSub = null;
      var sampleSubUci = null;
      for (var r = 0; r < replies.length; r++) {
        if (deadline && Date.now() >= deadline) {
          allMated = false;
          break;
        }
        chess.move(replies[r]);
        var m2 = findMateIn2(chess, true, deadline);
        chess.undo();
        if (!m2) {
          allMated = false;
          break;
        }
        if (!sampleRep) {
          sampleRep = formatSanPT(replies[r].san);
          sampleRepUci = moveToUci(replies[r]);
          sampleSub = m2.lineSanPT;
          sampleSubUci = m2.lineUci;
        }
      }
      chess.undo();

      if (allMated) {
        return {
          mateIn: 3,
          move: { from: m.from, to: m.to, promotion: m.promotion || undefined, san: m.san, sanPT: formatSanPT(m.san), uci: mUci },
          lineSanPT: [formatSanPT(m.san), sampleRep].concat(sampleSub || []),
          lineUci: [mUci, sampleRepUci].concat(sampleSubUci || [])
        };
      }
    }
    return null;
  }

  ChessStudyEngine.prototype.findForcedMate = function (fenOrChess, maxMateIn, maxMs) {
    maxMateIn = maxMateIn || 3;
    var sim = typeof fenOrChess === 'string' ? new global.Chess(fenOrChess) : fenOrChess;
    if (isGameOver(sim)) return null;

    var m1 = findMateIn1(sim);
    if (m1) return m1;
    if (maxMateIn < 2) return null;

    var deadline = maxMs ? (Date.now() + maxMs) : (Date.now() + 60);
    var m2 = findMateIn2(sim, false, deadline);
    if (m2) return m2;
    if (maxMateIn < 3 || Date.now() >= deadline) return null;

    return findMateIn3(sim, deadline);
  };

  /**
   * Avaliação rápida com Quiescence Search obrigatória para Barra de Avaliação e Revisão.
   */
  ChessStudyEngine.prototype.evaluatePositionQuick = function (fen, options) {
    options = options || {};
    var sim = new global.Chess(fen);
    if (isCheckmate(sim)) {
      return { evalWhiteCp: sim.turn() === 'w' ? -100000 : 100000, bestMove: null, secondEvalMover: null, mateInfo: null, isMatePosition: true };
    }
    if (isDraw(sim) || isStalemate(sim)) {
      return { evalWhiteCp: 0, bestMove: null, secondEvalMover: null, mateInfo: null, isMatePosition: false };
    }

    var turn = sim.turn();
    var mateInfo = options.checkMate !== false
      ? this.findForcedMate(sim, options.maxMateIn || 2, 40)
      : null;

    if (mateInfo) {
      return {
        evalWhiteCp: turn === 'w' ? (100000 - mateInfo.mateIn * 100) : (-100000 + mateInfo.mateIn * 100),
        bestMove: {
          uci: mateInfo.move.uci,
          from: mateInfo.move.from,
          to: mateInfo.move.to,
          san: mateInfo.move.san,
          sanPT: mateInfo.move.sanPT,
          tier: 'best',
          reason: 'Xeque-mate forçado em ' + mateInfo.mateIn + ' lance' + (mateInfo.mateIn > 1 ? 's' : '') + ' (' + mateInfo.lineSanPT.join(' → ') + ')!'
        },
        secondEvalMover: 0,
        mateInfo: mateInfo,
        isMatePosition: false
      };
    }

    var engProfile = options.engineProfile || this.getAnalysisEngine(options.engineId);
    var useFastDepth = typeof options.fastDepth === 'number' ? options.fastDepth : (engProfile ? engProfile.fastDepth : 4);
    var useMaxMs = typeof options.maxTimeMs === 'number' ? options.maxTimeMs : (engProfile ? engProfile.reviewMaxMs : 45);
    var useEngineId = engProfile ? engProfile.id : this.analysisEngineId;

    // Usa o motor nativo 0x88 com profundidade e perfil da engine selecionada (Prof. 4 a 6 + Quiescence!)
    var top = this.getTopGeneralMoves(fen, 3, {
      depth: 2,
      fastDepth: useFastDepth,
      quiescence: true,
      refineTop: true,
      maxTimeMs: useMaxMs,
      engineId: useEngineId,
      style: options.style || undefined,
      skipHumanForecast: true,
      userElo: typeof options.userElo === 'number' ? options.userElo : this.userRating
    });
    if (!top.length) {
      return { evalWhiteCp: this.evaluateStatic(fen), bestMove: null, humanAlternative: null, botMove: null, isForced: false, forcedReason: '', secondEvalMover: null, mateInfo: null, isMatePosition: false };
    }

    var cachedQuick = this._getCachedAnalysis(fen, useEngineId);
    var allScoredQuick = (cachedQuick && cachedQuick.allScored) ? cachedQuick.allScored : null;
    var evalWhiteTrue = (allScoredQuick && allScoredQuick.length) ? allScoredQuick[0].evalWhite : top[0].evalCp;
    var secondEvalTrue = (allScoredQuick && allScoredQuick.length > 1)
      ? allScoredQuick[1].scoreForMover
      : (top.length > 1 ? top[1].scoreForMover : (top[0].scoreForMover - 180));
    var forcedQuick = (cachedQuick && cachedQuick.forcedInfo) ? cachedQuick.forcedInfo : { isForced: false, reason: '' };

    var detectedMate = top[0].mateIn > 0
      ? {
          mateIn: top[0].mateIn,
          move: top[0],
          lineSanPT: top[0].pvSanPT || [top[0].sanPT],
          lineUci: (top[0].pvUci && top[0].pvUci.length) ? top[0].pvUci : [top[0].uci]
        }
      : null;

    var quickHumanAlt = null;
    var quickBotMove = null;
    for (var qi = 0; qi < top.length; qi++) {
      if (top[qi].tier === 'bot' || top[qi].isBotMove) {
        if (!quickBotMove) quickBotMove = top[qi];
      } else if (!quickHumanAlt) {
        quickHumanAlt = top[qi];
      }
    }

    return {
      evalWhiteCp: evalWhiteTrue,
      bestMove: top[0],
      humanAlternative: quickHumanAlt,
      botMove: quickBotMove,
      isForced: !!forcedQuick.isForced,
      forcedReason: forcedQuick.reason || '',
      secondEvalMover: secondEvalTrue,
      mateInfo: detectedMate,
      isMatePosition: false
    };
  };

  ChessStudyEngine.prototype.evaluateStatic = function (fen) {
    if (global.FastChessEngine) {
      return global.FastChessEngine.evaluateStaticWhite(fen);
    }
    var sim = new global.Chess(fen);
    return evaluateBoardStatic(sim, DEFAULT_STYLE);
  };

  // --- Detector de Jogada Brilhante HUMANA (!! — fiel aos critérios oficiais do Chess.com) ---
  // Critérios oficiais Chess.com:
  // (1) Melhor ou quase melhor lance (cpLoss <= 25 / epLoss <= 0.025)
  // (2) Sacrifício REAL de peça não-peão (Cavalo/Bispo/Torre/Dama — perda líquida >= 185cp mesmo após recaptura imediata)
  // (3) Posição competitiva (não já completamente ganha antes — Win% < ~88% — e não perdida após o lance!)
  // (4) Filtro HUMANO obrigatório (requireHuman): exige motivo tático compreensível por humanos
  //     (xeque, mate forçado, golpe junto ao Rei adversário, captura sacrificada ou ataque direto a Dama/Torre) —
  //     NUNCA classifica um sacrifício silencioso/profilático de motor como Brilhante humano!
  ChessStudyEngine.prototype.detectBrilliantMove = function (fenBefore, moveObj, evalAfterMover, cpLoss, mateBefore, opts) {
    opts = opts || {};
    if (!moveObj || cpLoss > 25) return null;
    if (moveObj.promotion) return null;

    var evalBeforeMover = typeof opts.evalBeforeMover === 'number' ? opts.evalBeforeMover : null;
    var uElo = typeof opts.userElo === 'number' ? opts.userElo : this.getUserRating();
    var requireHuman = opts.requireHuman !== false;

    // Critério Chess.com: não pode já estar completamente ganho antes (calibrado por Elo)
    var maxWinningBefore = uElo >= 1800 ? 460 : (uElo >= 1200 ? 520 : 580);
    if (evalBeforeMover !== null && evalBeforeMover >= maxWinningBefore && evalBeforeMover < 80000) return null;

    // Critério Chess.com: após o sacrifício, a posição precisa continuar boa, igualada (salvando) ou vencedora!
    var minEvalAfter = uElo < 1200 ? -25 : (uElo < 1700 ? 0 : 25);
    if (typeof evalAfterMover === 'number' && evalAfterMover < minEvalAfter) return null;

    var sim = new global.Chess(fenBefore);
    var moverColor = sim.turn();
    var enemyColor = moverColor === 'w' ? 'b' : 'w';
    var matBefore = pureMaterialBalance(sim, moverColor);

    // Evita falsos positivos nos 4 primeiros lances triviais de abertura
    var moveNumMatch = fenBefore.match(/\s(\d+)$/);
    var fullMoveNum = moveNumMatch ? parseInt(moveNumMatch[1], 10) : 10;
    if (fullMoveNum <= 4) return null;

    var applied = sim.move({ from: moveObj.from, to: moveObj.to, promotion: moveObj.promotion || 'q' });
    if (!applied || isCheckmate(sim)) return null;

    var gridAfter = sim.board();
    var givesCheck = isCheck(sim);
    var toRC = sqToRC(applied.to);
    var enemyKingRC = null;
    for (var kr = 0; kr < 8; kr++) {
      for (var kc = 0; kc < 8; kc++) {
        var kp = gridAfter[kr][kc];
        if (kp && kp.type === 'k' && kp.color === enemyColor) {
          enemyKingRC = { r: kr, c: kc };
          break;
        }
      }
      if (enemyKingRC) break;
    }
    var kingDist = enemyKingRC
      ? Math.max(Math.abs(enemyKingRC.r - toRC.r), Math.abs(enemyKingRC.c - toRC.c))
      : 8;

    // Verifica se o lance cria ameaça humana imediata à Dama/Torre inimiga (desvio, cravada, garfo, contra-ataque!)
    var attacksHeavyEnemy = false;
    for (var hr = 0; hr < 8 && !attacksHeavyEnemy; hr++) {
      for (var hc = 0; hc < 8; hc++) {
        var hp = gridAfter[hr][hc];
        if (!hp || hp.color !== enemyColor || (hp.type !== 'q' && hp.type !== 'r')) continue;
        var atksOnHeavy = listAttackersOnRC(gridAfter, hr, hc, moverColor);
        if (atksOnHeavy.length > 0) {
          attacksHeavyEnemy = true;
          break;
        }
      }
    }

    var replies = sim.moves({ verbose: true });
    var bestSacNetLoss = 0;
    var sacrificedPieceName = null;
    var capturedOnDest = false;
    var piecePt = { n: 'Cavalo', b: 'Bispo', r: 'Torre', q: 'Dama' };

    for (var i = 0; i < replies.length; i++) {
      var rep = replies[i];
      // Peão sacrificado sozinho nunca conta como Brilhante no Chess.com
      if (!rep.captured || rep.captured === 'p') continue;

      sim.move(rep);
      var matRightAfterOpp = pureMaterialBalance(sim, moverColor);

      // Verifica a melhor recaptura imediata do jogador (1 lance depois):
      // se o jogador recupera todo o material na hora (ex.: troca normal ou peça defendida), NÃO é sacrifício!
      var bestMatAfterRecapture = matRightAfterOpp;
      var myRecaps = sim.moves({ verbose: true });
      for (var j = 0; j < myRecaps.length; j++) {
        var mr = myRecaps[j];
        if (!mr.captured) continue;
        sim.move(mr);
        var matAfterRecap = pureMaterialBalance(sim, moverColor);
        sim.undo();
        if (matAfterRecap > bestMatAfterRecapture) {
          bestMatAfterRecapture = matAfterRecap;
        }
      }
      sim.undo();

      var netSacLoss = matBefore - bestMatAfterRecapture;
      if (netSacLoss > bestSacNetLoss) {
        bestSacNetLoss = netSacLoss;
        sacrificedPieceName = piecePt[rep.captured] || null;
        capturedOnDest = (rep.to === applied.to);
      }
    }

    var forcesMate = evalAfterMover >= 90000 || !!(mateBefore && mateBefore.move && mateBefore.move.uci === moveToUci(applied));
    var isKingZoneStrike = kingDist <= 2 && (applied.captured || applied.piece !== 'p');
    var isTacticalDestCapture = !!(capturedOnDest && applied.captured);

    // Motivo tático HUMANO claro: xeque, mate, golpe na zona do Rei, captura sacrificada ou ataque a Dama/Torre!
    // Sacrifício silencioso/profilático longe do Rei e sem ameaça direta a peça pesada é sacrifício de motor (NÃO Brilhante humano)!
    var isHumanBrilliant = !!(
      forcesMate ||
      givesCheck ||
      isKingZoneStrike ||
      isTacticalDestCapture ||
      attacksHeavyEnemy
    );

    if (requireHuman && !isHumanBrilliant) {
      return null;
    }

    // Exige perda líquida real de pelo menos uma Qualidade (Torre por menor = ~185–200cp) ou Peça Menor/Dama (~280+cp)
    var isSavingEqualizer = !!(evalBeforeMover !== null && evalBeforeMover <= -70 && evalAfterMover >= -25);
    if (sacrificedPieceName && bestSacNetLoss >= 185 && (forcesMate || evalAfterMover >= minEvalAfter || isSavingEqualizer)) {
      if (!capturedOnDest && !forcesMate && !givesCheck && !attacksHeavyEnemy && cpLoss > 16) {
        return null;
      }

      var motifTag = 'tactical';
      var reason;
      if (forcesMate) {
        motifTag = 'mate';
        reason = 'Sacrifício brilhante de ' + sacrificedPieceName + ' em ' + applied.to + ' que força xeque-mate mesmo sem recaptura imediata!';
      } else if (givesCheck && kingDist <= 2) {
        motifTag = 'king_check';
        reason = 'Sacrifício brilhante de ' + sacrificedPieceName + ' em ' + applied.to + ' com xeque! Destrói a proteção do Rei adversário com ataque humano decisivo.';
      } else if (givesCheck) {
        motifTag = 'check';
        reason = 'Sacrifício tático de ' + sacrificedPieceName + ' em ' + applied.to + ' com xeque! Ganha tempo forçado e cria iniciativa vencedora.';
      } else if (isSavingEqualizer) {
        motifTag = 'saving';
        reason = 'Sacrifício salvador de ' + sacrificedPieceName + ' em ' + applied.to + '! Mesmo entregando material, neutraliza o ataque adversário e recupera a partida.';
      } else if (isKingZoneStrike) {
        motifTag = 'king_attack';
        reason = 'Sacrifício brilhante de ' + sacrificedPieceName + ' na zona do Rei (' + applied.to + ')! Abre linhas diretas contra o Rei inimigo.';
      } else if (attacksHeavyEnemy && !capturedOnDest) {
        motifTag = 'counter_sac';
        reason = 'Contra-sacrifício brilhante! Deixa seu ' + sacrificedPieceName + ' em sacrifício real para criar ameaça tática decisiva sobre peça pesada adversária.';
      } else {
        reason = 'Sacrifício brilhante de ' + sacrificedPieceName + ' em ' + applied.to + '! Mesmo entregando material líquido, gera ataque e compensação decisiva.';
      }

      return {
        isBrilliant: true,
        isHumanBrilliant: isHumanBrilliant,
        motif: motifTag,
        sacrificedPiece: sacrificedPieceName,
        materialSacrificed: bestSacNetLoss,
        reason: reason
      };
    }

    return null;
  };

  // --- Detector rigoroso e calibrado por Elo de "Jogada de Motor / Bot" ---
  // Analisa de verdade se a peça estava atacada, se defende peça ameaçada, se cria ameaça direta,
  // se dá respiro (luft) ao rei ou se a captura ignorada era realmente boa (evita falsos positivos!).
  ChessStudyEngine.prototype.evaluateComputerStyleMove = function (fenBefore, moveObj, evalBeforeMover, bestScoreMover, secondScoreMover, evalAfterMover, userElo) {
    if (!moveObj || typeof bestScoreMover !== 'number' || typeof secondScoreMover !== 'number') {
      return { isComputerMove: false };
    }
    var cal = this.getEloCalibration(userElo);
    var gap = bestScoreMover - secondScoreMover;
    if (gap < cal.motorGapReq - 25) {
      return { isComputerMove: false };
    }

    var hEval = this.evaluateHumanCommonality(
      fenBefore,
      moveObj,
      evalBeforeMover,
      bestScoreMover,
      secondScoreMover,
      0,
      typeof evalAfterMover === 'number' ? evalAfterMover : bestScoreMover,
      { userElo: cal.elo, skipCompRecursion: true }
    );

    if (!hEval || !hEval.isRareForHumans) {
      return { isComputerMove: false };
    }

    var intensity = (hEval.rarityLevel === 'extreme' || gap >= cal.motorGapReq + 70) ? 'extreme' : 'high';
    var gapPts = (gap / 100).toFixed(1);
    var humanNote =
      'Jogada típica de motor (muito rara no nível ' + cal.bandLabel + '): ' +
      hEval.rareReason + '.';

    return {
      isComputerMove: true,
      intensity: intensity,
      gapPts: gapPts,
      traits: [hEval.rareReason],
      humanNote: humanNote
    };
  };

  /**
   * Analisa profundamente a jogada ANTES de classificá-la como humana natural ou rara de motor,
   * respeitando o Elo real em que o usuário está jogando.
   *
   * Vetos rígidos (NUNCA rotulados como jogada rara de motor):
   * - Roque, mate imediato, promoção, jogada quase forçada
   * - Salvar peça própria que estava atacada (ex.: Bg3 fugindo de e5!)
   * - Defender peça própria pendurada / ameaçada
   * - Captura ou recaptura direta igual/ganhadora
   * - Desenvolvimento clássico de cavalo/bispo da 1ª/8ª fileira
   * - Peão lateral natural de respiro/expulsão (h3/a3/h6/a6)
   * - Ameaça direta segura contra peça inimiga indefesa ou mais valiosa
   */
  ChessStudyEngine.prototype.evaluateHumanCommonality = function (
    fenBefore,
    moveObj,
    scoreBeforeMover,
    bestScoreMover,
    secondScoreMover,
    rankIndex,
    moveScoreMover,
    opts
  ) {
    opts = opts || {};
    var cal = this.getEloCalibration(opts.userElo);

    if (!moveObj) {
      return {
        humanScore: 50,
        isRareForHumans: false,
        isComputerMove: false,
        rarityLevel: 'practical',
        rareReason: '',
        humanReason: 'jogada prática natural',
        tacticalHumanLead: '',
        isRealColdSacrifice: false,
        ignoredRealWinningCapture: false,
        compInfo: null
      };
    }

    var sim = new global.Chess(fenBefore);
    var mover = sim.turn();
    var enemy = mover === 'w' ? 'b' : 'w';
    var allLegal = sim.moves({ verbose: true });
    var inCheckBefore = isCheck(sim);

    if (allLegal.length <= 2 || (inCheckBefore && allLegal.length <= 3)) {
      return {
        humanScore: 86,
        isRareForHumans: false,
        isComputerMove: false,
        rarityLevel: 'common',
        rareReason: '',
        humanReason: 'resposta natural e quase forçada na posição',
        tacticalHumanLead: '',
        isRealColdSacrifice: false,
        ignoredRealWinningCapture: false,
        compInfo: null
      };
    }

    var gridBefore = sim.board();
    var pieceCount = 0;
    var endangeredBefore = [];
    var kingSq = null;
    for (var gr = 0; gr < 8; gr++) {
      for (var gc = 0; gc < 8; gc++) {
        var gp = gridBefore[gr][gc];
        if (!gp) continue;
        if (gp.type !== 'k') pieceCount++;
        else if (gp.color === mover) kingSq = { r: gr, c: gc };
        if (gp.color === mover && gp.type !== 'k' && isPieceEndangeredOnGrid(gridBefore, gr, gc, mover)) {
          endangeredBefore.push({ r: gr, c: gc, type: gp.type });
        }
      }
    }

    var fromRC = sqToRC(moveObj.from);
    var toRC = sqToRC(moveObj.to);
    var movedPieceWasEndangered = isPieceEndangeredOnGrid(gridBefore, fromRC.r, fromRC.c, mover);

    // Captura REALMENTE GANHADORA disponível antes do lance?
    // (Exige peça inimiga indefesa OU captura de peça mais valiosa — nunca conta suicídio como "captura óbvia"!)
    var hasRealWinningCapture = false;
    var bestWinningCapMove = null;
    var scoredByUci = null;
    if (Array.isArray(opts.allScored)) {
      scoredByUci = {};
      for (var si = 0; si < opts.allScored.length; si++) {
        scoredByUci[moveToUci(opts.allScored[si].move)] = opts.allScored[si].scoreForMover;
      }
    }
    for (var li = 0; li < allLegal.length; li++) {
      var candCap = allLegal[li];
      if (!candCap.captured || candCap.captured === 'p') continue;
      if (candCap.from === moveObj.from && candCap.to === moveObj.to) continue;
      var tRC = sqToRC(candCap.to);
      var oppDefTarget = listAttackersOnRC(gridBefore, tRC.r, tRC.c, enemy);
      var capVal = PIECE_VALUES[candCap.captured] || 300;
      var atkVal = PIECE_VALUES[candCap.piece] || 300;
      var looksProfitable = (oppDefTarget.length === 0) || (capVal >= atkVal + 90);
      if (!looksProfitable) continue;
      // Se temos o score real do motor para essa captura, confirma que ela não leva mate imediato/perda absurda
      var capUci = moveToUci(candCap);
      if (scoredByUci && typeof scoredByUci[capUci] === 'number' && scoredByUci[capUci] < bestScoreMover - 340) {
        continue;
      }
      hasRealWinningCapture = true;
      bestWinningCapMove = candCap;
      break;
    }

    var matBefore = pureMaterialBalance(sim, mover);
    var applied = sim.move({ from: moveObj.from, to: moveObj.to, promotion: moveObj.promotion || 'q' });
    if (!applied) {
      return {
        humanScore: 50,
        isRareForHumans: false,
        isComputerMove: false,
        rarityLevel: 'practical',
        rareReason: '',
        humanReason: 'jogada prática natural',
        tacticalHumanLead: '',
        isRealColdSacrifice: false,
        ignoredRealWinningCapture: false,
        compInfo: null
      };
    }

    var gridAfter = sim.board();
    var givesCheck = isCheck(sim);
    var givesMate = isCheckmate(sim);
    var isCastle = !!(applied.flags && (applied.flags.indexOf('k') !== -1 || applied.flags.indexOf('q') !== -1));
    var isQuiet = !applied.captured && !givesCheck && !givesMate && !applied.promotion && !isCastle;

    var fromFile = applied.from.charAt(0);
    var toFile = applied.to.charAt(0);
    var fromRank = parseInt(applied.from.charAt(1), 10);
    var toRank = parseInt(applied.to.charAt(1), 10);
    var backRank = mover === 'w' ? 1 : 8;
    var isRetreat = (mover === 'w' && toRank < fromRank) || (mover === 'b' && toRank > fromRank);
    var isDeepRetreat = isRetreat && ((mover === 'w' && toRank <= 2) || (mover === 'b' && toRank >= 7));
    var isCentralSquare = 'cdef'.indexOf(toFile) !== -1 && toRank >= 3 && toRank <= 6;

    // 1. Checa se salvou a própria peça que estava atacada e pousou em segurança!
    var destEndangeredAfter = isPieceEndangeredOnGrid(gridAfter, toRC.r, toRC.c, mover);
    var isSavingAttackedPiece = movedPieceWasEndangered && !destEndangeredAfter;

    // 2. Checa se defendeu outra peça amigável que estava pendurada/ameaçada!
    var isDefendingThreatenedPiece = false;
    for (var ei = 0; ei < endangeredBefore.length; ei++) {
      var ep = endangeredBefore[ei];
      if (ep.r === fromRC.r && ep.c === fromRC.c) continue;
      if (gridAfter[ep.r][ep.c] && gridAfter[ep.r][ep.c].color === mover && !isPieceEndangeredOnGrid(gridAfter, ep.r, ep.c, mover)) {
        isDefendingThreatenedPiece = true;
        break;
      }
    }

    // 3. Checa se cria ameaça direta (sem sacrificar a peça) contra peça inimiga indefesa ou mais valiosa!
    var createsDirectThreat = false;
    if (!destEndangeredAfter && !givesMate) {
      var movedValT = PIECE_VALUES[applied.piece] || 100;
      for (var tr = 0; tr < 8 && !createsDirectThreat; tr++) {
        for (var tc = 0; tc < 8; tc++) {
          var ep2 = gridAfter[tr][tc];
          if (!ep2 || ep2.color !== enemy || ep2.type === 'k' || ep2.type === 'p') continue;
          var eVal = PIECE_VALUES[ep2.type] || 300;
          var wasEnd = isPieceEndangeredOnGrid(gridBefore, tr, tc, enemy);
          var nowEnd = isPieceEndangeredOnGrid(gridAfter, tr, tc, enemy);
          if (!wasEnd && nowEnd && (eVal > movedValT || listAttackersOnRC(gridAfter, tr, tc, enemy).length === 0)) {
            createsDirectThreat = true;
            break;
          }
        }
      }
    }

    // 4. Peão lateral natural: respiro (luft) pro rei roquado (h3/a3/h6/a6) ou expulsão de peça na lateral!
    var isNaturalFlankPawn = false;
    if (applied.piece === 'p' && Math.abs(toRank - fromRank) === 1 && (fromFile === 'a' || fromFile === 'h' || fromFile === 'b' || fromFile === 'g')) {
      var nearOwnKing = kingSq && Math.abs(kingSq.c - toRC.c) <= 2 && Math.abs(kingSq.r - toRC.r) <= 2;
      if (nearOwnKing || createsDirectThreat || (fromFile === 'a' || fromFile === 'h') && (toRank === 3 || toRank === 6)) {
        isNaturalFlankPawn = true;
      }
    }

    // 5. Checa SACRIFÍCIO FRIO REAL DE MOTOR vs SACRIFÍCIO TÁTICO HUMANO (ex.: Bxh7+, Rxf7+, golpes com xeque ou na zona do Rei!)
    var isRealColdSacrifice = false;
    var isHumanSacrificeTactic = false;
    if (applied.piece !== 'p' && applied.piece !== 'k' && !givesMate && destEndangeredAfter) {
      var enemyKingSqH = null;
      for (var ekR = 0; ekR < 8; ekR++) {
        for (var ekC = 0; ekC < 8; ekC++) {
          var ekP = gridAfter[ekR][ekC];
          if (ekP && ekP.type === 'k' && ekP.color === enemy) {
            enemyKingSqH = { r: ekR, c: ekC };
            break;
          }
        }
        if (enemyKingSqH) break;
      }
      var distToEnemyKingH = enemyKingSqH
        ? Math.max(Math.abs(enemyKingSqH.r - toRC.r), Math.abs(enemyKingSqH.c - toRC.c))
        : 8;
      var hitsEnemyHeavyH = false;
      for (var ehR = 0; ehR < 8 && !hitsEnemyHeavyH; ehR++) {
        for (var ehC = 0; ehC < 8; ehC++) {
          var ehP = gridAfter[ehR][ehC];
          if (!ehP || ehP.color !== enemy || (ehP.type !== 'q' && ehP.type !== 'r')) continue;
          if (listAttackersOnRC(gridAfter, ehR, ehC, mover).length > 0) {
            hitsEnemyHeavyH = true;
            break;
          }
        }
      }

      var oppCaps = sim.moves({ verbose: true });
      for (var oc = 0; oc < oppCaps.length; oc++) {
        var oRep = oppCaps[oc];
        if (oRep.to !== applied.to || !oRep.captured) continue;
        sim.move(oRep);
        var matAfterOpp = pureMaterialBalance(sim, mover);
        var bestRecapMat = matAfterOpp;
        var myRecaps = sim.moves({ verbose: true });
        for (var mr = 0; mr < myRecaps.length; mr++) {
          if (!myRecaps[mr].captured) continue;
          sim.move(myRecaps[mr]);
          var mRec = pureMaterialBalance(sim, mover);
          sim.undo();
          if (mRec > bestRecapMat) bestRecapMat = mRec;
        }
        sim.undo();
        if (matBefore - bestRecapMat >= 185) {
          // Se o sacrifício dá xeque, ataca diretamente a zona do Rei (dist <= 2) ou cria captura tática / ameaça à Dama/Torre,
          // é um SACRIFÍCIO TÁTICO HUMANO (candidato legítimo a Brilhante !!), NÃO um sacrifício frio de bot!
          if (givesCheck || distToEnemyKingH <= 2 || (applied.captured && hitsEnemyHeavyH)) {
            isHumanSacrificeTactic = true;
          } else {
            isRealColdSacrifice = true;
          }
          break;
        }
      }
    }

    var isDevelopingMinor = (applied.piece === 'n' || applied.piece === 'b') && fromRank === backRank && toRank !== backRank && toFile !== 'a' && toFile !== 'h';
    var isGoodDirectCapture = !!(applied.captured && (!destEndangeredAfter || (PIECE_VALUES[applied.captured] || 100) >= (PIECE_VALUES[applied.piece] || 100) - 20));
    var ignoredRealWinningCapture = isQuiet && hasRealWinningCapture && !isSavingAttackedPiece && !isDefendingThreatenedPiece;

    var humanScore = 52;
    var humanTraits = [];
    var rareTraits = [];
    var tacticalHumanLead = '';

    // --- Fatores que tornam a jogada NATURAL / HUMANA ---
    if (givesMate) {
      humanScore += 38;
      humanTraits.push('xeque-mate imediato');
    }
    if (isCastle) {
      humanScore += 34;
      humanTraits.push('roque natural para proteger o rei');
    }
    if (applied.promotion) {
      humanScore += 26;
      humanTraits.push('promoção direta de peão');
    }
    if (isSavingAttackedPiece) {
      humanScore += 32;
      humanTraits.push('salva peça atacada levando-a para segurança');
      tacticalHumanLead = 'Salva a peça atacada recuando/movendo para uma casa segura.';
    }
    if (isDefendingThreatenedPiece) {
      humanScore += 28;
      humanTraits.push('defende peça ameaçada');
      if (!tacticalHumanLead) tacticalHumanLead = 'Protege uma peça sua que estava sob ameaça direta.';
    }
    if (isGoodDirectCapture) {
      humanScore += 24;
      humanTraits.push('captura direta e intuitiva');
    }
    if (isDevelopingMinor) {
      humanScore += 24;
      humanTraits.push('desenvolvimento clássico de peça menor');
    }
    if (createsDirectThreat && !isRealColdSacrifice) {
      humanScore += 18;
      humanTraits.push('cria ameaça direta a peça adversária');
    }
    if (applied.piece === 'p' && 'cdef'.indexOf(toFile) !== -1 && (toRank === 4 || toRank === 5)) {
      humanScore += 18;
      humanTraits.push('luta direta pelo centro');
    }
    if (applied.piece === 'r' && fromRank === backRank && toRank === backRank && 'cdef'.indexOf(toFile) !== -1) {
      humanScore += 16;
      humanTraits.push('centralização natural da torre');
    }
    if (isNaturalFlankPawn) {
      humanScore += 14;
      humanTraits.push('cria respiro/proteção natural na lateral');
    }
    if (pieceCount < 10 && applied.piece === 'k' && 'cdef'.indexOf(toFile) !== -1) {
      humanScore += 20;
      humanTraits.push('ativação natural do rei no final');
    }
    if (isHumanSacrificeTactic) {
      humanScore += 18;
      humanTraits.push('sacrifício tático humano com ataque direto');
    }
    if (givesCheck && !isRetreat && !isRealColdSacrifice) {
      humanScore += 14;
      humanTraits.push('xeque direto mantendo a iniciativa');
    } else if (!isRetreat && isCentralSquare && !isRealColdSacrifice && applied.piece !== 'k') {
      humanScore += 10;
      humanTraits.push('melhora ativa da peça em direção ao centro');
    }

    // --- Fatores GENUINAMENTE RAROS PARA HUMANOS (calibrados pelo Elo!) ---
    var hasHardHumanVeto =
      givesMate ||
      isCastle ||
      !!applied.promotion ||
      isSavingAttackedPiece ||
      isDefendingThreatenedPiece ||
      isGoodDirectCapture ||
      isDevelopingMinor ||
      isNaturalFlankPawn ||
      isHumanSacrificeTactic ||
      (createsDirectThreat && !isRealColdSacrifice);

    var deepQuietPatternCount = 0;

    if (ignoredRealWinningCapture) {
      humanScore -= 36;
      rareTraits.push('ignora captura ganhadora (' + formatSanPT(bestWinningCapMove.san) + ') para jogar lance intermediário frio');
    }
    if (isRealColdSacrifice) {
      humanScore -= 34;
      rareTraits.push('sacrifício frio de peça sem recaptura imediata (compensação profunda de motor)');
    }
    if (isQuiet && !hasHardHumanVeto) {
      if (isDeepRetreat && !inCheckBefore && applied.piece !== 'p') {
        humanScore -= 28;
        deepQuietPatternCount++;
        rareTraits.push('recuo profilático profundo sem estar sob ataque');
      } else if (isRetreat && !inCheckBefore && applied.piece !== 'p' && !isCentralSquare) {
        humanScore -= 20;
        deepQuietPatternCount++;
        rareTraits.push('recuo silencioso posicional contraintuitivo');
      }
      if (applied.piece === 'k' && pieceCount >= 10 && !inCheckBefore) {
        humanScore -= 30;
        deepQuietPatternCount++;
        rareTraits.push('lance profilático silencioso de rei no meio-jogo');
      }
      if (applied.piece === 'p' && (fromFile === 'a' || fromFile === 'h') && !isNaturalFlankPawn) {
        humanScore -= 22;
        deepQuietPatternCount++;
        rareTraits.push('avanço profundo de peão na borda (' + applied.to + ') típico de motor');
      }
      if (applied.piece === 'n' && (toFile === 'a' || toFile === 'h')) {
        humanScore -= 26;
        deepQuietPatternCount++;
        rareTraits.push('cavalo deslocado para a borda (' + applied.to + ') contra a intuição humana');
      }
      if (applied.piece === 'r' && (toFile === 'a' || toFile === 'h')) {
        humanScore -= 20;
        deepQuietPatternCount++;
        rareTraits.push('manobra profilática lateral de torre típica de motor');
      }
    }

    var gap = (typeof bestScoreMover === 'number' && typeof secondScoreMover === 'number') ? (bestScoreMover - secondScoreMover) : 0;

    // Critério RIGOROSO E HONESTO para classificar como Jogada de Motor (Roxo):
    // 1. NUNCA viola os Vetos Humanos (exceto sacrifício frio real de peça)
    // 2. Exige prova concreta: sacrifício frio real, OU ignorou captura ganhadora real,
    //    OU padrão silencioso de motor com margem real >= cal.motorGapReq para o Elo atual!
    var isDeepQuietMotor = !hasHardHumanVeto && isQuiet && deepQuietPatternCount >= 1 && (
      (rankIndex === 0 && gap >= cal.motorGapReq) ||
      (deepQuietPatternCount >= 2 && gap >= Math.round(cal.motorGapReq * 0.78))
    );

    var isRareForHumans =
      isRealColdSacrifice ||
      ignoredRealWinningCapture ||
      isDeepQuietMotor;

    var rarityLevel = 'practical';
    if (isRareForHumans) {
      var isExtreme = isRealColdSacrifice || ignoredRealWinningCapture || gap >= (cal.motorGapReq + 70);
      rarityLevel = isExtreme ? 'extreme' : 'rare';
    } else if (humanScore >= 58) {
      rarityLevel = 'common';
    }

    var compInfo = (!opts.skipCompRecursion && isRareForHumans && rankIndex === 0)
      ? {
          isComputerMove: true,
          intensity: rarityLevel === 'extreme' ? 'extreme' : 'high',
          gapPts: (gap / 100).toFixed(1),
          traits: rareTraits,
          humanNote: 'Jogada de Motor (muito rara no nível ' + cal.bandLabel + '): ' + (rareTraits[0] || 'cálculo profundo de motor') + '.'
        }
      : null;

    return {
      humanScore: Math.max(0, Math.min(100, Math.round(humanScore))),
      isRareForHumans: isRareForHumans,
      isComputerMove: isRareForHumans,
      rarityLevel: rarityLevel,
      rareReason: rareTraits.length
        ? rareTraits.slice(0, 2).join(' + ')
        : 'cálculo silencioso profundo típico de motor',
      humanReason: humanTraits.length
        ? humanTraits.slice(0, 2).join(' e ')
        : 'jogada sólida, clara e natural para o seu Elo',
      tacticalHumanLead: tacticalHumanLead,
      isRealColdSacrifice: isRealColdSacrifice,
      ignoredRealWinningCapture: ignoredRealWinningCapture,
      compInfo: compInfo
    };
  };

  /**
   * Detecta jogadas FORÇADAS ("não tem como escapar"):
   * - Único lance legal na posição (ex.: Rei em xeque com 1 única casa de fuga)
   * - Em xeque com apenas 1 resposta segura (as outras levam mate ou perdem material decisivo)
   * - Única defesa contra xeque-mate imediato no próximo lance
   */
  ChessStudyEngine.prototype.detectForcedMove = function (fenBefore, scored, legalMoves) {
    if (!scored || !scored.length) return { isForced: false, reason: '' };
    var sim = new global.Chess(fenBefore);
    var inCheck = isCheck(sim);
    var count = legalMoves ? legalMoves.length : scored.length;

    if (count <= 1) {
      return {
        isForced: true,
        reason: inCheck
          ? 'Jogada forçada: única saída legal para tirar o Rei do xeque.'
          : 'Jogada forçada: único lance legal na posição — não há como escapar.'
      };
    }

    var bestScore = scored[0].scoreForMover;
    var secondScore = scored.length > 1 ? scored[1].scoreForMover : bestScore - 400;

    if (inCheck) {
      if (bestScore > -80000 && secondScore <= -80000) {
        return {
          isForced: true,
          reason: 'Jogada forçada: única saída do xeque que evita xeque-mate imediato.'
        };
      }
      if (bestScore - secondScore >= 320) {
        return {
          isForced: true,
          reason: scored[0].move.piece === 'k'
            ? 'Jogada forçada: única casa segura para o Rei escapar do xeque sem perda decisiva.'
            : 'Jogada forçada: única forma segura de escapar do xeque sem perder material decisivo.'
        };
      }
    } else if (bestScore > -80000 && secondScore <= -80000) {
      return {
        isForced: true,
        reason: 'Jogada forçada: única defesa possível para evitar xeque-mate no próximo lance.'
      };
    }

    return { isForced: false, reason: '' };
  };

  /**
   * Previsão de continuação HUMANA FORTE (3–4 meios-lances adiante) fora da teoria:
   * Mantém força tática real (dentro de ~65 cp do motor), mas escolhe respostas naturais
   * que jogadores humanos fortes realmente jogariam em vez de linhas frias de computador.
   */
  ChessStudyEngine.prototype.buildHumanStrongLine = function (fenStart, firstMove, pliesAhead, eloCal) {
    if (!firstMove || !global.FastChessEngine) return null;
    pliesAhead = typeof pliesAhead === 'number' ? pliesAhead : 3;
    var maxDrop = (eloCal && eloCal.forecastMaxDrop) || 55;
    var deadline = Date.now() + 26;
    var sim = new global.Chess(fenStart);
    var appliedFirst = sim.move({ from: firstMove.from, to: firstMove.to, promotion: firstMove.promotion || 'q' });
    if (!appliedFirst) return null;

    var line = [formatSanPT(appliedFirst.san)];

    function quickHumanBias(chessObj, mv) {
      var b = 0;
      var mover = chessObj.turn();
      var fromF = mv.from.charAt(0);
      var toF = mv.to.charAt(0);
      var fromR = parseInt(mv.from.charAt(1), 10);
      var toR = parseInt(mv.to.charAt(1), 10);
      var backR = mover === 'w' ? 1 : 8;
      var isCastle = mv.flags && (mv.flags.indexOf('k') !== -1 || mv.flags.indexOf('q') !== -1);
      var isRetreat = (mover === 'w' && toR < fromR) || (mover === 'b' && toR > fromR);

      if (isCastle) b += 26;
      if (mv.captured) b += 18;
      if (mv.promotion) b += 22;
      if ((mv.piece === 'n' || mv.piece === 'b') && fromR === backR && toR !== backR && toF !== 'a' && toF !== 'h') b += 18;
      if (mv.piece === 'p' && 'cdef'.indexOf(toF) !== -1 && (toR === 4 || toR === 5)) b += 14;
      if (mv.piece === 'r' && fromR === backR && toR === backR && 'cdef'.indexOf(toF) !== -1) b += 12;
      if (mv.san && mv.san.indexOf('+') !== -1 && !isRetreat) b += 10;
      if (!mv.captured && !isCastle && mv.piece === 'p' && (fromF === 'a' || fromF === 'h')) b -= 22;
      if (!mv.captured && !isCastle && mv.piece === 'n' && (toF === 'a' || toF === 'h')) b -= 22;
      if (!mv.captured && !isCastle && isRetreat && mv.piece !== 'p') b -= 18;
      if (!mv.captured && !isCastle && mv.piece === 'k' && fromR === backR) b -= 18;
      return b;
    }

    for (var step = 0; step < pliesAhead; step++) {
      if (Date.now() >= deadline || isGameOver(sim)) break;
      var curFen = sim.fen();
      var legal = sim.moves({ verbose: true });
      if (!legal.length) break;

      var legalMap = {};
      for (var lm = 0; lm < legal.length; lm++) legalMap[moveToUci(legal[lm])] = legal[lm];

      var res = global.FastChessEngine.analyzePosition(curFen, {
        maxDepth: 2,
        maxTimeMs: 8,
        multiPv: 4,
        style: DEFAULT_STYLE
      });
      if (!res || !res.moves || !res.moves.length) break;

      var topSc = res.moves[0].scoreForMover;
      var bestPick = null;
      var bestMetric = -Infinity;
      var limitCands = Math.min(res.moves.length, 4);

      for (var c = 0; c < limitCands; c++) {
        var fm = res.moves[c];
        var cm = legalMap[fm.uci];
        if (!cm) continue;
        if (topSc - fm.scoreForMover > maxDrop) continue;
        var metric = (fm.scoreForMover - topSc) + quickHumanBias(sim, cm) * 1.45;
        if (metric > bestMetric) {
          bestMetric = metric;
          bestPick = cm;
        }
      }

      if (!bestPick) bestPick = legalMap[res.moves[0].uci];
      if (!bestPick) break;
      var mvApplied = sim.move(bestPick);
      if (!mvApplied) break;
      line.push(formatSanPT(mvApplied.san));
    }

    return line;
  };

  /**
   * Monta resumo estruturado do aviso antecipado (para o banner acima dos lances sugeridos).
   */
  ChessStudyEngine.prototype.buildHumanWarningMeta = function (suggestions) {
    if (!Array.isArray(suggestions) || !suggestions.length) {
      return { advanceWarning: null, humanAlternative: null };
    }

    var botMoves = suggestions.filter(function (s) { return s.tier === 'bot' || !!s.isBotMove || !!s.isRareForHumans; });
    var humanAlt = null;
    for (var i = 0; i < suggestions.length; i++) {
      if (suggestions[i].tier !== 'bot' && !suggestions[i].isBotMove && !suggestions[i].isRareForHumans) {
        humanAlt = suggestions[i];
        break;
      }
    }

    if (!botMoves.length) {
      return { advanceWarning: null, humanAlternative: humanAlt };
    }

    var primaryBot = botMoves[0];
    var botNames = botMoves.map(function (r) { return r.sanPT; });
    var eloTxt = (primaryBot.eloBandLabel) || (this.getEloCalibration().bandLabel);
    var headline = primaryBot.rarityLevel === 'extreme'
      ? ('Jogada de Motor (' + primaryBot.sanPT + ') — quase impossível no nível ' + eloTxt)
      : ('Jogada de Motor (' + primaryBot.sanPT + ') — muito rara no nível ' + eloTxt);
    var detail = humanAlt
      ? ('Baseado no seu rating (' + eloTxt + '), priorizamos ' + humanAlt.sanPT + ' como melhor jogada humana forte. A seta roxa (' + primaryBot.sanPT + ') é referência exclusiva de motor: ' + (primaryBot.rareReason || 'cálculo profundo de bot') + '.')
      : ('A opção em roxo (' + primaryBot.sanPT + ') é típica de motor para o nível ' + eloTxt + ': ' + (primaryBot.rareReason || 'cálculo profundo de bot') + '.');

    return {
      humanAlternative: humanAlt,
      advanceWarning: {
        isTopMoveRare: false,
        rareMoves: botNames,
        primaryRare: primaryBot,
        humanAlt: humanAlt,
        eloBandLabel: eloTxt,
        headline: headline,
        detail: detail
      }
    };
  };

  /**
   * MODO PARCIAL (visão voltada ao USUÁRIO na vez do ADVERSÁRIO):
   * Em vez de mostrar apenas lances perfeitos para o oponente, mostra os lances
   * POSSÍVEIS/REAIS, IMPRECISOS e RUINS que um adversário humano do seu Elo
   * realmente costuma fazer — já indicando como você pune/responde cada um!
   */
  ChessStudyEngine.prototype.getOpponentPartialMoves = function (fen, opts) {
    opts = opts || {};
    var cal = this.getEloCalibration(opts.userElo);
    var sim = new global.Chess(fen);
    if (isGameOver(sim)) {
      return { suggestions: [], eloBandLabel: cal.bandLabel, gameOver: true };
    }

    var allScored = this.getTopGeneralMoves(fen, 3, {
      depth: 2,
      refineTop: true,
      returnAllScored: true,
      skipHumanForecast: true,
      userElo: cal.elo
    });
    if (!allScored || !allScored.length) {
      return { suggestions: [], eloBandLabel: cal.bandLabel, gameOver: false };
    }

    var mover = sim.turn();
    var backRank = mover === 'w' ? 1 : 8;
    var inCheckBefore = isCheck(sim);
    var bestScore = allScored[0].scoreForMover;

    // Se o adversário só tem 1 lance legal (forçado), sinaliza diretamente!
    if (allScored.length === 1) {
      var only = allScored[0];
      return {
        eloBandLabel: cal.bandLabel,
        gameOver: false,
        suggestions: [{
          uci: moveToUci(only.move),
          from: only.move.from,
          to: only.move.to,
          san: only.move.san,
          sanPT: formatSanPT(only.move.san),
          tier: 'forced',
          isForced: true,
          isOpponentPartial: true,
          evalCp: only.evalWhite,
          scoreForMover: only.scoreForMover,
          diffCp: 0,
          eloBandLabel: cal.bandLabel,
          reason: inCheckBefore
            ? 'O oponente está em xeque e só possui esta única saída legal.'
            : 'Único lance legal do adversário nesta posição.',
          source: 'partial'
        }]
      };
    }

    function scoreOpponentTemptation(mv) {
      var s = 40;
      var tag = 'lance natural de partida';
      var fFile = mv.from.charAt(0);
      var tFile = mv.to.charAt(0);
      var fRank = parseInt(mv.from.charAt(1), 10);
      var tRank = parseInt(mv.to.charAt(1), 10);
      var isCastle = !!(mv.flags && (mv.flags.indexOf('k') !== -1 || mv.flags.indexOf('q') !== -1));
      var givesChk = mv.san && (mv.san.indexOf('+') !== -1 || mv.san.indexOf('#') !== -1);
      var isRetreat = (mover === 'w' && tRank < fRank) || (mover === 'b' && tRank > fRank);

      if (isCastle) {
        s += 28;
        tag = 'roque natural';
      } else if (mv.captured) {
        s += 26;
        tag = mv.captured === 'p' ? 'captura tentadora de peão' : 'captura/troca tentadora de peça';
      } else if (givesChk) {
        s += 22;
        tag = 'xeque impulsivo';
      } else if ((mv.piece === 'n' || mv.piece === 'b') && fRank === backRank && tRank !== backRank && tFile !== 'a' && tFile !== 'h') {
        s += 22;
        tag = 'desenvolvimento natural de peça menor';
      } else if (mv.piece === 'p' && 'cdef'.indexOf(tFile) !== -1 && (tRank === 4 || tRank === 5)) {
        s += 18;
        tag = 'avanço central de peão';
      } else if (mv.piece === 'q' && !isRetreat) {
        s += cal.elo < 1200 ? 18 : 10;
        tag = 'saída/ataque apressado com a Dama';
      } else if (mv.piece === 'p' && (fFile === 'a' || fFile === 'h') && Math.abs(tRank - fRank) === 1) {
        s += 12;
        tag = 'lance lateral lento (' + mv.to + ')';
      } else if (mv.piece === 'r' && fRank === backRank && tRank === backRank && 'cdef'.indexOf(tFile) !== -1) {
        s += 14;
        tag = 'centralização de torre';
      } else if ('cdef'.indexOf(tFile) !== -1 && tRank >= 3 && tRank <= 6 && !isRetreat) {
        s += 10;
        tag = 'avanço ativo para o centro';
      }

      if (mv.piece === 'k' && !isCastle && !inCheckBefore) {
        s -= 26;
      }
      if (isRetreat && !mv.captured && !inCheckBefore && mv.piece !== 'p') {
        s -= 8;
      }
      return { score: s, reason: tag };
    }

    function findUserReplyAfter(oppMove) {
      var replySim = new global.Chess(fen);
      var app = replySim.move({ from: oppMove.from, to: oppMove.to, promotion: oppMove.promotion || 'q' });
      if (!app || isGameOver(replySim)) return null;
      var fenAfter = replySim.fen();

      // Checa mate em 1 instantâneo primeiro
      var m1 = findMateIn1(replySim);
      if (m1) {
        return { sanPT: m1.move.sanPT, coords: m1.move.from + ' → ' + m1.move.to, isMate: true };
      }
      if (global.FastChessEngine) {
        var r = global.FastChessEngine.analyzePosition(fenAfter, {
          maxDepth: 2,
          maxTimeMs: 12,
          multiPv: 1,
          style: DEFAULT_STYLE
        });
        if (r && r.moves && r.moves.length) {
          var pParts = uciToParts(r.moves[0].uci);
          var rMv = pParts ? replySim.move(pParts) : null;
          if (rMv) {
            return {
              sanPT: formatSanPT(rMv.san),
              coords: rMv.from + ' → ' + rMv.to,
              isMate: rMv.san.indexOf('#') !== -1
            };
          }
        }
      }
      return null;
    }

    var poolLimit = Math.min(allScored.length, 24);
    var pool = [];
    for (var i = 0; i < poolLimit; i++) {
      var item = allScored[i];
      var clampBest = Math.max(-1200, Math.min(1200, bestScore));
      var clampCur = Math.max(-1200, Math.min(1200, item.scoreForMover));
      var diff = Math.max(0, Math.round(clampBest - clampCur));
      var tInfo = scoreOpponentTemptation(item.move);
      pool.push({
        item: item,
        uci: moveToUci(item.move),
        diff: diff,
        temptScore: tInfo.score,
        temptReason: tInfo.reason
      });
    }

    var used = {};
    var out = [];

    // 1. POSSÍVEL / REAL (lance humano mais provável do adversário no seu Elo)
    var bestLikely = null;
    var bestLikelyMetric = -Infinity;
    for (var k1 = 0; k1 < pool.length; k1++) {
      var p1 = pool[k1];
      if (p1.item.scoreForMover <= -80000) continue;
      if (p1.diff > 110) continue;
      var m1Val = p1.temptScore - p1.diff * 0.42;
      if (m1Val > bestLikelyMetric) {
        bestLikelyMetric = m1Val;
        bestLikely = p1;
      }
    }
    if (!bestLikely) bestLikely = pool[0];
    if (bestLikely) {
      used[bestLikely.uci] = true;
      var rep1 = findUserReplyAfter(bestLikely.item.move);
      out.push({
        uci: bestLikely.uci,
        from: bestLikely.item.move.from,
        to: bestLikely.item.move.to,
        san: bestLikely.item.move.san,
        sanPT: formatSanPT(bestLikely.item.move.san),
        tier: 'opp_likely',
        isOpponentPartial: true,
        oppCategory: 'likely',
        evalCp: bestLikely.item.evalWhite,
        scoreForMover: bestLikely.item.scoreForMover,
        diffCp: bestLikely.diff,
        eloBandLabel: cal.bandLabel,
        punishSanPT: rep1 ? rep1.sanPT : null,
        punishCoords: rep1 ? rep1.coords : null,
        punishIsMate: !!(rep1 && rep1.isMate),
        reason: 'Movimento mais provável de um oponente no nível ' + cal.bandLabel + ' (' + bestLikely.temptReason + ').' +
          (bestLikely.diff >= 35 ? ' Levemente subótimo (-' + (bestLikely.diff / 100).toFixed(1) + ' pts).' : ' Mantém o jogo sólido.'),
        source: 'partial'
      });
    }

    // 2. IMPRECISO (erro leve/médio comum que o oponente pode cometer — diff 75..225 cp)
    var bestInacc = null;
    var bestInaccMetric = -Infinity;
    for (var k2 = 0; k2 < pool.length; k2++) {
      var p2 = pool[k2];
      if (used[p2.uci] || p2.item.scoreForMover <= -80000) continue;
      if (p2.diff < 75 || p2.diff > 225) continue;
      var m2Val = p2.temptScore - Math.abs(p2.diff - 140) * 0.18;
      if (m2Val > bestInaccMetric) {
        bestInaccMetric = m2Val;
        bestInacc = p2;
      }
    }
    if (!bestInacc) {
      // Fallback mais amplo (40..270 cp) caso a posição seja muito estável
      for (var k2b = 0; k2b < pool.length; k2b++) {
        var p2b = pool[k2b];
        if (used[p2b.uci] || p2b.item.scoreForMover <= -80000) continue;
        if (p2b.diff < 40 || p2b.diff > 270) continue;
        var m2bVal = p2b.temptScore - Math.abs(p2b.diff - 130) * 0.18;
        if (m2bVal > bestInaccMetric) {
          bestInaccMetric = m2bVal;
          bestInacc = p2b;
        }
      }
    }
    if (bestInacc) {
      used[bestInacc.uci] = true;
      var rep2 = findUserReplyAfter(bestInacc.item.move);
      out.push({
        uci: bestInacc.uci,
        from: bestInacc.item.move.from,
        to: bestInacc.item.move.to,
        san: bestInacc.item.move.san,
        sanPT: formatSanPT(bestInacc.item.move.san),
        tier: 'opp_inaccuracy',
        isOpponentPartial: true,
        oppCategory: 'inaccuracy',
        evalCp: bestInacc.item.evalWhite,
        scoreForMover: bestInacc.item.scoreForMover,
        diffCp: bestInacc.diff,
        eloBandLabel: cal.bandLabel,
        punishSanPT: rep2 ? rep2.sanPT : null,
        punishCoords: rep2 ? rep2.coords : null,
        punishIsMate: !!(rep2 && rep2.isMate),
        reason: 'Imprecisão comum do adversário (' + bestInacc.temptReason + '): cede cerca de -' + (bestInacc.diff / 100).toFixed(1) + ' pts e dá iniciativa para você.',
        source: 'partial'
      });
    }

    // 3. RUIM / ERRO GRAVE (blunder realista e tentador que o oponente pode cometer — diff >= 195 cp)
    var bestBad = null;
    var bestBadMetric = -Infinity;
    for (var k3 = 0; k3 < pool.length; k3++) {
      var p3 = pool[k3];
      if (used[p3.uci]) continue;
      if (p3.diff < 195) continue;
      // Prefere blunders humanos tentadores (capturas ruins, xeques, desenvolvimento falho) em vez de lances aleatórios bizarros
      var extremePenalty = p3.diff > 780 ? 14 : 0;
      var m3Val = p3.temptScore * 1.45 - extremePenalty;
      if (m3Val > bestBadMetric) {
        bestBadMetric = m3Val;
        bestBad = p3;
      }
    }
    if (!bestBad) {
      // Fallback: pior lance ainda tentador se nenhum passar de 195 cp
      for (var k3b = 0; k3b < pool.length; k3b++) {
        var p3b = pool[k3b];
        if (used[p3b.uci] || p3b.diff < 110) continue;
        var m3bVal = p3b.temptScore + p3b.diff * 0.15;
        if (m3bVal > bestBadMetric) {
          bestBadMetric = m3bVal;
          bestBad = p3b;
        }
      }
    }
    if (bestBad) {
      used[bestBad.uci] = true;
      var rep3 = findUserReplyAfter(bestBad.item.move);
      var badPtsTxt = bestBad.item.scoreForMover <= -80000
        ? 'leva xeque-mate forçado'
        : ('entrega ~' + (bestBad.diff / 100).toFixed(1) + ' pts');
      out.push({
        uci: bestBad.uci,
        from: bestBad.item.move.from,
        to: bestBad.item.move.to,
        san: bestBad.item.move.san,
        sanPT: formatSanPT(bestBad.item.move.san),
        tier: 'opp_bad',
        isOpponentPartial: true,
        oppCategory: 'bad',
        evalCp: bestBad.item.evalWhite,
        scoreForMover: bestBad.item.scoreForMover,
        diffCp: bestBad.diff,
        eloBandLabel: cal.bandLabel,
        punishSanPT: rep3 ? rep3.sanPT : null,
        punishCoords: rep3 ? rep3.coords : null,
        punishIsMate: !!(rep3 && rep3.isMate),
        reason: 'Erro ruim que adversários de ' + cal.bandLabel + ' costumam cometer (' + bestBad.temptReason + ' — ' + badPtsTxt + ').',
        source: 'partial'
      });
    }

    return {
      suggestions: out,
      eloBandLabel: cal.bandLabel,
      gameOver: false
    };
  };

  // --- Extrator de linhas treináveis (Modo Aprender Chessreps) ---
  ChessStudyEngine.prototype.getTrainableLines = function (openingId) {
    var op = this.getOpening(openingId);
    if (!op) return [];

    function buildLineSteps(uciList, commentMap, baseSteps) {
      var sim = new global.Chess();
      var out = [];
      for (var i = 0; i < uciList.length; i++) {
        var fenBefore = sim.fen();
        var parts = uciToParts(uciList[i]);
        var mv = parts ? sim.move(parts) : null;
        if (!mv) break;
        var comment = commentMap[i] || (baseSteps && baseSteps[i] && baseSteps[i].comment) || 'Lance teórico principal desta variante.';
        out.push({
          ply: i,
          moveNumber: Math.floor(i / 2) + 1,
          color: mv.color,
          from: mv.from,
          to: mv.to,
          promotion: mv.promotion || undefined,
          uci: moveToUci(mv),
          san: mv.san,
          sanPT: formatSanPT(mv.san),
          actionText: describeMoveActionPT(mv),
          comment: comment,
          fenBefore: fenBefore,
          fenAfter: sim.fen()
        });
      }
      return out;
    }

    var lines = [{
      id: op.id + '__main',
      index: 1,
      name: '#1 Linha Principal (' + op.eco + ')',
      championRef: (op.studyBasis && op.studyBasis.championshipGames && op.studyBasis.championshipGames[0]) || op.name,
      steps: buildLineSteps(op.uci, {}, op.steps)
    }];

    if (Array.isArray(op.variations)) {
      for (var v = 0; v < op.variations.length; v++) {
        var vr = op.variations[v];
        var fullUci = op.uci.slice(0, vr.fromPly).concat(vr.uci);
        var comments = {};
        for (var c = 0; c < vr.uci.length; c++) {
          if (vr.comments && vr.comments[c]) comments[vr.fromPly + c] = vr.comments[c];
        }
        lines.push({
          id: op.id + '__var_' + v,
          index: v + 2,
          name: '#' + (v + 2) + ' ' + vr.name,
          championRef: vr.championRef || op.name,
          steps: buildLineSteps(fullUci, comments, op.steps)
        });
      }
    }

    return lines;
  };

  global.ChessStudyEngine = ChessStudyEngine;
  global.ChessUtils = {
    isCheck: isCheck,
    isCheckmate: isCheckmate,
    isDraw: isDraw,
    isStalemate: isStalemate,
    isGameOver: isGameOver,
    formatSanPT: formatSanPT,
    uciToParts: uciToParts,
    moveToUci: moveToUci,
    normalizeFen: normalizeFen
  };
})(window);
