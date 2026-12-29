/**
 * ============================================================================
 * MOTOR DE REVISÃO DE PARTIDAS (ESTILO GAME REVIEW DO CHESS.COM)
 * ============================================================================
 * Recursos:
 * - Parser robusto de PGN (compatível com relógios {[%clk ...]} do Chess.com)
 * - Análise assíncrona em blocos (sem travar o navegador, funciona em file://)
 * - Classificação lance a lance: Livro, Melhor, Bom, Imprecisão, Erro, Erro Grave, Mate Perdido
 * - Comparação com a abertura jogada (ou abertura escolhida pelo usuário)
 * - Detector de Ponto de Virada ("Em qual lance você começou a perder")
 * - Detector de Xeque-Mate Forçado perdido (Mate em 1, Mate em 2 e Mate em 3)
 * - Diagnóstico por fase (Início / Meio-jogo / Final) com precisão (%) e dicas personalizadas
 */

(function (global) {
  'use strict';

  var PIECE_MAT = { p: 0, n: 3, b: 3, r: 5, q: 9, k: 0 };

  var CLASS_META = {
    brilliant:   { label: 'Jogada Brilhante !!',  short: '!!',  badgeClass: 'brilliant' },
    great:       { label: 'Grande Jogada !',      short: '!',   badgeClass: 'great' },
    computer:    { label: 'Jogada de Bot',        short: 'BOT', badgeClass: 'computer' },
    forced:      { label: 'Jogada Forçada',       short: 'F',   badgeClass: 'forced' },
    book:        { label: 'Livro',                short: 'LV',  badgeClass: 'book' },
    best:        { label: 'Melhor Jogada',        short: 'M',   badgeClass: 'best' },
    good:        { label: 'Jogada Ótima',         short: '+',   badgeClass: 'good' },
    acceptable:  { label: 'Jogada Aceitável',     short: '=',   badgeClass: 'acceptable' },
    inaccuracy:  { label: 'Imprecisão',           short: '?!',  badgeClass: 'inaccuracy' },
    mistake:     { label: 'Erro',                 short: '?',   badgeClass: 'mistake' },
    blunder:     { label: 'Erro Grave',           short: '??',  badgeClass: 'blunder' },
    missed_mate: { label: 'Mate Perdido',         short: 'M#',  badgeClass: 'missed_mate' }
  };

  function getClassMeta(cls) {
    return CLASS_META[cls] || CLASS_META.good;
  }

  // Formata pontuação em centipeões para exibição estilo Chess.com (+1.4, -3.2, M2)
  function formatEvalLabel(cp) {
    if (typeof cp !== 'number' || isNaN(cp)) return '0.0';
    if (Math.abs(cp) >= 90000) {
      var dist = Math.max(1, Math.round((100000 - Math.abs(cp)) / 100));
      return (cp > 0 ? '+M' : '-M') + (dist <= 9 ? dist : '');
    }
    var pawns = cp / 100;
    if (Math.abs(pawns) < 0.05) return '0.0';
    return (pawns > 0 ? '+' : '') + pawns.toFixed(1);
  }

  // Curva logística oficial Win% (idêntica à base estatística CAPS2 / Lichess: constante 0.00368208)
  function cpToWinPercent(cpMover) {
    if (typeof cpMover !== 'number' || isNaN(cpMover)) return 50;
    if (cpMover >= 90000) return 100;
    if (cpMover <= -90000) return 0;
    var clamped = Math.max(-2000, Math.min(2000, cpMover));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  }

  // Porcentagem da barra branca (4% .. 96%, 100% em mate) usando a mesma curva Win%
  function evalToWhitePercent(cp) {
    if (cp >= 90000) return 100;
    if (cp <= -90000) return 0;
    var pct = cpToWinPercent(cp);
    return Math.max(4, Math.min(96, pct));
  }

  // Precisão individual de cada lance baseada em queda de Probabilidade de Vitória (Expected Points / CAPS2)
  function computeMoveAccuracy(evalBeforeMover, evalAfterMover, opts) {
    opts = opts || {};
    var winBefore = cpToWinPercent(evalBeforeMover);
    var winAfter = cpToWinPercent(evalAfterMover);
    var winDrop = Math.max(0, winBefore - winAfter);

    if (opts.isBook || opts.isForced || opts.isTopEngine) {
      return {
        accuracy: 100,
        winBefore: winBefore,
        winAfter: winAfter,
        winDrop: 0,
        epLoss: 0
      };
    }

    if (opts.allowedMate) {
      winDrop = Math.max(winDrop, Math.min(Math.max(winBefore, 20), 62));
    } else if (opts.missedMate) {
      winDrop = Math.max(winDrop, Math.min(Math.max(100 - winAfter, 22), 42));
    }

    var acc;
    if (winDrop <= 0.25) {
      acc = 100;
    } else {
      // Fórmula CAPS2 / Expected Points (103.1668 * e^(-0.04354 * deltaWin%) - 3.1669)
      acc = 103.1668 * Math.exp(-0.04354 * winDrop) - 3.1669;
      acc = Math.max(0, Math.min(100, acc));
    }

    return {
      accuracy: Number(acc.toFixed(1)),
      winBefore: winBefore,
      winAfter: winAfter,
      winDrop: Number(winDrop.toFixed(2)),
      epLoss: Number((winDrop / 100).toFixed(3))
    };
  }

  // Classificação oficial por Expected Points Perdidos (Chess.com Classification V2):
  // Melhor = 0.00 | Ótima/Excelente <= 0.02 | Aceitável/Boa <= 0.05 | Imprecisão <= 0.10 | Erro < 0.20 | Erro Grave >= 0.20
  function classifyByExpectedPoints(epLoss, cpLoss, opts) {
    opts = opts || {};
    if (opts.allowedMate || epLoss >= 0.20) return 'blunder';
    if (epLoss >= 0.10) return 'mistake';
    if (epLoss >= 0.05) return 'inaccuracy';
    if (opts.isGreat && epLoss <= 0.01) return 'great';
    if (opts.isTopEngine || epLoss <= 0.004) return 'best';
    if (epLoss <= 0.020) return 'good';
    return 'acceptable';
  }

  // Agregação CAPS2: Média Ponderada por Volatilidade (posições críticas pesam mais!) + Média Harmônica (pune blunders reais!)
  function computeCaps2Accuracy(moveRecords) {
    if (!Array.isArray(moveRecords) || !moveRecords.length) return null;
    var n = moveRecords.length;
    if (n === 1) {
      return Number(Math.max(0, Math.min(100, moveRecords[0].accuracy)).toFixed(1));
    }

    var winSize = Math.max(2, Math.min(8, Math.floor(n / 4) || 2));
    var halfWin = Math.floor(winSize / 2);

    var wSum = 0;
    var wAccSum = 0;
    var invHarmSum = 0;

    for (var i = 0; i < n; i++) {
      var rec = moveRecords[i];
      var accVal = Math.max(0, Math.min(100, typeof rec.accuracy === 'number' ? rec.accuracy : 100));

      // Calcula desvio-padrão (volatilidade) do Win% na janela deslizante ao redor do lance i
      var lo = Math.max(0, i - halfWin);
      var hi = Math.min(n - 1, lo + winSize - 1);
      lo = Math.max(0, hi - winSize + 1);
      var cnt = hi - lo + 1;
      var meanW = 0;
      for (var k = lo; k <= hi; k++) {
        meanW += (typeof moveRecords[k].winBefore === 'number' ? moveRecords[k].winBefore : 50);
      }
      meanW /= cnt;
      var varSum = 0;
      for (var k2 = lo; k2 <= hi; k2++) {
        var d = (typeof moveRecords[k2].winBefore === 'number' ? moveRecords[k2].winBefore : 50) - meanW;
        varSum += d * d;
      }
      var stdDev = Math.sqrt(varSum / cnt);
      var weight = Math.max(0.5, Math.min(12.0, stdDev));

      // Lances de livro/forçados mantêm peso mais moderado para não mascarar blunders no meio-jogo
      if (rec.isBook || rec.isForced) {
        weight = Math.min(weight, 0.72);
      }

      wSum += weight;
      wAccSum += weight * accVal;
      invHarmSum += 1 / Math.max(14, accVal);
    }

    var weightedMean = wSum > 0 ? (wAccSum / wSum) : 0;
    var harmonicMean = n / invHarmSum;

    // Calibração CAPS2 estilo Chess.com (58% média ponderada por volatilidade + 42% média harmônica)
    var wShare = n === 2 ? 0.78 : (n === 3 ? 0.68 : 0.58);
    var blended = weightedMean * wShare + harmonicMean * (1 - wShare);
    return Number(Math.max(0, Math.min(100, blended)).toFixed(1));
  }

  // Estima o "Elo de Desempenho da Partida" no estilo Game Review do Chess.com (arredondado de 50 em 50)
  function estimatePerformanceElo(accuracy, playerElo, opponentElo, outcome) {
    if (typeof accuracy !== 'number' || isNaN(accuracy)) return null;
    var pElo = parseInt(playerElo, 10) || 800;
    var oElo = parseInt(opponentElo, 10) || pElo;
    var avgElo = (pElo + oElo) / 2;

    // Precisão esperada aproximada para cada faixa de Elo segundo estatísticas públicas do Chess.com
    var expectedAccForElo = Math.max(46, Math.min(93, 44 + (avgElo / 2600) * 48));
    var accDelta = accuracy - expectedAccForElo;
    var outcomeAdj = outcome === 'win' ? 110 : (outcome === 'loss' ? -95 : 0);
    var rawPerf = avgElo + accDelta * 26 + outcomeAdj;

    // Piso/teto realistas baseados na precisão absoluta (ex.: 95%+ joga como Mestre; <45% joga abaixo de 500)
    if (accuracy >= 94) rawPerf = Math.max(rawPerf, 2100);
    else if (accuracy >= 88) rawPerf = Math.max(rawPerf, 1650);
    else if (accuracy <= 42) rawPerf = Math.min(rawPerf, 550);

    var clamped = Math.max(100, Math.min(2950, rawPerf));
    return Math.round(clamped / 50) * 50;
  }

  function formatAccuracyPct(acc) {
    if (typeof acc !== 'number' || isNaN(acc)) return '—';
    if (acc >= 99.95) return '100%';
    return acc.toFixed(1) + '%';
  }

  // Fallback compatível caso algum módulo passe apenas avgCpLoss isolado (usa curva Win% a partir de posição equilibrada)
  function accuracyFromAvgCpLoss(avgCpLoss) {
    var m = computeMoveAccuracy(0, -Math.max(0, avgCpLoss || 0), {});
    return m.accuracy;
  }

  // Extrai cabeçalhos e lances limpos de qualquer PGN (Chess.com, Lichess ou manual)
  function parsePgn(pgnText) {
    if (!pgnText || typeof pgnText !== 'string') {
      return { error: 'PGN vazio ou inválido.' };
    }

    var headers = {};
    var headerRegex = /\[([A-Za-z0-9_]+)\s+"([^"]*)"\]/g;
    var hm;
    while ((hm = headerRegex.exec(pgnText)) !== null) {
      headers[hm[1]] = hm[2];
    }

    // Remove cabeçalhos
    var body = pgnText.replace(/\[[^\]]*\]/g, ' ');
    // Remove comentários entre chaves (incluindo {[%clk ...]} do Chess.com)
    body = body.replace(/\{[^}]*\}/g, ' ');
    // Remove comentários de linha com ponto-e-vírgula
    body = body.replace(/;[^\r\n]*/g, ' ');
    // Remove variações entre parênteses (itera para lidar com aninhamento simples)
    for (var depth = 0; depth < 5; depth++) {
      var cleaned = body.replace(/\([^()]*\)/g, ' ');
      if (cleaned === body) break;
      body = cleaned;
    }
    // Remove NAGs ($1, $2...), anotações (!, ?, !?, ?!) e números de lance (1., 1..., 14...)
    body = body
      .replace(/\$\d+/g, ' ')
      .replace(/\b\d+\.+/g, ' ')
      .replace(/\b(1-0|0-1|1\/2-1\/2|\*)\b/g, ' ')
      .replace(/[!?]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!body) {
      return { error: 'Nenhum lance encontrado no PGN informado.' };
    }

    var tokens = body.split(' ');
    var sim = headers.FEN ? new global.Chess(headers.FEN) : new global.Chess();
    var moves = [];

    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i].trim();
      if (!tok || tok === '...') continue;
      var fenBefore = sim.fen();
      var res = sim.move(tok, { sloppy: true });
      if (!res) {
        // Tenta normalizar zeros em roque (0-0 -> O-O)
        var altTok = tok.replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O');
        res = sim.move(altTok, { sloppy: true });
      }
      if (!res) {
        if (moves.length >= 2) break; // tolera lixo ao final do PGN
        return { error: 'Não foi possível interpretar o lance "' + tok + '" no PGN.' };
      }

      moves.push({
        ply: moves.length + 1,
        moveNumber: Math.floor(moves.length / 2) + 1,
        color: res.color,
        from: res.from,
        to: res.to,
        promotion: res.promotion || null,
        san: res.san,
        sanPT: global.ChessUtils.formatSanPT(res.san),
        uci: global.ChessUtils.moveToUci(res),
        flags: res.flags,
        piece: res.piece,
        captured: res.captured || null,
        fenBefore: fenBefore,
        fenAfter: sim.fen()
      });
    }

    if (moves.length === 0) {
      return { error: 'A partida não possui lances válidos para revisão.' };
    }

    return {
      headers: headers,
      moves: moves,
      finalFen: sim.fen(),
      error: null
    };
  }

  var ECO_BASE_PREFIXES_PT = [
    ['Queens Pawn Opening Accelerated London System', 'Sistema de Londres Acelerado'],
    ['Queens Pawn Opening Jobava London System', 'Sistema de Londres Jobava'],
    ['Queens Pawn Opening London System', 'Sistema de Londres'],
    ['Queens Pawn Opening Colle System', 'Sistema Colle'],
    ['Queens Pawn Opening Torre Attack', 'Ataque Torre'],
    ['Queens Pawn Opening Trompowsky Attack', 'Ataque Trompowsky'],
    ['Queens Pawn Opening', 'Abertura do Peão da Dama'],
    ['Kings Pawn Opening Wayward Queen Attack', 'Abertura do Peão do Rei: Ataque da Dama Precoce'],
    ['Kings Pawn Opening', 'Abertura do Peão do Rei'],
    ['Queens Gambit Declined', 'Gambito da Dama Recusado'],
    ['Queens Gambit Accepted', 'Gambito da Dama Aceito'],
    ['Queens Gambit', 'Gambito da Dama'],
    ['Kings Gambit Accepted', 'Gambito do Rei Aceito'],
    ['Kings Gambit Declined', 'Gambito do Rei Recusado'],
    ['Kings Gambit', 'Gambito do Rei'],
    ['Kings Indian Defense', 'Defesa Índia do Rei'],
    ['Kings Indian Attack', 'Ataque Índio do Rei'],
    ['Queens Indian Defense', 'Defesa Índia da Dama'],
    ['Nimzo Indian Defense', 'Defesa Nimzo-Índia'],
    ['Bogo Indian Defense', 'Defesa Bogo-Índia'],
    ['Old Indian Defense', 'Defesa Índia Antiga'],
    ['Indian Game', 'Abertura Índia'],
    ['Caro Kann Defense', 'Defesa Caro-Kann'],
    ['Sicilian Defense', 'Defesa Siciliana'],
    ['French Defense', 'Defesa Francesa'],
    ['Scandinavian Defense', 'Defesa Escandinava'],
    ['Semi Slav Defense', 'Defesa Semieslava'],
    ['Slav Defense', 'Defesa Eslava'],
    ['Grunfeld Defense', 'Defesa Grünfeld'],
    ['Petrovs Game', 'Defesa Petrov (Russa)'],
    ['Petrovs Defense', 'Defesa Petrov (Russa)'],
    ['Petrov Defense', 'Defesa Petrov (Russa)'],
    ['Russian Game', 'Defesa Petrov (Russa)'],
    ['Philidor Defense', 'Defesa Philidor'],
    ['Pirc Defense', 'Defesa Pirc'],
    ['Modern Defense', 'Defesa Moderna'],
    ['Alekhines Defense', 'Defesa Alekhine'],
    ['Alekhine Defense', 'Defesa Alekhine'],
    ['Dutch Defense', 'Defesa Holandesa'],
    ['Benoni Defense', 'Defesa Benoni'],
    ['Owen Defense', 'Defesa Owen'],
    ['Nimzowitsch Defense', 'Defesa Nimzowitsch'],
    ['Damiano Defense', 'Defesa Damiano'],
    ['Ruy Lopez Opening', 'Abertura Espanhola (Ruy López)'],
    ['Ruy Lopez', 'Abertura Espanhola (Ruy López)'],
    ['Spanish Game', 'Abertura Espanhola (Ruy López)'],
    ['Italian Game', 'Abertura Italiana'],
    ['Scotch Game', 'Abertura Escocesa'],
    ['Scotch Gambit', 'Gambito Escocês'],
    ['Vienna Game', 'Abertura Vienense'],
    ['Vienna Gambit', 'Gambito Vienense'],
    ['Four Knights Game', 'Abertura dos Quatro Cavalos'],
    ['Three Knights Opening', 'Abertura dos Três Cavalos'],
    ['Bishops Opening', 'Abertura do Bispo'],
    ['Center Game', 'Abertura do Centro'],
    ['Danish Gambit', 'Gambito Dinamarquês'],
    ['Catalan Opening', 'Abertura Catalã'],
    ['English Opening', 'Abertura Inglesa'],
    ['Reti Opening', 'Abertura Réti'],
    ['Birds Opening', 'Abertura Bird'],
    ['Bird Opening', 'Abertura Bird'],
    ['Hungarian Opening', 'Abertura Húngara'],
    ['Polish Opening', 'Abertura Polonesa'],
    ['Ponziani Opening', 'Abertura Ponziani'],
    ['Vant Kruijs Opening', "Abertura Van't Kruijs"],
    ['Grob Opening', 'Abertura Grob'],
    ['Saragossa Opening', 'Abertura Saragoça'],
    ['Mieses Opening', 'Abertura Mieses'],
    ['Barnes Opening', 'Abertura Barnes'],
    ['Anderssens Opening', 'Abertura Anderssen'],
    ['Nimzowitsch Larsen Attack', 'Ataque Nimzowitsch-Larsen'],
    ['Trompowsky Attack', 'Ataque Trompowsky'],
    ['Torre Attack', 'Ataque Torre'],
    ['London System', 'Sistema de Londres'],
    ['Jobava London System', 'Sistema de Londres Jobava'],
    ['Colle System', 'Sistema Colle'],
    ['Englund Gambit', 'Gambito Englund'],
    ['Stafford Gambit', 'Gambito Stafford'],
    ['Benko Gambit', 'Gambito Benko'],
    ['Budapest Gambit', 'Gambito de Budapeste'],
    ['Latvian Gambit', 'Gambito Letão'],
    ['Elephant Gambit', 'Gambito do Elefante'],
    ['Albin Countergambit', 'Contragambito Albin'],
    ['Blackmar Diemer Gambit', 'Gambito Blackmar-Diemer']
  ];

  var ECO_SUB_PHRASES_PT = [
    ['Accelerated London System', 'Sistema de Londres Acelerado'],
    ['Jobava London System', 'Sistema de Londres Jobava'],
    ['London System', 'Sistema de Londres'],
    ['Advance Short Variation', 'Variante do Avanço (Short)'],
    ['Advance Tal Variation', 'Variante do Avanço (Tal)'],
    ['Advance Botvinnik Carls Defense', 'Variante do Avanço (Botvinnik-Carls)'],
    ['Advance Variation', 'Variante do Avanço'],
    ['Exchange Variation', 'Variante das Trocas'],
    ['Classical Variation', 'Variante Clássica'],
    ['Modern Variation', 'Variante Moderna'],
    ['Symmetrical Variation', 'Variante Simétrica'],
    ['Closed Variation', 'Variante Fechada'],
    ['Open Variation', 'Variante Aberta'],
    ['Main Line', 'Linha Principal'],
    ['Two Knights Defense', 'Defesa dos Dois Cavalos'],
    ['Two Knights Attack', 'Ataque dos Dois Cavalos'],
    ['Four Knights Variation', 'Variante dos Quatro Cavalos'],
    ['Four Pawns Attack', 'Ataque dos Quatro Peões'],
    ['Fried Liver Attack', 'Ataque Fegatello'],
    ['Wayward Queen Attack', 'Ataque da Dama Precoce'],
    ['Giuoco Pianissimo', 'Jogo Muito Calmo (Giuoco Pianissimo)'],
    ['Giuoco Piano', 'Jogo Calmo (Giuoco Piano)'],
    ['Evans Gambit', 'Gambito Evans'],
    ['Smith Morra Gambit', 'Gambito Smith-Morra'],
    ['Hungarian Defense', 'Defesa Húngara'],
    ['Morphy Defense', 'Defesa Morphy'],
    ['Berlin Defense', 'Defesa Berlim'],
    ['Accelerated Dragon', 'Dragão Acelerado'],
    ['Dragon Variation', 'Variante do Dragão'],
    ['Yugoslav Attack', 'Ataque Iugoslavo'],
    ['Grand Prix Attack', 'Ataque Grand Prix'],
    ['Austrian Attack', 'Ataque Austríaco'],
    ['Hillbilly Attack', 'Ataque Caipira'],
    ['Panov Botvinnik Attack', 'Ataque Panov-Botvinnik'],
    ['Panov Attack', 'Ataque Panov'],
    ['Bowdler Attack', 'Ataque Bowdler'],
    ['Fantasy Variation', 'Variante Fantasia'],
    ['Italian Variation', 'Variante Italiana'],
    ['Scotch Variation', 'Variante Escocesa'],
    ['Scotch Gambit', 'Gambito Escocês'],
    ['Russian System', 'Sistema Russo'],
    ['Fianchetto Variation', 'Variante do Fianqueto'],
    ['Fianchetto System', 'Sistema Fianqueto'],
    ['Anti Fried Liver Defense', 'Defesa Anti-Fegatello'],
    ['Declined', 'Recusado'],
    ['Accepted', 'Aceito']
  ];

  function translateSubSegmentPT(seg) {
    var s = String(seg || '').trim();
    if (!s) return '';

    for (var i = 0; i < ECO_SUB_PHRASES_PT.length; i++) {
      var rx = new RegExp('\\b' + ECO_SUB_PHRASES_PT[i][0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
      s = s.replace(rx, ECO_SUB_PHRASES_PT[i][1]);
    }

    // Reordena padrões ingleses genéricos ("X Variation" -> "Variante X", "X Attack" -> "Ataque X", etc.)
    var suffixMap = [
      [/^(.+?)\s+Countergambit$/i, 'Contragambito $1'],
      [/^(.+?)\s+Variation$/i, 'Variante $1'],
      [/^(.+?)\s+Attack$/i, 'Ataque $1'],
      [/^(.+?)\s+Defense$/i, 'Defesa $1'],
      [/^(.+?)\s+Gambit$/i, 'Gambito $1'],
      [/^(.+?)\s+System$/i, 'Sistema $1'],
      [/^(.+?)\s+Opening$/i, 'Abertura $1'],
      [/^(.+?)\s+Line$/i, 'Linha $1']
    ];
    for (var k = 0; k < suffixMap.length; k++) {
      if (suffixMap[k][0].test(s) && !/^(Variante|Ataque|Defesa|Gambito|Contragambito|Sistema|Abertura|Linha)\b/i.test(s)) {
        s = s.replace(suffixMap[k][0], suffixMap[k][1]);
        break;
      }
    }

    // Traduz adjetivos soltos restantes
    var wordSwaps = [
      [/\bClosed\b/gi, 'Fechada'],
      [/\bOpen\b/gi, 'Aberta'],
      [/\bClassical\b/gi, 'Clássica'],
      [/\bModern\b/gi, 'Moderna'],
      [/\bAdvance\b/gi, 'do Avanço'],
      [/\bExchange\b/gi, 'das Trocas'],
      [/\bSymmetrical\b/gi, 'Simétrica'],
      [/\bAccelerated\b/gi, 'Acelerada'],
      [/\bDelayed\b/gi, 'Atrasada'],
      [/\bReversed\b/gi, 'Invertida'],
      [/\bCounterattack\b/gi, 'Contra-ataque'],
      [/\bVariation\b/gi, 'Variante'],
      [/\bDefense\b/gi, 'Defesa'],
      [/\bAttack\b/gi, 'Ataque'],
      [/\bOpening\b/gi, 'Abertura'],
      [/\bGambit\b/gi, 'Gambito'],
      [/\bSystem\b/gi, 'Sistema'],
      [/\bKnights\b/gi, 'Cavalos'],
      [/\bKnight\b/gi, 'Cavalo'],
      [/\bBishops\b/gi, 'Bispos'],
      [/\bBishop\b/gi, 'Bispo'],
      [/\bQueens\b/gi, 'da Dama'],
      [/\bQueen\b/gi, 'Dama'],
      [/\bKings\b/gi, 'do Rei'],
      [/\bKing\b/gi, 'Rei'],
      [/\bPawns\b/gi, 'Peões'],
      [/\bPawn\b/gi, 'Peão']
    ];
    for (var w = 0; w < wordSwaps.length; w++) {
      s = s.replace(wordSwaps[w][0], wordSwaps[w][1]);
    }
    return s.replace(/\s+/g, ' ').trim();
  }

  function translateOpeningNamePT(rawName) {
    if (!rawName || typeof rawName !== 'string') return '';
    var trimmed = rawName.trim();
    if (!trimmed) return '';
    // Se já estiver em português (sem palavras inglesas residuais), preserva pontuação e hífens originais
    if (
      /^(Abertura|Defesa|Sistema|Gambito|Contragambito|Ataque)\b/i.test(trimmed) &&
      !/\b(Opening|Defense|Variation|Gambit|System|Attack|Game|Declined|Accepted|Exchange|Advance|Classical|Modern|Closed|Open|Accelerated|Two|Four|Three|Wayward|Fried|Short)\b/i.test(trimmed)
    ) {
      return trimmed;
    }

    var cleaned = trimmed
      .replace(/['’]/g, '')
      .replace(/[:_]+/g, ' ')
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return '';

    for (var i = 0; i < ECO_BASE_PREFIXES_PT.length; i++) {
      var enPrefix = ECO_BASE_PREFIXES_PT[i][0];
      var ptBase = ECO_BASE_PREFIXES_PT[i][1];
      var rx = new RegExp('^' + enPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:\\s+(.*))?$', 'i');
      var m = cleaned.match(rx);
      if (m) {
        var rest = (m[1] || '').trim();
        if (!rest) return ptBase;
        var ptRest = translateSubSegmentPT(rest);
        if (!ptRest) return ptBase;
        // Se o base já contém ":" (ex.: Peão do Rei: Ataque...), evita dois ":"
        if (ptBase.indexOf(':') !== -1) return ptBase + ' (' + ptRest + ')';
        return ptBase + ': ' + ptRest;
      }
    }

    return translateSubSegmentPT(cleaned);
  }

  function prettifyEcoUrl(url) {
    if (!url || typeof url !== 'string') return '';
    var parts = url.split('/openings/');
    if (parts.length < 2) return translateOpeningNamePT(url);
    var slug = parts[1].split('?')[0];
    // Corta sufixo de lances tipo -1.e4-c5... ou ...-2.d4-d5
    slug = slug.replace(/-\d+\..*$/, '');
    var rawEnglish = slug.replace(/-/g, ' ').trim();
    return translateOpeningNamePT(rawEnglish);
  }

  function detectPhase(fen, plyIndex) {
    var sim = new global.Chess(fen);
    var grid = sim.board();
    var nonPawnMat = 0;
    var queens = 0;

    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var p = grid[r][c];
        if (!p) continue;
        nonPawnMat += PIECE_MAT[p.type] || 0;
        if (p.type === 'q') queens++;
      }
    }

    // Início / Abertura: até lance 8 completo (16 plies) com material quase completo
    if (plyIndex < 16 && nonPawnMat >= 48) {
      return 'opening';
    }
    // Final: pouco material no tabuleiro ou sem damas com poucas peças
    if (nonPawnMat <= 24 || (queens === 0 && nonPawnMat <= 30)) {
      return 'endgame';
    }
    return 'middlegame';
  }

  function detectOpeningForGame(moves, headers, engine, forcedOpeningId) {
    if (forcedOpeningId && forcedOpeningId !== 'auto') {
      var forced = engine.getOpening(forcedOpeningId);
      if (forced) {
        return {
          openingId: forced.id,
          name: forced.name,
          shortName: forced.shortName,
          eco: forced.eco,
          matchedInLibrary: true
        };
      }
    }

    var bestMatch = null;
    var limit = Math.min(moves.length, 20);
    for (var i = 0; i < limit; i++) {
      var m = engine.identifyPosition(moves[i].fenAfter);
      if (m && (!bestMatch || m.ply >= bestMatch.ply)) {
        bestMatch = m;
      }
    }

    if (bestMatch) {
      var op = engine.getOpening(bestMatch.openingId);
      return {
        openingId: bestMatch.openingId,
        name: op ? op.name : bestMatch.name,
        shortName: op ? op.shortName : bestMatch.name,
        eco: op ? op.eco : bestMatch.eco,
        matchedInLibrary: !!op
      };
    }

    var ecoName = prettifyEcoUrl(headers.ECOUrl || headers.eco);
    return {
      openingId: null,
      name: ecoName || (headers.ECO ? 'Abertura ECO ' + headers.ECO : 'Abertura não catalogada'),
      shortName: ecoName || headers.ECO || 'Abertura',
      eco: headers.ECO || '',
      matchedInLibrary: false
    };
  }

  function inferUserColor(headers, gameMeta, username, forcedPerspective) {
    if (forcedPerspective === 'w' || forcedPerspective === 'b') return forcedPerspective;
    var defaultU = (global.ChessComSync && typeof global.ChessComSync.getUsername === 'function')
      ? global.ChessComSync.getUsername()
      : 'miguelmendessi';
    var target = (username || defaultU).toLowerCase();
    var wName = ((gameMeta && gameMeta.white && gameMeta.white.username) || headers.White || '').toLowerCase();
    var bName = ((gameMeta && gameMeta.black && gameMeta.black.username) || headers.Black || '').toLowerCase();
    if (bName === target) return 'b';
    if (wName === target) return 'w';
    return 'w';
  }

  function inferUserResult(headers, gameMeta, userColor) {
    if (gameMeta) {
      var sideObj = userColor === 'w' ? gameMeta.white : gameMeta.black;
      if (sideObj && sideObj.result) {
        if (sideObj.result === 'win') return 'win';
        if (['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].indexOf(sideObj.result) !== -1) {
          return 'draw';
        }
        return 'loss';
      }
    }
    var res = headers.Result || '';
    if (res === '1-0') return userColor === 'w' ? 'win' : 'loss';
    if (res === '0-1') return userColor === 'b' ? 'win' : 'loss';
    if (res === '1/2-1/2') return 'draw';
    return 'unknown';
  }

  var PIECE_NAMES_PT = {
    p: 'Peão',
    n: 'Cavalo',
    b: 'Bispo',
    r: 'Torre',
    q: 'Dama',
    k: 'Rei'
  };

  function pieceLabelPT(code) {
    return PIECE_NAMES_PT[code] || 'peça';
  }

  function piecePossessivePT(code) {
    var fem = code === 'q' || code === 'r';
    return (fem ? 'sua ' : 'seu ') + pieceLabelPT(code);
  }

  function buildMissedMateGuideSteps(fenBefore, mateInfo, attackerColor) {
    if (!fenBefore || !mateInfo) return [];
    var ucis = (Array.isArray(mateInfo.lineUci) && mateInfo.lineUci.length)
      ? mateInfo.lineUci.slice()
      : (mateInfo.move && mateInfo.move.uci ? [mateInfo.move.uci] : []);
    if (!ucis.length) return [];

    var sim = new global.Chess(fenBefore);
    var steps = [];
    var attackerStepNo = 0;

    for (var i = 0; i < ucis.length; i++) {
      var u = ucis[i];
      var parts = global.ChessUtils.uciToParts(u);
      if (!parts) break;
      var fBefore = sim.fen();
      var mv = sim.move(parts);
      if (!mv) break;

      var sanPT = global.ChessUtils.formatSanPT(mv.san);
      var isAttacker = mv.color === attackerColor;
      var givesMate = global.ChessUtils.isCheckmate(sim);
      var givesCheck = !givesMate && global.ChessUtils.isCheck(sim);
      var legalRepliesCount = givesMate ? 0 : sim.moves().length;

      var note;
      if (isAttacker) {
        attackerStepNo++;
        if (givesMate) {
          note = 'Xeque-mate! ' + pieceLabelPT(mv.piece) + ' em ' + mv.to + ' (' + sanPT + ') encerra a partida sem nenhuma defesa ou casa de fuga para o Rei adversário.';
        } else if (givesCheck) {
          note = 'Passo ' + attackerStepNo + ': jogue ' + sanPT + ' (' + mv.from + ' → ' + mv.to + '), dando xeque e ' +
            (legalRepliesCount === 1
              ? 'deixando apenas 1 resposta forçada para o adversário.'
              : 'limitando o adversário a ' + legalRepliesCount + ' respostas, todas levando ao mate.');
        } else {
          note = 'Passo ' + attackerStepNo + ': lance silencioso ' + sanPT + ' (' + mv.from + ' → ' + mv.to + ') que corta a fuga do Rei e torna o mate inevitável no lance seguinte.';
        }
      } else {
        note = 'Resposta forçada do oponente: ' + sanPT + ' (' + mv.from + ' → ' + mv.to + ') — única tentativa de adiar o mate.';
      }

      steps.push({
        idx: i,
        uci: u,
        from: mv.from,
        to: mv.to,
        promotion: mv.promotion || undefined,
        san: mv.san,
        sanPT: sanPT,
        piece: mv.piece,
        color: mv.color,
        isAttacker: isAttacker,
        givesMate: givesMate,
        givesCheck: givesCheck,
        fenBefore: fBefore,
        fenAfter: sim.fen(),
        note: note
      });

      if (givesMate) break;
    }

    // Se a linha veio parcial (ex.: apenas o 1º lance de um mate em 2), completa automaticamente com o detector exato
    if (steps.length > 0 && !steps[steps.length - 1].givesMate && steps.length < 5) {
      var remainingReplies = sim.moves({ verbose: true });
      if (remainingReplies.length > 0 && sim.turn() !== attackerColor) {
        var rMv = remainingReplies[0];
        var fRepBefore = sim.fen();
        sim.move(rMv);
        var repSanPT = global.ChessUtils.formatSanPT(rMv.san);
        steps.push({
          idx: steps.length,
          uci: global.ChessUtils.moveToUci(rMv),
          from: rMv.from,
          to: rMv.to,
          san: rMv.san,
          sanPT: repSanPT,
          piece: rMv.piece,
          color: rMv.color,
          isAttacker: false,
          givesMate: false,
          givesCheck: global.ChessUtils.isCheck(sim),
          fenBefore: fRepBefore,
          fenAfter: sim.fen(),
          note: 'Resposta forçada do oponente: ' + repSanPT + ' (' + rMv.from + ' → ' + rMv.to + ').'
        });
        var finalChecks = sim.moves({ verbose: true });
        for (var fc = 0; fc < finalChecks.length; fc++) {
          if (finalChecks[fc].san && finalChecks[fc].san.indexOf('#') !== -1) {
            var fm = finalChecks[fc];
            var fMateBefore = sim.fen();
            sim.move(fm);
            var fmSanPT = global.ChessUtils.formatSanPT(fm.san);
            steps.push({
              idx: steps.length,
              uci: global.ChessUtils.moveToUci(fm),
              from: fm.from,
              to: fm.to,
              san: fm.san,
              sanPT: fmSanPT,
              piece: fm.piece,
              color: fm.color,
              isAttacker: true,
              givesMate: true,
              givesCheck: false,
              fenBefore: fMateBefore,
              fenAfter: sim.fen(),
              note: 'Xeque-mate! ' + fmSanPT + ' (' + fm.from + ' → ' + fm.to + ') fecha todas as saídas do Rei adversário.'
            });
            break;
          }
        }
      }
    }

    return steps;
  }

  function isComputerOnlyMoveObj(mv) {
    return !!(mv && (mv.tier === 'bot' || mv.isBotMove || mv.isComputerOnly || mv.isRareForHumans));
  }

  function sanitizeHumanRecommendedMove(mv) {
    if (!mv || !mv.from || !mv.to) return null;
    return {
      uci: mv.uci || (mv.from + mv.to),
      from: mv.from,
      to: mv.to,
      san: mv.san || mv.sanPT || (mv.from + mv.to),
      sanPT: mv.sanPT || (mv.san ? formatSanPT(mv.san) : (mv.from + mv.to)),
      tier: 'best',
      isBotMove: false,
      isComputerOnly: false,
      isRareForHumans: false,
      reason: mv.reason || ''
    };
  }

  function buildRichBestMoveReason(entry, best, oppBestReply, oppCapturePiece, oppCaptureSq) {
    if (!best || !best.from || !best.to) return '';
    if (entry.missedMate) {
      var mCount = entry.missedMate.mateIn;
      return 'Inicia o xeque-mate forçado em ' + mCount + ' lance' + (mCount > 1 ? 's' : '') +
        ' (' + entry.missedMate.lineSanPT.join(' → ') + ').';
    }

    var baseReason = '';
    if (entry.openingDeviation && entry.bookExpected && entry.bookExpected.reason) {
      baseReason = entry.bookExpected.reason.replace(/\.\s*$/, '');
    }

    if (!baseReason) {
      try {
        var sim = new global.Chess(entry.fenBefore);
        var mv = sim.move({ from: best.from, to: best.to, promotion: 'q' });
        if (mv) {
          var givesMate = sim.in_checkmate();
          var givesCheck = !givesMate && sim.in_check();
          var isCastle = mv.flags && (mv.flags.indexOf('k') !== -1 || mv.flags.indexOf('q') !== -1);
          var centralSquares = { e4: 1, d4: 1, e5: 1, d5: 1, c4: 1, c5: 1 };
          var fromRank = best.from[1];
          var toFile = best.to[0];
          var toRank = best.to[1];
          var backRank = mv.color === 'w' ? '1' : '8';
          var seventhRank = mv.color === 'w' ? '7' : '2';
          var sixthRank = mv.color === 'w' ? '6' : '3';

          if (givesMate) {
            baseReason = 'Aplica xeque-mate imediato em ' + best.to + ', encerrando a partida';
          } else if (entry.allowedMate) {
            baseReason = 'Protege o Rei e neutraliza a rede de xeque-mate que o adversário ganharia após ' + entry.sanPT;
          } else if (mv.promotion) {
            baseReason = 'Promove o peão em ' + best.to + ', criando vantagem material decisiva';
          } else if (mv.captured) {
            var capName = pieceLabelPT(mv.captured);
            if (givesCheck) {
              baseReason = 'Captura ' + capName + ' em ' + best.to + ' com xeque, ganhando material com tempo forçado';
            } else if (oppCaptureSq && oppCaptureSq === best.from) {
              baseReason = 'Salva ' + piecePossessivePT(mv.piece) + ' que ficaria vulnerável em ' + best.from +
                ' e ainda captura ' + capName + ' em ' + best.to;
            } else {
              baseReason = 'Captura ' + capName + ' em ' + best.to + ', ganhando material e assumindo a iniciativa';
            }
          } else if (isCastle) {
            baseReason = 'Coloca o Rei em segurança com o roque e conecta as Torres para atuar no centro';
          } else if (oppCapturePiece && oppCaptureSq && best.from === oppCaptureSq) {
            baseReason = 'Tira ' + piecePossessivePT(mv.piece) + ' da casa atacada ' + best.from + ' para ' + best.to +
              ', evitando a punição ' + oppBestReply.sanPT;
          } else if (oppBestReply && oppBestReply.to && (best.to === oppBestReply.to || best.to === oppBestReply.from)) {
            baseReason = 'Bloqueia ou neutraliza a resposta perigosa ' + oppBestReply.sanPT +
              ' do adversário ocupando a casa crítica ' + best.to;
          } else if (givesCheck) {
            baseReason = 'Aplica xeque em ' + best.to + ', ganhando tempo precioso para coordenar o ataque e restringir o Rei rival';
          } else if ((mv.piece === 'n' || mv.piece === 'b') && fromRank === backRank && toFile !== 'a' && toFile !== 'h') {
            baseReason = 'Desenvolve ' + pieceLabelPT(mv.piece) + ' para uma casa ativa (' + best.to +
              '), disputando o centro e acelerando o desenvolvimento';
          } else if (mv.piece === 'r' && toRank === seventhRank) {
            baseReason = 'Infiltra a Torre na sétima fileira (' + best.to + '), pressionando a base adversária e cortando o Rei';
          } else if (mv.piece === 'r' && (toFile === 'c' || toFile === 'd' || toFile === 'e' || toFile === 'f')) {
            baseReason = 'Centraliza a Torre na coluna ' + toFile + ', aumentando a pressão sobre o centro e colunas abertas';
          } else if (mv.piece === 'p' && centralSquares[best.to]) {
            baseReason = 'Disputa diretamente o centro em ' + best.to + ', ganhando espaço e abrindo linhas para suas peças';
          } else if (mv.piece === 'p' && (toRank === seventhRank || toRank === sixthRank)) {
            baseReason = 'Avança o peão em ' + best.to + ', criando forte ameaça de promoção e restringindo o oponente';
          } else if (mv.piece === 'q') {
            baseReason = 'Ativa a Dama em ' + best.to + ', ampliando a coordenação tática e pressionando pontos fracos';
          } else if (mv.piece === 'k' && entry.phase === 'endgame') {
            baseReason = 'Ativa o Rei em ' + best.to + ', peça decisiva no final para controlar casas-chave e apoiar peões';
          } else if (oppCapturePiece && oppCaptureSq && oppBestReply) {
            baseReason = 'Defende a posição e impede que o adversário explore ' + oppCaptureSq + ' com ' + oppBestReply.sanPT;
          }
        }
      } catch (e) { /* fallback abaixo */ }
    }

    if (!baseReason) {
      var rawReason = (best.reason || '').replace(/\.\s*$/, '');
      if (rawReason && !/computador|motor|bot/i.test(rawReason)) {
        baseReason = rawReason;
      } else {
        baseReason = 'Mantém melhor coordenação entre as peças em torno de ' + best.to + ' e preserva a iniciativa';
      }
    }

    var winDrop = (typeof entry.winBefore === 'number' && typeof entry.winAfter === 'number')
      ? Math.max(0, entry.winBefore - entry.winAfter)
      : 0;

    if (winDrop >= 3.0) {
      return baseReason + ' (preserva +' + winDrop.toFixed(1) + '% de chance de vitória frente a ' + entry.sanPT + ').';
    }
    if (winDrop >= 0.8) {
      return baseReason + ' (mantém +' + winDrop.toFixed(1) + '% a mais de precisão do que ' + entry.sanPT + ').';
    }
    if (entry.classification === 'good') {
      return baseReason + ' (escolha humana ligeiramente mais precisa do que ' + entry.sanPT + ').';
    }
    return baseReason + '.';
  }

  function buildMoveDiagnosis(entry, openingInfo, isUserMove, oppBestReply, oppMateAfter) {
    var cls = entry.classification;
    var best = entry.recommendedMove;
    var bestSan = best ? best.sanPT : null;
    var ptsLost = (entry.cpLoss / 100).toFixed(1);
    var evalBeforeTxt = formatEvalLabel(entry.evalBeforeWhite);
    var evalAfterTxt = formatEvalLabel(entry.evalAfterWhite);
    var whyText = '';
    var bestWhy = best && best.reason ? best.reason : '';
    var oppRef = null;

    if (oppBestReply && oppBestReply.uci) {
      oppRef = {
        uci: oppBestReply.uci,
        from: oppBestReply.from,
        to: oppBestReply.to,
        sanPT: oppBestReply.sanPT
      };
    }

    if (cls === 'missed_mate' && entry.missedMate) {
      var mIn = entry.missedMate.mateIn;
      whyText =
        'Foi considerado Mate Perdido porque você tinha um xeque-mate forçado em ' + mIn +
        ' lance' + (mIn > 1 ? 's' : '') + ' nesta posição exata, mas jogou ' + entry.sanPT +
        ' e deixou o adversário escapar da rede de mate. Use o guia passo a passo abaixo para ver o caminho exato do mate.';
      bestWhy = 'Inicia a sequência forçada de xeque-mate em ' + mIn + ' (' + entry.missedMate.lineSanPT.join(' → ') + ').';
      return { whyText: whyText, bestWhy: bestWhy, oppRefutation: oppRef };
    }

    // Inspeciona taticamente o que a resposta punitiva do oponente captura ou pune
    var oppCaptureCode = null;
    var oppCapturePiece = null;
    var oppCaptureSq = null;
    if (oppBestReply && oppBestReply.from && oppBestReply.to) {
      try {
        var tmpAfter = new global.Chess(entry.fenAfter);
        var repMove = tmpAfter.move({ from: oppBestReply.from, to: oppBestReply.to, promotion: 'q' });
        if (repMove && repMove.captured) {
          oppCaptureCode = repMove.captured;
          oppCapturePiece = pieceLabelPT(repMove.captured);
          oppCaptureSq = repMove.to;
        }
      } catch (e) { /* ignore */ }
    }

    // Gera motivo humano detalhado e concreto para o melhor lance alternativo
    if (best && best.uci !== entry.uci) {
      bestWhy = buildRichBestMoveReason(entry, best, oppBestReply, oppCapturePiece, oppCaptureSq);
    }

    if (entry.allowedMate && oppMateAfter) {
      var oppM = oppMateAfter.mateIn || 1;
      var oppSeq = oppMateAfter.lineSanPT && oppMateAfter.lineSanPT.length
        ? ' (' + oppMateAfter.lineSanPT.join(' → ') + ')'
        : '';
      whyText =
        'Foi considerado Erro Grave porque ' + entry.sanPT + ' abriu um xeque-mate forçado para o adversário em ' +
        oppM + ' lance' + (oppM > 1 ? 's' : '') + oppSeq + ', deixando seu Rei vulnerável sem defesa.';
      return { whyText: whyText, bestWhy: bestWhy, oppRefutation: oppRef };
    }

    // Verifica se o melhor lance recomendado ganhava material capturando uma peça adversária
    var missedCapturePiece = null;
    var missedCaptureSq = null;
    if (best && best.from && best.to) {
      try {
        var tmpBefore = new global.Chess(entry.fenBefore);
        var bestMvObj = tmpBefore.move({ from: best.from, to: best.to, promotion: 'q' });
        if (bestMvObj && bestMvObj.captured) {
          missedCapturePiece = pieceLabelPT(bestMvObj.captured);
          missedCaptureSq = bestMvObj.to;
        }
      } catch (e2) { /* ignore */ }
    }

    if (cls === 'blunder' || cls === 'mistake' || cls === 'inaccuracy') {
      var ratingWord = cls === 'blunder' ? 'Erro Grave' : (cls === 'mistake' ? 'Erro' : 'Imprecisão');
      if (oppCapturePiece && entry.cpLoss >= 160) {
        if (oppCaptureSq === entry.to) {
          whyText =
            'Foi considerado ' + ratingWord + ' porque você moveu ' + piecePossessivePT(entry.piece) +
            ' para ' + entry.to + ' onde fica sem proteção: o oponente pode punir com ' + oppBestReply.sanPT +
            ', derrubando a avaliação de ' + evalBeforeTxt + ' para ' + evalAfterTxt + ' (-' + ptsLost + ' pts).';
        } else {
          whyText =
            'Foi considerado ' + ratingWord + ' porque ' + entry.sanPT + ' deixou ' +
            piecePossessivePT(oppCaptureCode) + ' em ' + oppCaptureSq + ' sem defesa adequada: o adversário pune com ' +
            oppBestReply.sanPT + ', causando queda de -' + ptsLost + ' pts (' + evalBeforeTxt + ' → ' + evalAfterTxt + ').';
        }
      } else if (missedCapturePiece && entry.cpLoss >= 160) {
        whyText =
          'Foi considerado ' + ratingWord + ' porque você deixou passar um ganho tático imediato: ' +
          bestSan + ' capturava ' + missedCapturePiece + ' em ' + missedCaptureSq +
          '. Jogando ' + entry.sanPT + ', a avaliação caiu ' + ptsLost + ' pts (' + evalBeforeTxt + ' → ' + evalAfterTxt + ').';
      } else if (entry.openingDeviation && entry.bookExpected) {
        whyText =
          'Foi considerado ' + ratingWord + ' porque saiu da teoria da ' + openingInfo.shortName +
          ' cedendo espaço/iniciativa (-' + ptsLost + ' pts: ' + evalBeforeTxt + ' → ' + evalAfterTxt + ')' +
          (oppRef ? ', permitindo ao oponente responder com ' + oppRef.sanPT + '.' : '.');
      } else {
        whyText =
          'Foi considerado ' + ratingWord + ' porque ' + entry.sanPT + ' cedeu ' + ptsLost +
          ' pontos de avaliação (' + evalBeforeTxt + ' → ' + evalAfterTxt + ')' +
          (oppRef ? ', dando ao adversário a resposta forte ' + oppRef.sanPT + '.' : ', perdendo coordenação ou iniciativa na posição.');
      }
      return { whyText: whyText, bestWhy: bestWhy, oppRefutation: oppRef };
    }

    if (cls === 'computer') {
      whyText = entry.computerReason ||
        ('Escolha típica de motor/bot: ' + entry.sanPT + ' foi a jogada #1 cirúrgica em uma posição crítica onde outras opções humanas perdiam vantagem.');
      return { whyText: whyText, bestWhy: bestWhy, oppRefutation: oppRef };
    }

    if (cls === 'brilliant') {
      whyText = entry.brilliantReason ||
        ('Sacrifício tático real com ' + entry.sanPT + '!! — mantém vantagem decisiva mesmo entregando material líquido.');
      return { whyText: whyText, bestWhy: '', oppRefutation: oppRef };
    }

    if (cls === 'great') {
      whyText =
        'Grande Jogada (!): ' + entry.sanPT + ' foi o único lance forte nesta posição crítica — alternativas comuns perderiam vantagem significativa.';
      return { whyText: whyText, bestWhy: '', oppRefutation: oppRef };
    }

    if (cls === 'acceptable') {
      whyText =
        'Foi considerado Aceitável porque ' + entry.sanPT + ' é jogável e não entrega a partida, mas cedeu cerca de ' +
        ptsLost + ' pts de precisão (' + evalBeforeTxt + ' → ' + evalAfterTxt + ') em comparação com ' +
        (bestSan && best && best.uci !== entry.uci ? bestSan + ', que mantinha mais atividade.' : 'a linha principal.');
      return { whyText: whyText, bestWhy: bestWhy, oppRefutation: oppRef };
    }

    if (cls === 'book') {
      var bookOpTitle = entry.bookOpeningName || openingInfo.name;
      var bookEcoCode = entry.bookEco || openingInfo.eco || '';
      var bookCore = 'Um lance de abertura convencional' +
        (bookOpTitle ? ' (' + bookOpTitle + (bookEcoCode ? ' • ' + bookEcoCode : '') + ')' : '') + '.';
      var bookNote = entry.bookComment ? (' ' + entry.bookComment) : '';
      var lastBookHint = entry.isLastBookMove
        ? ' Este é o último lance de livro da partida — a partir daqui começa a batalha independente no meio-jogo.'
        : '';
      whyText = bookCore + bookNote + lastBookHint;
      return { whyText: whyText, bestWhy: '', oppRefutation: oppRef };
    }

    if (cls === 'good') {
      whyText =
        entry.sanPT + ' foi uma Jogada Ótima e sólida (' + evalBeforeTxt + ' → ' + evalAfterTxt + ')' +
        (bestSan && best && best.uci !== entry.uci
          ? ', mas havia uma escolha humana ainda mais forte: ' + bestSan + '.'
          : ', mantendo a posição firme e bem coordenada.');
      return { whyText: whyText, bestWhy: bestWhy, oppRefutation: oppRef };
    }

    return { whyText: '', bestWhy: bestWhy, oppRefutation: oppRef };
  }

  function buildMoveExplanation(entry, openingInfo, isUserMove) {
    var actor = isUserMove ? 'Você jogou' : 'O oponente jogou';
    var bestSan = entry.recommendedMove ? entry.recommendedMove.sanPT : null;

    if (entry.classification === 'brilliant') {
      return (
        'JOGADA BRILHANTE (!!) — ' + actor + ' ' + entry.sanPT + '!! ' +
        (entry.brilliantReason || 'Sacrifício tático excepcional que cria iniciativa decisiva!')
      );
    }

    if (entry.classification === 'great') {
      return (
        'GRANDE JOGADA (!) — ' + actor + ' ' + entry.sanPT + '! O único lance que mantinha ou virava a partida nesta posição crítica (alternativas perdiam muita chance de vitória).'
      );
    }

    if (entry.classification === 'computer') {
      return (
        'LANCE DE MOTOR / COMPUTADOR — ' + actor + ' ' + entry.sanPT + '. ' +
        (entry.computerReason || 'Jogada cirúrgica típica de motor/bot onde opções humanas comuns perdiam vantagem.')
      );
    }

    if (entry.classification === 'acceptable') {
      return (
        actor + ' ' + entry.sanPT + ' — jogada aceitável, mantendo a partida viva.' +
        (bestSan && entry.recommendedMove && entry.recommendedMove.uci !== entry.uci
          ? ' A melhor opção humana era ' + bestSan + (entry.bestMoveWhy ? ': ' + entry.bestMoveWhy : '.')
          : '')
      );
    }

    if (entry.classification === 'good') {
      return (
        actor + ' ' + entry.sanPT + ' — jogada ótima e sólida.' +
        (bestSan && entry.recommendedMove && entry.recommendedMove.uci !== entry.uci
          ? ' Uma opção humana ainda mais precisa era ' + bestSan + (entry.bestMoveWhy ? ': ' + entry.bestMoveWhy : '.')
          : '')
      );
    }

    if (entry.classification === 'forced') {
      return (
        actor + ' ' + entry.sanPT + ' — jogada forçada (única saída segura na posição; não havia como escapar).'
      );
    }

    if (entry.classification === 'book') {
      var expOpName = entry.bookOpeningName || openingInfo.name;
      var expLastNote = entry.isLastBookMove
        ? ' Último lance de livro da partida — a partir daqui começa o meio-jogo fora da teoria.'
        : '';
      return (
        entry.sanPT + ' é um lance de livro. Um lance de abertura convencional' +
        (expOpName ? ' da ' + expOpName : '') + '. ' +
        (entry.bookComment || 'Lance sólido e consolidado pela teoria de aberturas.') +
        expLastNote
      );
    }

    if (entry.classification === 'missed_mate' && entry.missedMate) {
      var mIn = entry.missedMate.mateIn;
      return (
        'Oportunidade perdida! ' + actor + ' ' + entry.sanPT + ', mas havia XEQUE-MATE FORÇADO em ' +
        mIn + ' lance' + (mIn > 1 ? 's' : '') + ' com ' + entry.missedMate.bestMove.sanPT +
        ' (sequência: ' + entry.missedMate.lineSanPT.join(' → ') + ').'
      );
    }

    if (entry.openingDeviation && entry.bookExpected) {
      var devMsg =
        'Desvio da ' + openingInfo.shortName + ': ' + actor.toLowerCase() + ' ' + entry.sanPT +
        ', mas seguindo sua abertura o lance teórico recomendado era ' + entry.bookExpected.sanPT +
        ' (' + entry.bookExpected.from + '→' + entry.bookExpected.to + '). ' + entry.bookExpected.reason;
      if (entry.cpLoss >= 150) {
        devMsg += ' Além de sair da teoria, este lance custou cerca de ' + (entry.cpLoss / 100).toFixed(1) + ' pontos de avaliação.';
      }
      return devMsg;
    }

    if (entry.classification === 'blunder') {
      return (
        'Erro grave! ' + actor + ' ' + entry.sanPT + ' e perdeu cerca de ' +
        (entry.cpLoss / 100).toFixed(1) + ' pontos de vantagem.' +
        (bestSan ? ' O que deveria ter feito: jogar ' + bestSan + ' (' + entry.recommendedMove.reason + ').' : '')
      );
    }

    if (entry.classification === 'mistake') {
      return (
        'Erro importante com ' + entry.sanPT + ' (perda de ' + (entry.cpLoss / 100).toFixed(1) + ' pts).' +
        (bestSan ? ' Melhor opção: ' + bestSan + ' — ' + entry.recommendedMove.reason : '')
      );
    }

    if (entry.classification === 'inaccuracy') {
      return (
        'Pequena imprecisão com ' + entry.sanPT + '.' +
        (bestSan ? ' Uma escolha mais precisa era ' + bestSan + ' (' + entry.recommendedMove.reason + ').' : '')
      );
    }

    if (entry.classification === 'best') {
      return actor + ' ' + entry.sanPT + ' — excelente decisão! Lance mais forte na posição.';
    }

    return actor + ' ' + entry.sanPT + ' — lance sólido que mantém a posição equilibrada.';
  }

  /**
   * Executa revisão completa da partida de forma assíncrona (em blocos) para manter a UI fluida.
   * Retorna objeto controlador { cancel() }.
   */
  function analyzeGameAsync(gameInput, engine, options, onProgress, onComplete, onError) {
    options = options || {};
    var pgnText = typeof gameInput === 'string' ? gameInput : (gameInput && gameInput.pgn);
    var parsed = parsePgn(pgnText);

    if (parsed.error) {
      if (onError) onError(parsed.error);
      return { cancel: function () {} };
    }

    var moves = parsed.moves;
    var headers = parsed.headers;
    var gameMeta = typeof gameInput === 'object' ? gameInput : null;
    var fallbackUser = (global.ChessComSync && typeof global.ChessComSync.getUsername === 'function')
      ? global.ChessComSync.getUsername()
      : 'miguelmendessi';
    var userColor = inferUserColor(headers, gameMeta, options.username || fallbackUser, options.perspective);
    var userResult = inferUserResult(headers, gameMeta, userColor);
    var openingInfo = detectOpeningForGame(moves, headers, engine, options.compareOpeningId);

    var rawGameUserElo = userColor === 'w' ? parseInt(headers.WhiteElo, 10) : parseInt(headers.BlackElo, 10);
    if (!rawGameUserElo && gameMeta && typeof gameMeta.userElo === 'number') {
      rawGameUserElo = gameMeta.userElo;
    }
    var userGameElo = (rawGameUserElo && !isNaN(rawGameUserElo) && rawGameUserElo >= 200)
      ? rawGameUserElo
      : (engine && typeof engine.getUserRating === 'function' ? engine.getUserRating() : 800);

    var engineProfile = (engine && typeof engine.getAnalysisEngine === 'function')
      ? engine.getAnalysisEngine(options.engineId)
      : {
          id: 'stockfish-19-lite',
          name: 'Stockfish 19 Lite',
          shortName: 'SF 19 Lite',
          useCloud: false,
          cloudDepth: 12,
          fastDepth: 4,
          reviewMaxMs: 42
        };

    var cloudEnabled = !!(engineProfile.useCloud && engine && typeof engine.evaluateCloudStockfishAsync === 'function');
    var cloudTimeoutMs = engineProfile.id === 'stockfish-19' ? 3200 : 2400;
    var consecutiveCloudFails = 0;
    var cloudHits = 0;
    var localHits = 0;
    var cloudEvalByPly = {};
    var activeAbortControllers = [];

    var cancelled = false;
    var analyzedMoves = [];
    var evalSeries = [20]; // Avaliação inicial aproximada (+0.20 Brancas)
    var missedMates = [];
    var brilliantMoves = [];
    var firstOpeningDeviation = null;
    var bookMovesFollowed = 0;
    var stillInBookPrefix = true;
    var lastBookEntry = null;
    var isManualOpeningCompare = !!(options.compareOpeningId && options.compareOpeningId !== 'auto');
    var userCastledPly = null;

    var idx = 0;
    var cachedEvalByPly = {}; // Reaproveita avaliação de fenAfter[i] como fenBefore[i+1] (2x mais rápido!)
    cachedEvalByPly[0] = { evalWhiteCp: 20, bestMove: null, mateInfo: null };

    function getEngineStatusMeta() {
      var mode;
      var depthLabel;
      if (cloudHits > 0 && localHits > 0) {
        mode = 'hibrido';
        depthLabel = 'Prof. ' + (engineProfile.cloudDepth || 12) + ' / ' + (engineProfile.fastDepth || 4);
      } else if (cloudHits > 0 || (cloudEnabled && idx === 0)) {
        mode = 'nuvem';
        depthLabel = 'Prof. ' + (engineProfile.cloudDepth || 12);
      } else {
        mode = 'local';
        depthLabel = 'Prof. ' + (engineProfile.fastDepth || 4);
      }
      return {
        id: engineProfile.id,
        name: engineProfile.name,
        shortName: engineProfile.shortName || engineProfile.name,
        mode: mode,
        depthLabel: depthLabel,
        cloudHits: cloudHits,
        localHits: localHits,
        description: engineProfile.description || ''
      };
    }

    function prefetchCloudBatch(plyFenPairs, doneCb) {
      if (!cloudEnabled || cancelled || !plyFenPairs.length) {
        doneCb();
        return;
      }

      var pending = [];
      var seen = {};
      for (var p = 0; p < plyFenPairs.length; p++) {
        var item = plyFenPairs[p];
        if (!item || seen[item.ply] || cachedEvalByPly[item.ply] || cloudEvalByPly[item.ply]) continue;
        seen[item.ply] = true;
        pending.push(item);
      }
      if (!pending.length) {
        doneCb();
        return;
      }

      var promises = pending.map(function (item) {
        var ctrl = typeof global.AbortController === 'function' ? new global.AbortController() : null;
        if (ctrl) activeAbortControllers.push(ctrl);

        return engine.evaluateCloudStockfishAsync(item.fen, engineProfile, cloudTimeoutMs, ctrl ? ctrl.signal : null)
          .then(function (cloudRes) {
            if (ctrl) {
              var ci = activeAbortControllers.indexOf(ctrl);
              if (ci !== -1) activeAbortControllers.splice(ci, 1);
            }
            if (cancelled) return;
            if (cloudRes) {
              cloudEvalByPly[item.ply] = cloudRes;
              consecutiveCloudFails = 0;
              cloudHits++;
            } else {
              consecutiveCloudFails++;
              if (consecutiveCloudFails >= 3) {
                cloudEnabled = false;
              }
            }
          })
          .catch(function () {
            if (ctrl) {
              var ci = activeAbortControllers.indexOf(ctrl);
              if (ci !== -1) activeAbortControllers.splice(ci, 1);
            }
            consecutiveCloudFails++;
            if (consecutiveCloudFails >= 3) {
              cloudEnabled = false;
            }
          });
      });

      Promise.all(promises).then(function () {
        if (!cancelled) doneCb();
      });
    }

    function evalFenCached(plyKey, fen, isUserTurn, allowMate3) {
      if (cachedEvalByPly[plyKey]) {
        return cachedEvalByPly[plyKey];
      }
      var cloudRes = cloudEvalByPly[plyKey] || null;
      var simTmp = new global.Chess(fen);
      var maxMate = 1;
      if (plyKey >= 6) {
        maxMate = 2;
        if (allowMate3 && isUserTurn) {
          var mvList = simTmp.moves();
          var hasCheck = false;
          for (var c = 0; c < mvList.length; c++) {
            if (mvList[c].indexOf('+') !== -1 || mvList[c].indexOf('#') !== -1) {
              hasCheck = true;
              break;
            }
          }
          if (hasCheck && mvList.length <= 44) maxMate = 3;
        }
      }

      var res = engine.evaluatePositionQuick(fen, {
        checkMate: !cloudRes || !cloudRes.mateInfo,
        maxMateIn: maxMate,
        userElo: userGameElo,
        engineProfile: engineProfile,
        fastDepth: cloudRes ? 4 : (engineProfile.fastDepth || 4),
        maxTimeMs: cloudRes ? 26 : (engineProfile.reviewMaxMs || 42)
      });

      if (cloudRes) {
        var moverIsWhite = simTmp.turn() === 'w';
        var prevLocalEvalMover = moverIsWhite ? res.evalWhiteCp : -res.evalWhiteCp;
        var cloudEvalMover = moverIsWhite ? cloudRes.evalWhiteCp : -cloudRes.evalWhiteCp;
        res.evalWhiteCp = cloudRes.evalWhiteCp;
        res.engineSource = 'cloud';
        res.cloudDepth = cloudRes.depth;

        if (cloudRes.mateInfo) {
          res.mateInfo = cloudRes.mateInfo;
        }

        if (cloudRes.bestMove) {
          var sameAsLocalBest = !!(res.bestMove && res.bestMove.uci === cloudRes.bestMove.uci);
          if (sameAsLocalBest) {
            res.bestMove = Object.assign({}, res.bestMove, {
              evalCp: cloudRes.evalWhiteCp,
              scoreForMover: cloudEvalMover,
              pvSanPT: cloudRes.bestMove.pvSanPT || res.bestMove.pvSanPT,
              pvUci: cloudRes.bestMove.pvUci || res.bestMove.pvUci,
              source: 'cloud'
            });
          } else {
            // Preserva a melhor alternativa humana local quando Stockfish em nuvem prefere outra linha
            if (res.bestMove && !isComputerOnlyMoveObj(res.bestMove) && !res.humanAlternative) {
              res.humanAlternative = res.bestMove;
            }
            var cloudMoveComp = (typeof engine.evaluateComputerStyleMove === 'function')
              ? engine.evaluateComputerStyleMove(fen, cloudRes.bestMove, cloudEvalMover, cloudEvalMover, res.secondEvalMover, cloudEvalMover, userGameElo)
              : null;
            var cloudMoveTagged = Object.assign({}, cloudRes.bestMove);
            if (cloudMoveComp && cloudMoveComp.isComputerMove) {
              cloudMoveTagged.isComputerOnly = true;
              cloudMoveTagged.isBotMove = true;
              cloudMoveTagged.isRareForHumans = true;
              cloudMoveTagged.tier = 'bot';
              cloudMoveTagged.rareReason = cloudMoveComp.humanNote || '';
              if (!res.botMove) res.botMove = cloudMoveTagged;
              if (!res.humanAlternative && res.bestMove && !isComputerOnlyMoveObj(res.bestMove)) {
                res.humanAlternative = res.bestMove;
              }
            } else {
              res.bestMove = cloudMoveTagged;
            }
          }
        }

        if (typeof res.secondEvalMover === 'number') {
          var evalShift = cloudEvalMover - prevLocalEvalMover;
          res.secondEvalMover = Math.min(cloudEvalMover - 5, Math.round(res.secondEvalMover + evalShift));
        }
      } else {
        localHits++;
      }

      cachedEvalByPly[plyKey] = res;
      return res;
    }

    function processChunk() {
      if (cancelled) return;

      var chunkSize = cloudEnabled ? 2 : ((engineProfile.fastDepth || 4) >= 6 ? 2 : 3);
      var chunkEnd = Math.min(idx + chunkSize, moves.length);

      if (cloudEnabled) {
        var prefetchList = [];
        for (var pi = idx; pi < chunkEnd; pi++) {
          var pm = moves[pi];
          // Pula consultas em nuvem apenas nos primeiros lances de livro óbvios quando ainda no prefixo
          if (stillInBookPrefix && pi < 4) continue;
          prefetchList.push({ ply: pi, fen: pm.fenBefore });
          var simCheck = new global.Chess(pm.fenAfter);
          if (!global.ChessUtils.isCheckmate(simCheck) && !global.ChessUtils.isDraw(simCheck) && !global.ChessUtils.isStalemate(simCheck)) {
            prefetchList.push({ ply: pi + 1, fen: pm.fenAfter });
          }
        }
        if (prefetchList.length > 0) {
          prefetchCloudBatch(prefetchList, function () {
            runSyncChunk(chunkEnd);
          });
          return;
        }
      }

      runSyncChunk(chunkEnd);
    }

    function runSyncChunk(chunkEnd) {
      if (cancelled) return;

      for (; idx < chunkEnd; idx++) {
        var m = moves[idx];
        var isUserMove = m.color === userColor;
        var phase = detectPhase(m.fenBefore, idx);

        if (isUserMove && m.flags && (m.flags.indexOf('k') !== -1 || m.flags.indexOf('q') !== -1) && !userCastledPly) {
          userCastledPly = m.ply;
        }

        // 1. Verifica Livro de Aberturas com o critério contíguo do Chess.com (prefixo contínuo desde o lance 1!)
        var bookNode = openingInfo.openingId ? engine.getBookNode(openingInfo.openingId, m.fenBefore) : null;
        var inBookBefore = !!(bookNode && !bookNode.isEndOfBook && bookNode.best);
        var followedBook = false;
        var bookComment = '';
        var bookOpeningName = openingInfo.name;
        var bookEco = openingInfo.eco || '';
        var bookExpected = inBookBefore ? bookNode.best : null;
        var openingDeviation = false;

        if (stillInBookPrefix && idx < 24) {
          if (inBookBefore) {
            if (bookNode.best.uci === m.uci) {
              followedBook = true;
              bookComment = bookNode.best.reason;
              bookOpeningName = bookNode.variationName || openingInfo.name;
              bookEco = bookNode.eco || openingInfo.eco || '';
            } else {
              for (var a = 0; a < bookNode.alternatives.length; a++) {
                if (bookNode.alternatives[a].uci === m.uci) {
                  followedBook = true;
                  bookComment = bookNode.alternatives[a].reason;
                  bookOpeningName = bookNode.alternatives[a].openingName || openingInfo.name;
                  bookEco = bookNode.alternatives[a].eco || openingInfo.eco || '';
                  break;
                }
              }
            }
          }

          // No modo automático (padrão Chess.com), qualquer lance convencional do livro global no prefixo contínuo conta como Livro!
          if (!followedBook && !isManualOpeningCompare && typeof engine.findGlobalBookMove === 'function') {
            var gBook = engine.findGlobalBookMove(m.fenBefore, m.uci);
            if (gBook) {
              followedBook = true;
              bookComment = gBook.reason || '';
              bookOpeningName = gBook.variationName || gBook.openingName || openingInfo.name;
              bookEco = gBook.eco || openingInfo.eco || '';
            }
          }

          if (followedBook && isUserMove) {
            bookMovesFollowed++;
          } else if (!followedBook) {
            stillInBookPrefix = false;
            if (inBookBefore && isUserMove) {
              openingDeviation = true;
            }
          }
        } else if (inBookBefore && isUserMove && isManualOpeningCompare) {
          openingDeviation = true;
        }

        // 2. Avalia antes e depois com cache entre plies consecutivos
        var evalBeforeObj;
        if (followedBook && idx < 12) {
          var prevCp = (cachedEvalByPly[idx] && cachedEvalByPly[idx].evalWhiteCp) || 20;
          evalBeforeObj = {
            evalWhiteCp: prevCp,
            bestMove: bookExpected,
            mateInfo: null
          };
          cachedEvalByPly[idx] = evalBeforeObj;
        } else {
          evalBeforeObj = evalFenCached(idx, m.fenBefore, isUserMove, true);
        }

        var simAfter = new global.Chess(m.fenAfter);
        var evalAfterWhite;
        var mateAfterForOpponent = null;
        var oppBestReplyAfter = null;
        if (global.ChessUtils.isCheckmate(simAfter)) {
          evalAfterWhite = m.color === 'w' ? 100000 : -100000;
          cachedEvalByPly[idx + 1] = { evalWhiteCp: evalAfterWhite, bestMove: null, mateInfo: null };
        } else if (global.ChessUtils.isDraw(simAfter) || global.ChessUtils.isStalemate(simAfter)) {
          evalAfterWhite = 0;
          cachedEvalByPly[idx + 1] = { evalWhiteCp: 0, bestMove: null, mateInfo: null };
        } else if (followedBook && idx < 12) {
          evalAfterWhite = engine.evaluateStatic(m.fenAfter);
          cachedEvalByPly[idx + 1] = { evalWhiteCp: evalAfterWhite, bestMove: null, mateInfo: null };
        } else {
          var nextIsUser = !isUserMove;
          var afterObj = evalFenCached(idx + 1, m.fenAfter, nextIsUser, true);
          evalAfterWhite = afterObj.evalWhiteCp;
          mateAfterForOpponent = afterObj.mateInfo;
          oppBestReplyAfter = afterObj.bestMove || null;
        }

        // 3. Verifica se perdeu oportunidade de xeque-mate forçado (Mate em 1, 2 ou 3!)
        var missedMate = null;
        if (evalBeforeObj.mateInfo) {
          var mateDist = evalBeforeObj.mateInfo.mateIn;
          var deliveredMate = global.ChessUtils.isCheckmate(simAfter);
          if (!deliveredMate) {
            var keptMate = false;
            if (mateDist >= 2 && evalBeforeObj.mateInfo.move.uci === m.uci) {
              keptMate = true;
            } else if (mateDist >= 2) {
              var signExpected = m.color === 'w' ? 1 : -1;
              if (evalAfterWhite * signExpected >= 90000) {
                keptMate = true;
              }
            }
            if (!keptMate) {
              var guideSteps = buildMissedMateGuideSteps(m.fenBefore, evalBeforeObj.mateInfo, m.color);
              missedMate = {
                ply: m.ply,
                moveNumber: m.moveNumber,
                color: m.color,
                mateIn: mateDist,
                playedSanPT: m.sanPT,
                bestMove: evalBeforeObj.mateInfo.move,
                lineSanPT: guideSteps.length ? guideSteps.map(function (gs) { return gs.sanPT; }) : evalBeforeObj.mateInfo.lineSanPT,
                lineUci: guideSteps.length ? guideSteps.map(function (gs) { return gs.uci; }) : (evalBeforeObj.mateInfo.lineUci || [evalBeforeObj.mateInfo.move.uci]),
                steps: guideSteps
              };
              if (isUserMove) {
                missedMates.push(missedMate);
              }
            }
          }
        }

        // 4. Calcula perda em centipeões (cpLoss) da perspectiva de quem jogou
        var evalBeforeMover = m.color === 'w' ? evalBeforeObj.evalWhiteCp : -evalBeforeObj.evalWhiteCp;
        var evalAfterMover = m.color === 'w' ? evalAfterWhite : -evalAfterWhite;

        // Normaliza pontuações extremas de mate para cálculo de perda
        var normBefore = Math.max(-1000, Math.min(1000, evalBeforeMover));
        var normAfter = Math.max(-1000, Math.min(1000, evalAfterMover));
        var cpLoss = Math.max(0, Math.round(normBefore - normAfter));

        // Se o jogador permitiu mate forçado do adversário quando antes não levava mate -> blunder!
        var allowedMate = mateAfterForOpponent && evalBeforeMover > -80000;
        if (allowedMate) {
          cpLoss = Math.max(cpLoss, 600);
        }

        // 5. Classifica o lance (Critérios oficiais Chess.com: Brilhante HUMANO !!, Grande Jogada !, Melhor, Ótima, Aceitável, Imprecisão, Erro, Grave!)
        var brilliantInfo = null;
        if (!followedBook && !missedMate && !allowedMate && cpLoss <= 25) {
          brilliantInfo = engine.detectBrilliantMove(
            m.fenBefore,
            m,
            evalAfterMover,
            cpLoss,
            evalBeforeObj.mateInfo,
            {
              evalBeforeMover: evalBeforeMover,
              secondEvalMover: evalBeforeObj.secondEvalMover,
              userElo: userGameElo,
              requireHuman: true
            }
          );
        }

        var isTopEngine = !!(
          (evalBeforeObj.bestMove && evalBeforeObj.bestMove.uci === m.uci) ||
          (evalBeforeObj.botMove && evalBeforeObj.botMove.uci === m.uci)
        );
        var isForcedMove = !!(evalBeforeObj.isForced && isTopEngine && cpLoss <= 25);
        var compStyleInfo = (!isForcedMove && isTopEngine && !followedBook && idx >= 10 && cpLoss <= 14 && typeof engine.evaluateComputerStyleMove === 'function')
          ? engine.evaluateComputerStyleMove(m.fenBefore, m, evalBeforeMover, evalBeforeMover, evalBeforeObj.secondEvalMover, evalAfterMover, userGameElo)
          : null;
        var isComputerStyle = !!(compStyleInfo && compStyleInfo.isComputerMove);

        var moveAccObj = computeMoveAccuracy(evalBeforeMover, evalAfterMover, {
          isBook: followedBook,
          isForced: isForcedMove,
          isTopEngine: isTopEngine,
          missedMate: !!missedMate,
          allowedMate: !!allowedMate,
          cpLoss: cpLoss
        });

        // Grande Jogada (!) no estilo Chess.com: único lance bom em posição crítica (2ª opção perde >= 15% Win%)!
        var secondWinPct = typeof evalBeforeObj.secondEvalMover === 'number'
          ? cpToWinPercent(evalBeforeObj.secondEvalMover)
          : null;
        var isGreatMove = !!(
          !isForcedMove &&
          !followedBook &&
          !missedMate &&
          !allowedMate &&
          !(brilliantInfo && brilliantInfo.isBrilliant) &&
          !isComputerStyle &&
          idx >= 8 &&
          (isTopEngine || moveAccObj.epLoss <= 0.01) &&
          secondWinPct !== null &&
          (moveAccObj.winBefore - secondWinPct) >= 15 &&
          moveAccObj.winAfter >= 42
        );

        var classification;
        if (isForcedMove) {
          classification = 'forced';
          cpLoss = 0;
        } else if (brilliantInfo && brilliantInfo.isBrilliant) {
          classification = 'brilliant';
          brilliantMoves.push({
            ply: m.ply,
            moveNumber: m.moveNumber,
            color: m.color,
            isUserMove: isUserMove,
            sanPT: m.sanPT,
            from: m.from,
            to: m.to,
            uci: m.uci,
            reason: brilliantInfo.reason
          });
        } else if (followedBook) {
          classification = 'book';
          cpLoss = Math.min(cpLoss, 15);
        } else if (missedMate) {
          classification = 'missed_mate';
          cpLoss = Math.max(cpLoss, 320);
        } else if (isComputerStyle && !allowedMate && moveAccObj.epLoss <= 0.02) {
          classification = 'computer';
        } else {
          classification = classifyByExpectedPoints(moveAccObj.epLoss, cpLoss, {
            allowedMate: allowedMate,
            isTopEngine: isTopEngine,
            isGreat: isGreatMove
          });
        }

        // Define qual lance HUMANO mostrar como recomendação (Mate > Teoria da abertura > Melhor lance humano, nunca de computador/bot)
        var recommendedMove = null;
        if (missedMate) {
          recommendedMove = {
            uci: missedMate.bestMove.uci,
            from: missedMate.bestMove.from,
            to: missedMate.bestMove.to,
            san: missedMate.bestMove.san,
            sanPT: missedMate.bestMove.sanPT,
            tier: 'best',
            isBotMove: false,
            isComputerOnly: false,
            isRareForHumans: false,
            reason: 'Xeque-mate forçado em ' + missedMate.mateIn + ' (' + missedMate.lineSanPT.join(' → ') + ')!'
          };
        } else if (openingDeviation && bookExpected) {
          recommendedMove = sanitizeHumanRecommendedMove(bookExpected);
        } else if (evalBeforeObj.bestMove && !isComputerOnlyMoveObj(evalBeforeObj.bestMove)) {
          recommendedMove = sanitizeHumanRecommendedMove(evalBeforeObj.bestMove);
        } else if (evalBeforeObj.humanAlternative && !isComputerOnlyMoveObj(evalBeforeObj.humanAlternative)) {
          recommendedMove = sanitizeHumanRecommendedMove(evalBeforeObj.humanAlternative);
        }

        var entry = {
          ply: m.ply,
          moveNumber: m.moveNumber,
          color: m.color,
          isUserMove: isUserMove,
          phase: phase,
          from: m.from,
          to: m.to,
          uci: m.uci,
          san: m.san,
          sanPT: m.sanPT,
          promotion: m.promotion,
          flags: m.flags,
          piece: m.piece,
          captured: m.captured,
          fenBefore: m.fenBefore,
          fenAfter: m.fenAfter,
          evalBeforeWhite: evalBeforeObj.evalWhiteCp,
          evalAfterWhite: evalAfterWhite,
          evalBeforeMover: evalBeforeMover,
          evalAfterMover: evalAfterMover,
          cpLoss: cpLoss,
          moveAccuracy: moveAccObj.accuracy,
          winBefore: moveAccObj.winBefore,
          winAfter: moveAccObj.winAfter,
          epLoss: moveAccObj.epLoss,
          classification: classification,
          followedBook: followedBook,
          isLastBookMove: false,
          openingDeviation: openingDeviation,
          bookExpected: bookExpected,
          bookComment: bookComment,
          bookOpeningName: bookOpeningName,
          bookEco: bookEco,
          recommendedMove: recommendedMove,
          humanAlternative: (evalBeforeObj.humanAlternative && (!recommendedMove || evalBeforeObj.humanAlternative.uci !== recommendedMove.uci))
            ? evalBeforeObj.humanAlternative
            : null,
          botMove: evalBeforeObj.botMove || null,
          isForced: isForcedMove,
          forcedReason: evalBeforeObj.forcedReason || '',
          missedMate: missedMate,
          allowedMate: allowedMate,
          isBrilliant: !!(brilliantInfo && brilliantInfo.isBrilliant),
          brilliantReason: brilliantInfo ? brilliantInfo.reason : '',
          isComputerMove: isComputerStyle,
          computerIntensity: compStyleInfo ? compStyleInfo.intensity : null,
          computerReason: compStyleInfo ? compStyleInfo.humanNote : ''
        };

        var diag = buildMoveDiagnosis(entry, openingInfo, isUserMove, oppBestReplyAfter, mateAfterForOpponent);
        entry.whyText = diag.whyText;
        entry.bestMoveWhy = diag.bestWhy;
        if (entry.recommendedMove && diag.bestWhy) {
          entry.recommendedMove.reason = diag.bestWhy;
        }
        entry.oppRefutation = diag.oppRefutation;
        entry.explanation = diag.whyText || buildMoveExplanation(entry, openingInfo, isUserMove);

        if (openingDeviation && !firstOpeningDeviation) {
          firstOpeningDeviation = entry;
        }

        if (entry.classification === 'book') {
          lastBookEntry = entry;
        }
        analyzedMoves.push(entry);
        evalSeries.push(evalAfterWhite);
      }

      if (onProgress) {
        onProgress(idx, moves.length, getEngineStatusMeta());
      }

      if (idx < moves.length) {
        setTimeout(processChunk, 0);
      } else {
        if (lastBookEntry) {
          lastBookEntry.isLastBookMove = true;
          var finalBookNote = ' Este é o último lance de livro da partida — a partir daqui começa a batalha independente no meio-jogo.';
          if (lastBookEntry.whyText && lastBookEntry.whyText.indexOf('último lance de livro') === -1) {
            lastBookEntry.whyText += finalBookNote;
          }
          if (lastBookEntry.explanation && lastBookEntry.explanation.indexOf('último lance de livro') === -1) {
            lastBookEntry.explanation += finalBookNote;
          }
        }
        var report = finalizeReport({
          headers: headers,
          gameMeta: gameMeta,
          userColor: userColor,
          userResult: userResult,
          openingInfo: openingInfo,
          analyzedMoves: analyzedMoves,
          evalSeries: evalSeries,
          missedMates: missedMates,
          brilliantMoves: brilliantMoves,
          firstOpeningDeviation: firstOpeningDeviation,
          bookMovesFollowed: bookMovesFollowed,
          userCastledPly: userCastledPly,
          engineMeta: getEngineStatusMeta()
        });
        if (onComplete) onComplete(report);
      }
    }

    setTimeout(processChunk, 10);

    return {
      cancel: function () {
        cancelled = true;
        for (var ac = 0; ac < activeAbortControllers.length; ac++) {
          try { activeAbortControllers[ac].abort(); } catch (e) {}
        }
        activeAbortControllers = [];
      }
    };
  }

  function finalizeReport(ctx) {
    var moves = ctx.analyzedMoves;
    var userColor = ctx.userColor;

    var userCounts = { brilliant: 0, great: 0, computer: 0, forced: 0, book: 0, best: 0, good: 0, acceptable: 0, inaccuracy: 0, mistake: 0, blunder: 0, missed_mate: 0 };
    var userAccRecords = [];
    var oppAccRecords = [];

    function makePhaseBucket(label) {
      return {
        label: label,
        moveCount: 0,
        totalCpLoss: 0,
        accRecords: [],
        accuracy: null,
        inaccuracies: 0,
        mistakes: 0,
        blunders: 0,
        missedMates: 0,
        book: 0
      };
    }

    var phases = {
      opening: makePhaseBucket('Início de Jogo (Abertura)'),
      middlegame: makePhaseBucket('Meio-Jogo'),
      endgame: makePhaseBucket('Final de Jogo')
    };

    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      var accRec = {
        accuracy: typeof m.moveAccuracy === 'number' ? m.moveAccuracy : accuracyFromAvgCpLoss(m.cpLoss),
        winBefore: typeof m.winBefore === 'number' ? m.winBefore : 50,
        isBook: m.classification === 'book',
        isForced: m.classification === 'forced'
      };
      var sideArr = m.isUserMove ? userAccRecords : oppAccRecords;
      var overallBefore = sideArr.length ? computeCaps2Accuracy(sideArr) : null;

      if (m.isUserMove) {
        userCounts[m.classification] = (userCounts[m.classification] || 0) + 1;
        userAccRecords.push(accRec);

        var bucket = phases[m.phase];
        bucket.moveCount++;
        bucket.totalCpLoss += m.cpLoss;
        bucket.accRecords.push(accRec);
        if (m.classification === 'book') bucket.book++;
        if (m.classification === 'inaccuracy') bucket.inaccuracies++;
        if (m.classification === 'mistake') bucket.mistakes++;
        if (m.classification === 'blunder') bucket.blunders++;
        if (m.classification === 'missed_mate') bucket.missedMates++;
      } else {
        oppAccRecords.push(accRec);
      }

      var overallAfter = computeCaps2Accuracy(sideArr);
      m.overallAccBefore = overallBefore;
      m.overallAccAfter = overallAfter;
      m.overallAccDelta = overallBefore !== null
        ? Number((overallAfter - overallBefore).toFixed(1))
        : Number((accRec.accuracy - 100).toFixed(1));

      // Calcula exatamente quanta precisão geral o jogador teria ganho/mantido se jogasse a melhor jogada humana!
      if (m.recommendedMove && m.recommendedMove.uci !== m.uci) {
        var hypArr = sideArr.slice(0, sideArr.length - 1).concat([{
          accuracy: 100,
          winBefore: accRec.winBefore,
          isBook: false,
          isForced: false
        }]);
        var accIfBest = computeCaps2Accuracy(hypArr);
        m.overallAccIfBest = accIfBest;
        m.bestAccGainVsPlayed = Number((accIfBest - overallAfter).toFixed(1));
        m.bestDeltaFromBefore = overallBefore !== null
          ? Number((accIfBest - overallBefore).toFixed(1))
          : 0;
      } else {
        m.overallAccIfBest = overallAfter;
        m.bestAccGainVsPlayed = 0;
        m.bestDeltaFromBefore = m.overallAccDelta;
      }
    }

    ['opening', 'middlegame', 'endgame'].forEach(function (pk) {
      var b = phases[pk];
      if (b.moveCount > 0) {
        b.avgCpLoss = Math.round(b.totalCpLoss / b.moveCount);
        b.accuracy = computeCaps2Accuracy(b.accRecords);
      }
    });

    var userAccuracy = userAccRecords.length > 0 ? computeCaps2Accuracy(userAccRecords) : 0;
    var opponentAccuracy = oppAccRecords.length > 0 ? computeCaps2Accuracy(oppAccRecords) : 0;

    // --- Detector de Ponto de Virada ("Em qual lance você começou a perder") ---
    var turningPoint = null;
    var biggestSwingEntry = null;
    var biggestDrop = 0;

    for (var j = 0; j < moves.length; j++) {
      var mv = moves[j];
      if (!mv.isUserMove) continue;

      var uBefore = userColor === 'w' ? mv.evalBeforeWhite : -mv.evalBeforeWhite;
      var uAfter = userColor === 'w' ? mv.evalAfterWhite : -mv.evalAfterWhite;
      var clampBefore = Math.max(-1000, Math.min(1000, uBefore));
      var clampAfter = Math.max(-1000, Math.min(1000, uAfter));
      var drop = clampBefore - clampAfter;

      if (drop > biggestDrop && mv.cpLoss >= 120) {
        biggestDrop = drop;
        biggestSwingEntry = mv;
      }

      // Primeiro colapso decisivo para zona perdedora (<= -2.0 peões)
      if (!turningPoint && clampBefore >= -120 && clampAfter <= -200 && mv.cpLoss >= 140) {
        turningPoint = mv;
      }
    }

    if (!turningPoint && biggestSwingEntry && biggestDrop >= 160) {
      turningPoint = biggestSwingEntry;
    }

    var turningPointSummary = null;
    if (turningPoint) {
      var phasePt = phases[turningPoint.phase].label;
      var uBeforeTp = userColor === 'w' ? turningPoint.evalBeforeWhite : -turningPoint.evalBeforeWhite;
      var uAfterTp = userColor === 'w' ? turningPoint.evalAfterWhite : -turningPoint.evalAfterWhite;
      var moveLabelTp = turningPoint.moveNumber + (turningPoint.color === 'w' ? '. ' : '... ') + turningPoint.sanPT;
      turningPointSummary = {
        ply: turningPoint.ply,
        moveNumber: turningPoint.moveNumber,
        moveLabel: moveLabelTp,
        phase: turningPoint.phase,
        phaseLabel: phasePt,
        evalBefore: formatEvalLabel(uBeforeTp),
        evalAfter: formatEvalLabel(uAfterTp),
        bestSanPT: turningPoint.recommendedMove ? turningPoint.recommendedMove.sanPT : null,
        headline: ctx.userResult === 'loss'
          ? 'Você começou a perder no lance ' + moveLabelTp + ' (' + phasePt + ')'
          : 'Momento mais crítico: lance ' + moveLabelTp + ' (' + phasePt + ')',
        detail: turningPoint.explanation
      };
    }

    // --- Identifica fase mais fraca (Início, Meio ou Final) ---
    var weakestPhaseKey = null;
    var weakestScore = Infinity;
    ['opening', 'middlegame', 'endgame'].forEach(function (pk) {
      var b = phases[pk];
      if (b.moveCount < 2) return;
      // Penaliza extra por blunders e mates perdidos para destacar a prioridade real
      var penalty = (b.blunders * 14) + (b.missedMates * 16) + (b.mistakes * 6);
      var effectiveScore = b.accuracy - penalty;
      if (effectiveScore < weakestScore) {
        weakestScore = effectiveScore;
        weakestPhaseKey = pk;
      }
    });

    if (!weakestPhaseKey) {
      weakestPhaseKey = phases.middlegame.moveCount > 0 ? 'middlegame' : 'opening';
    }

    // --- Dicas Personalizadas em Português ---
    var tips = [];

    // 1. Prioridade de fase (Início / Meio / Final)
    var wp = phases[weakestPhaseKey];
    if (weakestPhaseKey === 'opening') {
      tips.push({
        tag: 'Prioridade: Início de Jogo',
        severity: 'high',
        text:
          'Sua menor precisão foi na Abertura (' + wp.accuracy + '%). Foque em dominar os 6 a 8 primeiros lances da ' +
          ctx.openingInfo.name + ', desenvolvendo cavalos e bispos antes de mover a mesma peça duas vezes.'
      });
    } else if (weakestPhaseKey === 'middlegame') {
      tips.push({
        tag: 'Prioridade: Meio-Jogo',
        severity: 'high',
        text:
          'O Meio-Jogo foi sua fase mais vulnerável (' + wp.accuracy + '% de precisão, ' +
          (wp.blunders + wp.mistakes) + ' erro(s) importante(s)). Antes de cada lance, cheque: 1) peças soltas sem defesa, 2) xeques e capturas do adversário.'
      });
    } else {
      tips.push({
        tag: 'Prioridade: Final de Jogo',
        severity: 'high',
        text:
          'Você perdeu pontos preciosos no Final de Jogo (' + wp.accuracy + '%). Em finais, ative o rei rapidamente para o centro, apoie peões passados e coloque torres atrás dos peões passados.'
      });
    }

    // 2. Dica específica de abertura / desvio teórico
    if (ctx.firstOpeningDeviation && ctx.firstOpeningDeviation.bookExpected) {
      var dev = ctx.firstOpeningDeviation;
      var devMoveStr = dev.moveNumber + (dev.color === 'w' ? '. ' : '... ') + dev.sanPT;
      tips.push({
        tag: 'Abertura (' + ctx.openingInfo.shortName + ')',
        severity: 'medium',
        text:
          'No lance ' + devMoveStr + ' você saiu da teoria da ' + ctx.openingInfo.name +
          '. O lance recomendado era ' + dev.bookExpected.sanPT + '. Use o modo "Treinar do lance 1" para fixar essa linha!'
      });
    } else if (ctx.bookMovesFollowed >= 4) {
      tips.push({
        tag: 'Ponto Forte: Abertura',
        severity: 'positive',
        text:
          'Muito bem no início! Você seguiu ' + ctx.bookMovesFollowed +
          ' lance(s) teóricos sólidos da ' + ctx.openingInfo.name + '.'
      });
    }

    // 3. Oportunidades de Xeque-Mate perdidas
    if (ctx.missedMates.length > 0) {
      var firstM = ctx.missedMates[0];
      tips.push({
        tag: 'Tática: Xeque-Mate Perdido',
        severity: 'high',
        text:
          'Você deixou escapar ' + ctx.missedMates.length + ' oportunidade(s) de xeque-mate forçado! ' +
          'No lance ' + firstM.moveNumber + (firstM.color === 'w' ? '. ' : '... ') +
          ', havia Mate em ' + firstM.mateIn + ' começando com ' + firstM.bestMove.sanPT +
          '. Sempre calcule todos os xeques forçados quando o rei inimigo estiver exposto.'
      });
    }

    // 3.5 Jogadas Brilhantes encontradas no replay
    var userBrilliants = (ctx.brilliantMoves || []).filter(function (b) { return b.isUserMove; });
    if (userBrilliants.length > 0) {
      var fb = userBrilliants[0];
      tips.push({
        tag: 'Destaque: Jogada Brilhante (!!)',
        severity: 'positive',
        text:
          'Espetacular! Você encontrou ' + userBrilliants.length + ' jogada(s) brilhante(s) na partida (ex.: ' +
          fb.moveNumber + (fb.color === 'w' ? '. ' : '... ') + fb.sanPT + '!!). Continue confiando no seu cálculo tático!'
      });
    }

    // 4. Segurança do Rei (Roque)
    if (!ctx.userCastledPly && moves.length >= 20) {
      tips.push({
        tag: 'Segurança do Rei',
        severity: 'medium',
        text:
          'Você não fez o roque durante a partida. Manter o rei no centro após o lance 10 facilita ataques táticos adversários — procure rocar cedo para conectar as torres.'
      });
    } else if (ctx.userCastledPly && ctx.userCastledPly > 22) {
      tips.push({
        tag: 'Segurança do Rei',
        severity: 'medium',
        text:
          'Seu roque veio tarde (lance ' + Math.ceil(ctx.userCastledPly / 2) +
          '). Proteger o rei nos primeiros 8 a 10 lances reduz bastante os riscos no meio-jogo.'
      });
    }

    // 5. Dica geral sobre erros graves ou final não alcançado
    if (userCounts.blunder >= 2) {
      tips.push({
        tag: 'Controle de Erros Graves',
        severity: 'high',
        text:
          'Foram detectados ' + userCounts.blunder + ' erros graves (blunders). Reserve 5 segundos extras após a resposta do oponente para perguntar: "O que esse lance ameaça agora?".'
      });
    } else if (userCounts.blunder === 0 && userCounts.mistake <= 1) {
      tips.push({
        tag: 'Consistência Tática',
        severity: 'positive',
        text:
          'Ótima disciplina tática! Você jogou sem erros graves (0 blunders) e com precisão geral de ' + userAccuracy + '%.'
      });
    }

    if (phases.endgame.moveCount === 0) {
      tips.push({
        tag: 'Final de Jogo',
        severity: 'info',
        text: 'Esta partida terminou antes de chegar ao final. Continue analisando outras partidas para avaliar seu desempenho em finais.'
      });
    }

    var whitePlayer = (ctx.gameMeta && ctx.gameMeta.white && ctx.gameMeta.white.username) || ctx.headers.White || 'Brancas';
    var blackPlayer = (ctx.gameMeta && ctx.gameMeta.black && ctx.gameMeta.black.username) || ctx.headers.Black || 'Pretas';
    var whiteElo = (ctx.gameMeta && ctx.gameMeta.white && ctx.gameMeta.white.rating) || ctx.headers.WhiteElo || '';
    var blackElo = (ctx.gameMeta && ctx.gameMeta.black && ctx.gameMeta.black.rating) || ctx.headers.BlackElo || '';

    var uEloNum = userColor === 'w' ? whiteElo : blackElo;
    var oEloNum = userColor === 'w' ? blackElo : whiteElo;
    var userPerfElo = estimatePerformanceElo(userAccuracy, uEloNum, oEloNum, ctx.userResult);
    var oppResult = ctx.userResult === 'win' ? 'loss' : (ctx.userResult === 'loss' ? 'win' : 'draw');
    var oppPerfElo = estimatePerformanceElo(opponentAccuracy, oEloNum, uEloNum, oppResult);
    var chessComAcc = (ctx.gameMeta && ctx.gameMeta.chessComAcc) ? ctx.gameMeta.chessComAcc : null;

    var engMeta = ctx.engineMeta || {
      id: 'stockfish-19-lite',
      name: 'Stockfish 19 Lite',
      shortName: 'SF 19 Lite',
      mode: 'local',
      depthLabel: 'Prof. 4',
      description: ''
    };

    return {
      headers: ctx.headers,
      whitePlayer: whitePlayer,
      blackPlayer: blackPlayer,
      whiteElo: whiteElo,
      blackElo: blackElo,
      gameUrl: (ctx.gameMeta && ctx.gameMeta.url) || ctx.headers.Link || null,
      userColor: userColor,
      userResult: ctx.userResult,
      userAccuracy: userAccuracy,
      opponentAccuracy: opponentAccuracy,
      userPerfElo: userPerfElo,
      opponentPerfElo: oppPerfElo,
      chessComAcc: chessComAcc,
      engineId: engMeta.id,
      engineName: engMeta.name,
      engineShortName: engMeta.shortName,
      engineMode: engMeta.mode,
      engineDepthLabel: engMeta.depthLabel,
      engineDescription: engMeta.description,
      counts: userCounts,
      phases: phases,
      weakestPhaseKey: weakestPhaseKey,
      weakestPhaseLabel: phases[weakestPhaseKey].label,
      openingInfo: ctx.openingInfo,
      firstOpeningDeviation: ctx.firstOpeningDeviation,
      bookMovesFollowed: ctx.bookMovesFollowed,
      turningPoint: turningPointSummary,
      missedMates: ctx.missedMates,
      brilliantMoves: ctx.brilliantMoves || [],
      tips: tips,
      moves: moves,
      evalSeries: ctx.evalSeries
    };
  }

  // Partida exemplo (com desvio na Italiana, Mate em 1 perdido no lance 8 e ponto de virada) para testar offline
  var SAMPLE_REVIEW_PGN =
    '[Event "Partida Exemplo para Revisão"]\n' +
    '[Site "Estudo Local"]\n' +
    '[Date "2026.12.20"]\n' +
    '[White "miguelmendessi"]\n' +
    '[Black "Adversario_Exemplo"]\n' +
    '[WhiteElo "1250"]\n' +
    '[BlackElo "1240"]\n' +
    '[Result "0-1"]\n' +
    '[ECO "C50"]\n\n' +
    '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. Ng5 Nh6 5. Qh5 O-O 6. d3 d6 7. Bxf7+ Nxf7 8. Nxf7 Rxf7 9. c3 Qf6 10. Be3 Bxe3 11. fxe3 Qf2+ 12. Kd1 Qxg2 13. Re1 Bg4+ 0-1';

  global.GameReviewer = {
    parsePgn: parsePgn,
    cpToWinPercent: cpToWinPercent,
    computeMoveAccuracy: computeMoveAccuracy,
    computeCaps2Accuracy: computeCaps2Accuracy,
    classifyByExpectedPoints: classifyByExpectedPoints,
    estimatePerformanceElo: estimatePerformanceElo,
    formatAccuracyPct: formatAccuracyPct,
    analyzeGameAsync: analyzeGameAsync,
    formatEvalLabel: formatEvalLabel,
    evalToWhitePercent: evalToWhitePercent,
    getClassMeta: getClassMeta,
    prettifyEcoUrl: prettifyEcoUrl,
    translateOpeningNamePT: translateOpeningNamePT,
    SAMPLE_REVIEW_PGN: SAMPLE_REVIEW_PGN
  };
})(window);
