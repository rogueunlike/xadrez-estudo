/**
 * ============================================================================
 * MOTOR DE ANÁLISE DO PERFIL (ÚLTIMOS 25 JOGOS + AFINIDADE COM 6 GMs + ELO)
 * ============================================================================
 * Processa os PGNs reais sincronizados do Chess.com para extrair:
 * - Estatísticas completas por cor, data, abertura e tipo de término
 * - Fundamentos brutos (roque, desenvolvimento, disciplina da dama, cavalos,
 *   ativação de torres, entregas de material)
 * - Perfil de jogabilidade em 6 eixos + afinidade real com 6 Grandes Mestres
 *   (Carlsen, Karpov, Kasparov, Fischer, Tal e Nakamura)
 * - Comparação dinâmica com o GM mais parecido com você ou qualquer outro GM
 * - Plano técnico de evolução de Elo e varredura tática assíncrona 0x88
 */

(function (global) {
  'use strict';

  var PIECE_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  var SOLID_OPENINGS = {
    'caro-kann': 1, 'london-system': 1, 'french-defense': 1, 'petrov-defense': 1,
    'queens-gambit': 1, 'catalan-opening': 1, 'nimzo-indian': 1, 'english-opening': 1
  };
  var SHARP_OPENINGS = {
    'sicilian-defense': 1, 'kings-gambit': 1, 'kings-indian': 1,
    'scandinavian-defense': 1, 'grunfeld-defense': 1, 'pirc-defense': 1, 'italian-game': 1
  };

  // Perfis reais de referência dos 6 Grandes Mestres (vetores 0..100 + benchmarks reais)
  var GM_ARCHETYPES = [
    {
      id: 'gm-karpov',
      name: 'Anatoly Karpov',
      shortName: 'Karpov',
      archetype: 'Posicional, Sólido & Profilático',
      styleSummary: 'Prefere estruturas firmes (como Caro-Kann e Peão da Dama), protege o rei cedo e vence restringindo o contra-jogo rival.',
      vector: { aggression: 42, solidity: 96, precision: 95, endgame: 94, development: 88, speed: 62 },
      benchmarks: { castle: 96, castleMove: 7.4, queenClean: 98, knightCenter: 97, minorDev: 3.6, tacticalClean: 99, rookTime: 96 },
      signatureOpenings: ['caro-kann', 'london-system', 'queens-gambit', 'french-defense', 'petrov-defense']
    },
    {
      id: 'gm-carlsen',
      name: 'Magnus Carlsen',
      shortName: 'Carlsen',
      archetype: 'Universal & Mestre dos Finais',
      styleSummary: 'Combina solidez na abertura com pressão contínua até partidas longas, extraindo vitórias técnicas em finais equilibrados.',
      vector: { aggression: 64, solidity: 92, precision: 98, endgame: 99, development: 92, speed: 84 },
      benchmarks: { castle: 94, castleMove: 7.1, queenClean: 97, knightCenter: 96, minorDev: 3.7, tacticalClean: 99, rookTime: 97 },
      signatureOpenings: ['caro-kann', 'london-system', 'ruy-lopez', 'catalan-opening', 'sicilian-defense']
    },
    {
      id: 'gm-kasparov',
      name: 'Garry Kasparov',
      shortName: 'Kasparov',
      archetype: 'Dinâmico, Central & Agressivo',
      styleSummary: 'Desenvolvimento relâmpago, domínio ativo do centro e ataques diretos ao rei adversário com máxima iniciativa.',
      vector: { aggression: 92, solidity: 78, precision: 94, endgame: 84, development: 98, speed: 78 },
      benchmarks: { castle: 93, castleMove: 6.8, queenClean: 94, knightCenter: 96, minorDev: 3.8, tacticalClean: 98, rookTime: 95 },
      signatureOpenings: ['sicilian-defense', 'kings-indian', 'queens-gambit', 'grunfeld-defense', 'ruy-lopez']
    },
    {
      id: 'gm-fischer',
      name: 'Bobby Fischer',
      shortName: 'Fischer',
      archetype: 'Clássico, Direto & Cirúrgico',
      styleSummary: 'Clareza absoluta de planos, peças hiperativas no centro, precisão tática implacável e repertório afiado de e4.',
      vector: { aggression: 84, solidity: 85, precision: 97, endgame: 93, development: 96, speed: 74 },
      benchmarks: { castle: 95, castleMove: 7.0, queenClean: 96, knightCenter: 97, minorDev: 3.8, tacticalClean: 99, rookTime: 96 },
      signatureOpenings: ['ruy-lopez', 'italian-game', 'sicilian-defense', 'kings-indian', 'kings-gambit']
    },
    {
      id: 'gm-tal',
      name: 'Mikhail Tal',
      shortName: 'M. Tal',
      archetype: 'Tático, Criativo & Atacante',
      styleSummary: 'Busca partidas agudas, lutas abertas, ataques rápidos ao rei e partidas decididas no meio-jogo por golpes táticos.',
      vector: { aggression: 98, solidity: 52, precision: 82, endgame: 70, development: 94, speed: 82 },
      benchmarks: { castle: 86, castleMove: 7.8, queenClean: 86, knightCenter: 92, minorDev: 3.7, tacticalClean: 93, rookTime: 91 },
      signatureOpenings: ['sicilian-defense', 'kings-indian', 'kings-gambit', 'italian-game', 'scandinavian-defense']
    },
    {
      id: 'gm-nakamura',
      name: 'Hikaru Nakamura',
      shortName: 'Hikaru',
      archetype: 'Prático, Rápido & Contra-Atacante',
      styleSummary: 'Excelente controle de relógio, recursos defensivos práticos, contra-ataques afiados e adaptação constante a qualquer abertura.',
      vector: { aggression: 76, solidity: 80, precision: 91, endgame: 86, development: 86, speed: 98 },
      benchmarks: { castle: 91, castleMove: 7.5, queenClean: 92, knightCenter: 94, minorDev: 3.5, tacticalClean: 97, rookTime: 98 },
      signatureOpenings: ['kings-indian', 'sicilian-defense', 'english-opening', 'italian-game', 'pirc-defense']
    }
  ];

  function cleanPgnForChessJs(rawPgn) {
    if (!rawPgn) return '';
    return String(rawPgn)
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\$\d+/g, ' ')
      .replace(/\r\n/g, '\n');
  }

  function formatDateShort(ts) {
    if (!ts) return '-';
    var d = new Date(ts * 1000);
    var dd = String(d.getDate()).padStart(2, '0');
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var yy = String(d.getFullYear()).slice(-2);
    return dd + '/' + mm + '/' + yy;
  }

  function formatDateDayMonth(ts) {
    if (!ts) return '-';
    var d = new Date(ts * 1000);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function countMaterialDiff(chessInstance, forColor) {
    var board = chessInstance.board();
    var w = 0;
    var b = 0;
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var sq = board[r][c];
        if (!sq || sq.type === 'k') continue;
        if (sq.color === 'w') w += PIECE_VAL[sq.type] || 0;
        else b += PIECE_VAL[sq.type] || 0;
      }
    }
    return forColor === 'w' ? (w - b) : (b - w);
  }

  function analyzeSingleGameFundamentals(game, engine) {
    var sim = new global.Chess();
    var loaded = false;
    try {
      loaded = sim.load_pgn(cleanPgnForChessJs(game.pgn), { sloppy: true });
    } catch (e) {
      loaded = false;
    }

    var moves = loaded ? sim.history({ verbose: true }) : [];
    var userColor = game.userColor === 'b' ? 'b' : 'w';
    var totalFullMoves = Math.ceil(moves.length / 2);

    var replay = new global.Chess();
    var castled = false;
    var castleMoveNo = null;
    var earlyQueen = false;
    var knightOnRim = false;
    var minorMoved = {};
    var centerControl6 = false;
    var rookActive18 = false;
    var bestMatchedOpening = null;
    var materialDropBlunders = 0;

    var rimSquares = userColor === 'w' ? { a3: 1, h3: 1, a4: 1, h4: 1 } : { a6: 1, h6: 1, a5: 1, h5: 1 };
    var centerSquares = { e4: 1, d4: 1, e5: 1, d5: 1 };
    var startMinors = userColor === 'w'
      ? { b1: 1, g1: 1, c1: 1, f1: 1 }
      : { b8: 1, g8: 1, c8: 1, f8: 1 };

    var matSeries = [0];

    for (var i = 0; i < moves.length; i++) {
      var mv = moves[i];
      var moveNo = Math.floor(i / 2) + 1;
      replay.move({ from: mv.from, to: mv.to, promotion: mv.promotion || 'q' });
      var matNow = countMaterialDiff(replay, userColor);
      matSeries.push(matNow);

      if (engine && i < 14) {
        var foundOp = engine.identifyPosition(replay.fen(), null);
        if (foundOp) bestMatchedOpening = foundOp;
      }

      if (mv.color === userColor) {
        if (!castled && mv.flags && (mv.flags.indexOf('k') !== -1 || mv.flags.indexOf('q') !== -1)) {
          castled = true;
          castleMoveNo = moveNo;
          if (moveNo <= 18) rookActive18 = true;
        }
        if (moveNo <= 10 && (mv.piece === 'n' || mv.piece === 'b') && startMinors[mv.from]) {
          minorMoved[mv.from] = true;
        }
        if (moveNo <= 5 && mv.piece === 'q' && !mv.captured) {
          earlyQueen = true;
        }
        if (moveNo <= 12 && mv.piece === 'n' && rimSquares[mv.to] && !mv.captured) {
          knightOnRim = true;
        }
        if (moveNo <= 6 && centerSquares[mv.to]) {
          centerControl6 = true;
        }
        if (moveNo <= 18 && mv.piece === 'r') {
          rookActive18 = true;
        }
      }
    }

    for (var p = 0; p < moves.length - 1; p++) {
      if (moves[p].color !== userColor) continue;
      var beforeMyMove = matSeries[p];
      var afterOppReply = matSeries[p + 2];
      var afterRecovery = matSeries[Math.min(matSeries.length - 1, p + 4)];
      if (typeof afterOppReply === 'number' && (beforeMyMove - afterOppReply) >= 3 && (beforeMyMove - afterRecovery) >= 2) {
        materialDropBlunders++;
        p += 2;
      }
    }

    var minorDev10 = Object.keys(minorMoved).length;
    var rawEcoName = (game.ecoName && game.ecoName.length > 2) ? game.ecoName : '';
    if (rawEcoName && global.GameReviewer && typeof global.GameReviewer.translateOpeningNamePT === 'function') {
      rawEcoName = global.GameReviewer.translateOpeningNamePT(rawEcoName);
    }
    var openingName = (bestMatchedOpening && bestMatchedOpening.name) ||
      rawEcoName ||
      (game.ecoCode ? 'Abertura ECO ' + game.ecoCode : 'Abertura Irregular');

    var shortOpeningLabel = openingName
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/\s*:\s*.*$/, '')
      .replace(/\s+Variante.*$/i, '')
      .trim();
    if (bestMatchedOpening && engine) {
      var opObj = engine.getOpening(bestMatchedOpening.openingId);
      if (opObj) shortOpeningLabel = opObj.name;
    }

    var isTimeoutLoss = game.outcome === 'loss' && /tempo/i.test(game.endReason || '');
    var isMateLoss = game.outcome === 'loss' && /mate/i.test(game.endReason || '');
    var isResignLoss = game.outcome === 'loss' && /abandono|desist/i.test(game.endReason || '');
    var isMateWin = game.outcome === 'win' && /mate/i.test(game.endReason || '');

    return {
      id: game.id,
      url: game.url,
      endTime: game.endTime || 0,
      dateLabel: formatDateShort(game.endTime),
      dayMonth: formatDateDayMonth(game.endTime),
      timeClass: game.timeClass || 'rapid',
      timeLabel: game.timeLabel || 'Rápidas',
      userColor: userColor,
      userRating: Number(game.userRating) || 0,
      opponentName: game.opponentName || 'Oponente',
      opponentRating: Number(game.opponentRating) || 0,
      outcome: game.outcome,
      endReason: game.endReason || '',
      isTimeoutLoss: isTimeoutLoss,
      isMateLoss: isMateLoss,
      isResignLoss: isResignLoss,
      isMateWin: isMateWin,
      totalMoves: totalFullMoves,
      openingId: bestMatchedOpening ? bestMatchedOpening.openingId : null,
      openingName: shortOpeningLabel || openingName,
      ecoCode: (bestMatchedOpening && bestMatchedOpening.eco) || game.ecoCode || '',
      castled: castled,
      castleMoveNo: castleMoveNo,
      earlyQueen: earlyQueen,
      knightOnRim: knightOnRim,
      minorDev10: minorDev10,
      centerControl6: centerControl6,
      rookActive18: rookActive18,
      materialDropBlunders: materialDropBlunders
    };
  }

  function detectPrimaryElo(stats, analyzedGames) {
    if (stats) {
      var modes = [
        { key: 'chess_rapid', label: 'Rápidas' },
        { key: 'chess_blitz', label: 'Blitz' },
        { key: 'chess_bullet', label: 'Bullet' }
      ];
      for (var i = 0; i < modes.length; i++) {
        var c = stats[modes[i].key];
        if (c && c.last && typeof c.last.rating === 'number') {
          return { elo: c.last.rating, best: (c.best && c.best.rating) || c.last.rating, modeLabel: modes[i].label };
        }
      }
    }
    for (var j = 0; j < analyzedGames.length; j++) {
      if (analyzedGames[j].userRating > 0) {
        return { elo: analyzedGames[j].userRating, best: analyzedGames[j].userRating, modeLabel: analyzedGames[j].timeLabel };
      }
    }
    return { elo: 650, best: 650, modeLabel: 'Estimado' };
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }

  function computeUserStyleVector(analyzed, fundamentals, overview) {
    var total = Math.max(1, analyzed.length);
    var solidCount = 0;
    var sharpCount = 0;
    var shortDecisive = 0;
    var mateWins = 0;
    var fastTimeGames = 0;

    for (var i = 0; i < analyzed.length; i++) {
      var g = analyzed[i];
      if (g.openingId && SOLID_OPENINGS[g.openingId]) solidCount++;
      if (g.openingId && SHARP_OPENINGS[g.openingId]) sharpCount++;
      if (g.outcome !== 'draw' && g.totalMoves > 0 && g.totalMoves <= 26) shortDecisive++;
      if (g.isMateWin) mateWins++;
      if (g.timeClass === 'blitz' || g.timeClass === 'bullet') fastTimeGames++;
    }

    var sharpShare = (sharpCount / total) * 100;
    var solidShare = (solidCount / total) * 100;
    var shortShare = (shortDecisive / total) * 100;
    var mateWinShare = overview.wins > 0 ? (mateWins / overview.wins) * 100 : 30;
    var fastShare = (fastTimeGames / total) * 100;

    var aggression = clamp(
      32 + sharpShare * 0.45 + shortShare * 0.35 + fundamentals.earlyQueenPct * 0.35 + mateWinShare * 0.22 - solidShare * 0.2,
      15, 96
    );
    var solidity = clamp(
      fundamentals.castleRatePct * 0.45 + fundamentals.noEarlyQueenPct * 0.25 + solidShare * 0.35 + fundamentals.noKnightRimPct * 0.15,
      18, 96
    );
    var precision = clamp(
      fundamentals.cleanTacticalPct * 0.65 + (100 - Math.min(100, fundamentals.tacticalDropsPerGame * 35)) * 0.35,
      20, 96
    );
    var endgame = clamp(
      (fundamentals.endgameGames / total) * 55 + fundamentals.endgameWinPct * 0.55,
      20, 95
    );
    var development = clamp(
      (fundamentals.avgMinorDev10 / 4) * 55 + fundamentals.centerControlPct * 0.25 + fundamentals.rookActivePct * 0.25,
      20, 96
    );
    var speed = clamp(
      fundamentals.noTimeoutLossPct * 0.65 + fastShare * 0.35,
      25, 96
    );

    return {
      aggression: aggression,
      solidity: solidity,
      precision: precision,
      endgame: endgame,
      development: development,
      speed: speed
    };
  }

  function buildComparisonForGm(gm, fundamentals, overview, openingsStats) {
    var b = gm.benchmarks;
    var userDevPct = Math.round((fundamentals.avgMinorDev10 / 4) * 100);
    var gmDevPct = Math.round((b.minorDev / 4) * 100);
    var userRookTime = Math.round((fundamentals.rookActivePct + fundamentals.noTimeoutLossPct) / 2);

    var metrics = [
      {
        id: 'king-safety',
        label: 'Segurança do Rei (Roque)',
        userVal: fundamentals.castleRatePct,
        userText: fundamentals.castleRatePct + '%' + (fundamentals.avgCastleMove ? ' (lance ' + fundamentals.avgCastleMove + ')' : ''),
        gmVal: b.castle,
        gmText: b.castle + '% (lance ' + b.castleMove + ')',
        gap: Math.max(0, b.castle - fundamentals.castleRatePct),
        note: fundamentals.castleRatePct < b.castle - 15
          ? gm.shortName + ' protege o rei cedo quase sempre; jogar sem roque expõe sua posição a ataques diretos.'
          : 'Taxa de roque próxima ao padrão de ' + gm.shortName + '. Mantenha o hábito de rocar até o lance 8.'
      },
      {
        id: 'queen-discipline',
        label: 'Disciplina da Dama na Abertura',
        userVal: fundamentals.noEarlyQueenPct,
        userText: fundamentals.noEarlyQueenPct + '% sem sair cedo',
        gmVal: b.queenClean,
        gmText: b.queenClean + '% sem sair cedo',
        gap: Math.max(0, b.queenClean - fundamentals.noEarlyQueenPct),
        note: fundamentals.earlyQueenPct > 15
          ? 'Você moveu a Dama nos 5 primeiros lances em ' + fundamentals.earlyQueenPct + '% dos jogos. ' + gm.shortName + ' prioriza desenvolver peças menores primeiro.'
          : 'Boa disciplina com a Dama na abertura, evitando perder tempos para ataques adversários.'
      },
      {
        id: 'knight-center',
        label: 'Cavalos no Centro (Evitar lateral)',
        userVal: fundamentals.noKnightRimPct,
        userText: fundamentals.noKnightRimPct + '% no centro',
        gmVal: b.knightCenter,
        gmText: b.knightCenter + '% no centro',
        gap: Math.max(0, b.knightCenter - fundamentals.noKnightRimPct),
        note: fundamentals.knightRimPct > 12
          ? 'Em ' + fundamentals.knightRimPct + '% dos jogos um Cavalo foi parar na borda (a3/h3/a6/h6). ' + gm.shortName + ' centraliza cavalos para controlar mais casas.'
          : 'Bons desenvolvimentos de Cavalo longe das laterais mortas.'
      },
      {
        id: 'minor-dev',
        label: 'Desenvolvimento até o Lance 10',
        userVal: userDevPct,
        userText: fundamentals.avgMinorDev10 + ' / 4 peças menores',
        gmVal: gmDevPct,
        gmText: b.minorDev + ' / 4 peças',
        gap: Math.max(0, gmDevPct - userDevPct),
        note: fundamentals.avgMinorDev10 < 3.1
          ? gm.shortName + ' mobiliza quase todo o exército até o lance 10; evite mover a mesma peça duas vezes na abertura.'
          : 'Bom ritmo de mobilização inicial das peças menores.'
      },
      {
        id: 'tactical-safety',
        label: 'Segurança Tática (Sem entregas)',
        userVal: fundamentals.cleanTacticalPct,
        userText: fundamentals.cleanTacticalPct + '% limpo (' + fundamentals.tacticalDropsTotal + ' entregas)',
        gmVal: b.tacticalClean,
        gmText: b.tacticalClean + '% limpo',
        gap: Math.max(0, b.tacticalClean - fundamentals.cleanTacticalPct),
        note: fundamentals.tacticalDropsTotal > 0
          ? 'Principal distância para ' + gm.shortName + ': reduzir entregas de peças sem defesa em 1 lance.'
          : 'Zero entregas limpas detectadas nas partidas analisadas.'
      },
      {
        id: 'rook-activity',
        label: 'Ativação de Torres & Relógio',
        userVal: userRookTime,
        userText: 'Torres ' + fundamentals.rookActivePct + '% | Relógio ' + fundamentals.noTimeoutLossPct + '%',
        gmVal: b.rookTime,
        gmText: b.rookTime + '% combinado',
        gap: Math.max(0, b.rookTime - userRookTime),
        note: fundamentals.rookActivePct < 75
          ? 'Coloque suas torres em colunas abertas antes do lance 18 para apoiar o meio-jogo.'
          : 'Boa coordenação de torres e gestão do tempo de relógio.'
      }
    ];

    var shared = [];
    var matchedOps = [];
    for (var i = 0; i < openingsStats.length; i++) {
      if (openingsStats[i].openingId && gm.signatureOpenings.indexOf(openingsStats[i].openingId) !== -1) {
        matchedOps.push(openingsStats[i].name);
      }
    }
    if (matchedOps.length) {
      shared.push('Afinidade de repertório: você também utiliza ' + matchedOps.slice(0, 2).join(' e ') + '.');
    }
    if (fundamentals.castleRatePct >= 75 && b.castle >= 92) {
      shared.push('Preocupação consistente com a segurança do Rei (' + fundamentals.castleRatePct + '% de roque).');
    }
    if (fundamentals.noEarlyQueenPct >= 82 && b.queenClean >= 94) {
      shared.push('Abertura estruturada sem expor a Dama prematuramente.');
    }
    if (gm.id === 'gm-tal' && (overview.avgMoves <= 30 || fundamentals.earlyQueenPct >= 15)) {
      shared.push('Preferência por partidas abertas, táticas e decididas antes de finais arrastados.');
    }
    if (gm.id === 'gm-carlsen' && fundamentals.endgameGames >= 5) {
      shared.push('Disposição para lutar partidas longas (35+ lances) e pressionar até o final.');
    }
    if (gm.id === 'gm-nakamura' && overview.lossesByTimeout === 0) {
      shared.push('Boa gestão prática do relógio sem perder partidas no tempo.');
    }
    if (!shared.length) {
      shared.push('Estilo compatível em ritmo de jogo e perfil de decisões nos últimos ' + overview.total + ' jogos.');
    }

    var notDoneByGm = [];
    if (fundamentals.tacticalDropsTotal >= 3) {
      notDoneByGm.push({
        title: 'Entregar peças sem defesa em 1 lance (' + fundamentals.tacticalDropsTotal + 'x nos últimos ' + overview.total + ' jogos)',
        detail: gm.shortName + ' verifica todas as capturas e ameaças do adversário antes de executar o próprio plano.'
      });
    }
    if (fundamentals.castleRatePct < b.castle - 16) {
      notDoneByGm.push({
        title: 'Deixar o Rei sem roque (' + (100 - fundamentals.castleRatePct) + '% das partidas)',
        detail: gm.shortName + ' quase sempre tira o Rei do centro antes de abrir colunas centrais.'
      });
    }
    if (fundamentals.earlyQueenPct >= 16 && b.queenClean >= 90) {
      notDoneByGm.push({
        title: 'Sair com a Dama nos primeiros 5 lances (' + fundamentals.earlyQueenPct + '% dos jogos)',
        detail: gm.shortName + ' desenvolve Cavalos e Bispos primeiro para não ceder tempos grátis ao oponente.'
      });
    }
    if (fundamentals.knightRimPct >= 12) {
      notDoneByGm.push({
        title: 'Colocar Cavalos na lateral do tabuleiro (' + fundamentals.knightRimPct + '% dos jogos)',
        detail: 'Cavalo em a3/h3/a6/h6 perde metade do alcance; ' + gm.shortName + ' prioriza casas centrais ativas.'
      });
    }
    if (overview.lossesByTimeout >= 2) {
      notDoneByGm.push({
        title: 'Perder partidas no relógio (' + overview.lossesByTimeout + ' derrotas por tempo)',
        detail: gm.shortName + ' joga a abertura com firmeza para guardar minutos nas decisões críticas do meio-jogo.'
      });
    }
    if (fundamentals.rookActivePct < 72) {
      notDoneByGm.push({
        title: 'Manter Torres paradas na 1ª fileira (' + (100 - fundamentals.rookActivePct) + '% dos jogos)',
        detail: gm.shortName + ' conecta as torres cedo e disputa imediatamente as colunas abertas.'
      });
    }
    if (!notDoneByGm.length) {
      notDoneByGm.push({
        title: 'Imprecisões posicionais sutis no meio-jogo',
        detail: 'Seus fundamentos brutos estão bem alinhados com ' + gm.shortName + '. O próximo passo é profilaxia e cálculo de 2 a 3 lances.'
      });
    }

    return {
      metrics: metrics,
      sharedTraits: shared,
      whatYouDoGmDoesnt: notDoneByGm
    };
  }

  function matchGrandmasters(userVector, fundamentals, overview, openingsStats) {
    var axes = ['aggression', 'solidity', 'precision', 'endgame', 'development', 'speed'];
    // Para afinidade de ESTILO (personalidade), damos maior peso a agressividade, solidez, finais e ritmo
    var weights = { aggression: 1.5, solidity: 1.4, endgame: 1.15, speed: 1.1, development: 0.85, precision: 0.55 };

    var playedIds = {};
    for (var p = 0; p < openingsStats.length; p++) {
      if (openingsStats[p].openingId) playedIds[openingsStats[p].openingId] = openingsStats[p].count;
    }

    var results = GM_ARCHETYPES.map(function (gm) {
      var distSum = 0;
      var wSum = 0;
      for (var i = 0; i < axes.length; i++) {
        var ax = axes[i];
        var w = weights[ax];
        distSum += Math.abs(userVector[ax] - gm.vector[ax]) * w;
        wSum += w;
      }
      var avgDiff = distSum / wSum;

      // Bônus se compartilha aberturas características desse GM
      var opBonus = 0;
      var matchingNames = [];
      for (var s = 0; s < gm.signatureOpenings.length; s++) {
        var sid = gm.signatureOpenings[s];
        if (playedIds[sid]) {
          opBonus += Math.min(7, playedIds[sid] * 2);
          matchingNames.push(sid);
        }
      }

      var affinityPct = clamp(96 - avgDiff * 0.92 + Math.min(12, opBonus), 48, 96);
      var comp = buildComparisonForGm(gm, fundamentals, overview, openingsStats);

      return {
        id: gm.id,
        name: gm.name,
        shortName: gm.shortName,
        archetype: gm.archetype,
        styleSummary: gm.styleSummary,
        affinityPct: affinityPct,
        metrics: comp.metrics,
        sharedTraits: comp.sharedTraits,
        whatYouDoGmDoesnt: comp.whatYouDoGmDoesnt
      };
    });

    results.sort(function (a, b) { return b.affinityPct - a.affinityPct; });
    return results;
  }

  function buildEloRoadmap(currentElo, fundamentals, overview) {
    var nextTarget = currentElo < 800 ? 900
      : (currentElo < 1100 ? 1200
      : (currentElo < 1400 ? 1500
      : (currentElo < 1700 ? 1800 : 2000)));

    var bandTitle = currentElo < 800
      ? 'Fase 1: Sair dos 600-800 rumo aos 900+ Elo'
      : (currentElo < 1100
        ? 'Fase 2: Consolidar Tática e Aberturas rumo aos 1200+ Elo'
        : (currentElo < 1400
          ? 'Fase 3: Jogo Posicional e Planos rumo aos 1500+ Elo'
          : 'Fase 4: Precisão Estratégica e Finais rumo aos ' + nextTarget + '+ Elo'));

    var pillars = [];
    if (fundamentals.tacticalDropsPerGame >= 1.1) {
      pillars.push({
        topicImg: 'img/topics/level-2.svg',
        tag: 'Prioridade Máxima',
        title: 'Zerar peças penduradas com o Checklist CCA',
        detail: 'Média atual de ' + fundamentals.tacticalDropsPerGame.toFixed(1) + ' entrega(s) de material por jogo. Antes de mover, confira em 3 segundos: Cheques, Capturas e peças suas sem defesa.'
      });
    } else {
      pillars.push({
        topicImg: 'img/topics/level-2.svg',
        tag: 'Tática Diária',
        title: 'Punir erros com golpes de 2 lances',
        detail: 'Baixa taxa de entregas (' + fundamentals.tacticalDropsPerGame.toFixed(1) + '/jogo). O próximo salto vem de reconhecer garfos, cravadas e desvios no meio-jogo.'
      });
    }

    if (fundamentals.castleRatePct < 75 || fundamentals.earlyQueenPct > 22) {
      pillars.push({
        topicImg: 'img/topics/level-1.svg',
        tag: 'Abertura & Segurança',
        title: 'Rotina firme nos 8 primeiros lances',
        detail: 'Roque em ' + fundamentals.castleRatePct + '% dos jogos e Dama cedo em ' + fundamentals.earlyQueenPct + '%. Siga a ordem: Centro -> Cavalos e Bispos -> Roque até o lance 8.'
      });
    } else {
      pillars.push({
        topicImg: 'img/topics/level-4.svg',
        tag: 'Repertório Versátil',
        title: 'Consolidar 1 arma de Brancas e 2 de Pretas',
        detail: 'Início disciplinado (' + fundamentals.castleRatePct + '% de roque). Domine 1 sistema de Brancas e respostas claras contra 1.e4 e 1.d4 para enfrentar qualquer oponente.'
      });
    }

    if (overview.lossesByTimeout >= 2) {
      pillars.push({
        topicImg: 'img/topics/level-5.svg',
        tag: 'Gestão de Relógio',
        title: 'Eliminar derrotas no tempo',
        detail: overview.lossesByTimeout + ' derrota(s) por tempo nos últimos ' + overview.total + ' jogos. Automatize os 6 primeiros lances e simplifique posições ganhas.'
      });
    } else {
      pillars.push({
        topicImg: 'img/topics/level-6.svg',
        tag: 'Conversão & Finais',
        title: 'Converter vantagens no final',
        detail: 'Em partidas longas (35+ lances) seu aproveitamento é de ' + fundamentals.endgameWinPct + '%. Treine oposição, torre na 7ª fileira e trocas simplificadoras.'
      });
    }

    return {
      currentElo: currentElo,
      nextTarget: nextTarget,
      bandTitle: bandTitle,
      pillars: pillars
    };
  }

  function analyzeGamesBatch(games, engine, stats) {
    var list = Array.isArray(games) ? games.slice(0, 25) : [];
    var analyzed = [];
    for (var i = 0; i < list.length; i++) {
      analyzed.push(analyzeSingleGameFundamentals(list[i], engine));
    }

    var total = analyzed.length;
    var wins = 0, draws = 0, losses = 0;
    var wTotal = 0, wWins = 0, wDraws = 0, wLosses = 0;
    var bTotal = 0, bWins = 0, bDraws = 0, bLosses = 0;
    var lossesByTimeout = 0, lossesByMate = 0, lossesByResign = 0;
    var totalMovesSum = 0;

    var castledCount = 0;
    var castleMoveSum = 0;
    var earlyQueenCount = 0;
    var knightRimCount = 0;
    var minorDevSum = 0;
    var centerControlCount = 0;
    var rookActiveCount = 0;
    var totalDrops = 0;
    var cleanGamesNoDrops = 0;
    var quickLossesCount = 0;
    var endgameGames = 0;
    var endgameWins = 0;

    var openingsMap = {};

    for (var k = 0; k < total; k++) {
      var g = analyzed[k];
      totalMovesSum += g.totalMoves;
      if (g.outcome === 'win') wins++;
      else if (g.outcome === 'draw') draws++;
      else losses++;

      if (g.userColor === 'w') {
        wTotal++;
        if (g.outcome === 'win') wWins++;
        else if (g.outcome === 'draw') wDraws++;
        else wLosses++;
      } else {
        bTotal++;
        if (g.outcome === 'win') bWins++;
        else if (g.outcome === 'draw') bDraws++;
        else bLosses++;
      }

      if (g.isTimeoutLoss) lossesByTimeout++;
      if (g.isMateLoss) lossesByMate++;
      if (g.isResignLoss) lossesByResign++;

      if (g.castled) {
        castledCount++;
        castleMoveSum += (g.castleMoveNo || 8);
      }
      if (g.earlyQueen) earlyQueenCount++;
      if (g.knightOnRim) knightRimCount++;
      minorDevSum += g.minorDev10;
      if (g.centerControl6) centerControlCount++;
      if (g.rookActive18) rookActiveCount++;
      totalDrops += g.materialDropBlunders;
      if (g.materialDropBlunders === 0) cleanGamesNoDrops++;
      if (g.outcome === 'loss' && g.totalMoves > 0 && g.totalMoves <= 20) quickLossesCount++;
      if (g.totalMoves >= 35) {
        endgameGames++;
        if (g.outcome === 'win') endgameWins++;
      }

      var opKey = (g.openingId || g.openingName) + '__' + g.userColor;
      if (!openingsMap[opKey]) {
        openingsMap[opKey] = {
          key: opKey,
          openingId: g.openingId,
          name: g.openingName,
          eco: g.ecoCode,
          side: g.userColor,
          count: 0,
          wins: 0,
          draws: 0,
          losses: 0
        };
      }
      var bucket = openingsMap[opKey];
      bucket.count++;
      if (g.outcome === 'win') bucket.wins++;
      else if (g.outcome === 'draw') bucket.draws++;
      else bucket.losses++;
    }

    var pct = function (num, den) { return den > 0 ? Math.round((num / den) * 100) : 0; };

    var openingsStats = Object.keys(openingsMap).map(function (k2) {
      var o = openingsMap[k2];
      o.pct = pct(o.count, total);
      o.winPct = pct(o.wins, o.count);
      o.drawPct = pct(o.draws, o.count);
      o.lossPct = Math.max(0, 100 - o.winPct - o.drawPct);
      o.verdict = o.winPct >= 60 ? 'Forte' : (o.winPct >= 42 ? 'Equilibrada' : 'Reforçar');
      return o;
    }).sort(function (a, b) {
      return b.count - a.count || b.winPct - a.winPct;
    });

    var eloInfo = detectPrimaryElo(stats, analyzed);

    var fundamentals = {
      castleRatePct: pct(castledCount, total),
      avgCastleMove: castledCount > 0 ? Number((castleMoveSum / castledCount).toFixed(1)) : 0,
      earlyQueenPct: pct(earlyQueenCount, total),
      noEarlyQueenPct: 100 - pct(earlyQueenCount, total),
      knightRimPct: pct(knightRimCount, total),
      noKnightRimPct: 100 - pct(knightRimCount, total),
      avgMinorDev10: total > 0 ? Number((minorDevSum / total).toFixed(1)) : 0,
      centerControlPct: pct(centerControlCount, total),
      rookActivePct: pct(rookActiveCount, total),
      tacticalDropsTotal: totalDrops,
      tacticalDropsPerGame: total > 0 ? Number((totalDrops / total).toFixed(2)) : 0,
      cleanTacticalPct: pct(cleanGamesNoDrops, total),
      quickLossesCount: quickLossesCount,
      endgameGames: endgameGames,
      endgameWinPct: endgameGames > 0 ? pct(endgameWins, endgameGames) : pct(wins, total),
      noTimeoutLossPct: total > 0 ? Math.max(0, 100 - pct(lossesByTimeout, total)) : 100
    };

    var overview = {
      total: total,
      wins: wins,
      draws: draws,
      losses: losses,
      winPct: pct(wins, total),
      white: { total: wTotal, wins: wWins, draws: wDraws, losses: wLosses, winPct: pct(wWins, wTotal) },
      black: { total: bTotal, wins: bWins, draws: bDraws, losses: bLosses, winPct: pct(bWins, bTotal) },
      lossesByTimeout: lossesByTimeout,
      lossesByMate: lossesByMate,
      lossesByResign: lossesByResign,
      avgMoves: total > 0 ? Math.round(totalMovesSum / total) : 0,
      eloNow: eloInfo.elo,
      eloBest: eloInfo.best,
      eloMode: eloInfo.modeLabel,
      dateStart: total > 0 ? analyzed[total - 1].dateLabel : '-',
      dateEnd: total > 0 ? analyzed[0].dateLabel : '-',
      recentForm: analyzed.slice(0, 10).map(function (x) { return x.outcome; })
    };

    var styleVector = computeUserStyleVector(analyzed, fundamentals, overview);
    var gmMatches = matchGrandmasters(styleVector, fundamentals, overview, openingsStats);

    var strengths = [];
    var weaknesses = [];

    if (overview.white.total >= 3 && overview.white.winPct >= 55) {
      strengths.push('Bom aproveitamento de Brancas (' + overview.white.winPct + '% de vitórias em ' + overview.white.total + ' jogos).');
    }
    if (overview.black.total >= 3 && overview.black.winPct >= 55) {
      strengths.push('Resultados sólidos de Pretas (' + overview.black.winPct + '% de vitórias em ' + overview.black.total + ' jogos).');
    }
    if (fundamentals.castleRatePct >= 75) {
      strengths.push('Segurança do Rei consistente: roque em ' + fundamentals.castleRatePct + '% dos jogos (média lance ' + fundamentals.avgCastleMove + ').');
    }
    if (fundamentals.centerControlPct >= 75) {
      strengths.push('Presença ativa no centro nos primeiros 6 lances (' + fundamentals.centerControlPct + '% das partidas).');
    }
    if (fundamentals.noEarlyQueenPct >= 82) {
      strengths.push('Disciplina com a Dama na abertura (' + fundamentals.noEarlyQueenPct + '% sem saídas prematuras).');
    }
    if (fundamentals.noKnightRimPct >= 85) {
      strengths.push('Cavalos desenvolvidos longe das laterais (' + fundamentals.noKnightRimPct + '% no centro).');
    }
    if (openingsStats.length && openingsStats[0].count >= 3 && openingsStats[0].winPct >= 55) {
      strengths.push('Abertura mais utilizada (' + openingsStats[0].name + ') com ' + openingsStats[0].winPct + '% de vitórias.');
    }
    if (!strengths.length && total > 0) {
      strengths.push('Constância prática: ' + total + ' partidas registradas entre ' + overview.dateStart + ' e ' + overview.dateEnd + '.');
    }

    if (fundamentals.tacticalDropsTotal >= 2) {
      weaknesses.push('Entregas de material: média de ' + fundamentals.tacticalDropsPerGame.toFixed(1) + ' queda(s) brusca(s) por partida.');
    }
    if (overview.white.total >= 3 && overview.white.winPct < 45) {
      weaknesses.push('Desempenho abaixo de 45% de Brancas (' + overview.white.winPct + '%) — vale padronizar uma abertura principal.');
    }
    if (overview.black.total >= 3 && overview.black.winPct < 45) {
      weaknesses.push('Dificuldade jogando de Pretas (' + overview.black.winPct + '%) — reforce uma defesa fixa contra 1.e4 e 1.d4.');
    }
    if (fundamentals.castleRatePct < 70) {
      weaknesses.push('Baixa taxa de roque (' + fundamentals.castleRatePct + '%) — Rei no centro favorece ataques táticos adversários.');
    }
    if (lossesByTimeout >= 2) {
      weaknesses.push(lossesByTimeout + ' derrota(s) por tempo esgotado — automatize os lances iniciais do repertório.');
    }
    if (lossesByMate >= 3) {
      weaknesses.push(lossesByMate + ' derrota(s) por xeque-mate direto — atenção ao corredor da 1ª fileira e proteção do roque.');
    }
    if (fundamentals.avgMinorDev10 < 2.8 && total > 0) {
      weaknesses.push('Desenvolvimento lento (' + fundamentals.avgMinorDev10 + ' peças menores até o lance 10).');
    }
    if (!weaknesses.length && total > 0) {
      weaknesses.push('Use a Revisão na aba Histórico para corrigir imprecisões posicionais específicas.');
    }

    var chrono = analyzed.slice().reverse();
    var timeline = [];
    var cumScore = 0;
    for (var t = 0; t < chrono.length; t++) {
      var cg = chrono[t];
      cumScore += cg.outcome === 'win' ? 1 : (cg.outcome === 'draw' ? 0.5 : 0);
      timeline.push({
        index: t + 1,
        dateLabel: cg.dateLabel,
        dayMonth: cg.dayMonth,
        rating: cg.userRating,
        outcome: cg.outcome,
        openingName: cg.openingName,
        cumWinPct: Math.round((cumScore / (t + 1)) * 100)
      });
    }

    return {
      overview: overview,
      games: analyzed,
      openingsStats: openingsStats,
      fundamentals: fundamentals,
      styleVector: styleVector,
      gmMatches: gmMatches,
      closestGm: gmMatches[0] || null,
      strengths: strengths,
      weaknesses: weaknesses,
      eloRoadmap: buildEloRoadmap(eloInfo.elo, fundamentals, overview),
      timeline: timeline
    };
  }

  function runDeepBatchScanAsync(games, engine, onProgress, onComplete) {
    var cancelled = false;
    var slice = Array.isArray(games) ? games.slice(0, Math.min(10, games.length)) : [];
    var idx = 0;
    var accSum = 0;
    var accCount = 0;
    var totals = {
      analyzedGames: 0,
      brilliant: 0,
      best: 0,
      good: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
      missedMates: 0,
      phaseAcc: { opening: [], middlegame: [], endgame: [] }
    };

    function nextGame() {
      if (cancelled) return;
      if (idx >= slice.length) {
        var avgAcc = accCount > 0 ? Number((accSum / accCount).toFixed(1)) : 0;
        function avgArr(a) {
          if (!a.length) return null;
          var s = 0;
          for (var i = 0; i < a.length; i++) s += a[i];
          return Number((s / a.length).toFixed(1));
        }
        onComplete({
          analyzedGames: totals.analyzedGames,
          avgAccuracy: avgAcc,
          brilliant: totals.brilliant,
          best: totals.best,
          good: totals.good,
          inaccuracy: totals.inaccuracy,
          mistake: totals.mistake,
          blunder: totals.blunder,
          missedMates: totals.missedMates,
          openingAcc: avgArr(totals.phaseAcc.opening),
          middlegameAcc: avgArr(totals.phaseAcc.middlegame),
          endgameAcc: avgArr(totals.phaseAcc.endgame)
        });
        return;
      }

      var g = slice[idx];
      if (onProgress) onProgress(idx + 1, slice.length, g);
      if (!global.GameReviewer) {
        idx++;
        setTimeout(nextGame, 10);
        return;
      }

      global.GameReviewer.analyzeGameAsync(
        g,
        engine,
        {
          username: global.ChessComSync && typeof global.ChessComSync.getUsername === 'function' ? global.ChessComSync.getUsername() : 'miguelmendessi',
          perspective: g.userColor,
          compareOpeningId: 'auto'
        },
        null,
        function (report) {
          if (cancelled) return;
          totals.analyzedGames++;
          accSum += report.userAccuracy;
          accCount++;
          totals.brilliant += (report.counts.brilliant || 0);
          totals.best += (report.counts.best || 0) + (report.counts.book || 0) + (report.counts.computer || 0);
          totals.good += (report.counts.good || 0) + (report.counts.acceptable || 0);
          totals.inaccuracy += (report.counts.inaccuracy || 0);
          totals.mistake += (report.counts.mistake || 0);
          totals.blunder += (report.counts.blunder || 0);
          totals.missedMates += (report.counts.missed_mate || 0);
          if (report.phases.opening.moveCount > 0) totals.phaseAcc.opening.push(report.phases.opening.accuracy);
          if (report.phases.middlegame.moveCount > 0) totals.phaseAcc.middlegame.push(report.phases.middlegame.accuracy);
          if (report.phases.endgame.moveCount > 0) totals.phaseAcc.endgame.push(report.phases.endgame.accuracy);
          idx++;
          setTimeout(nextGame, 15);
        },
        function () {
          idx++;
          setTimeout(nextGame, 15);
        }
      );
    }

    setTimeout(nextGame, 20);
    return { cancel: function () { cancelled = true; } };
  }

  global.ProfileAnalytics = {
    analyzeGamesBatch: analyzeGamesBatch,
    runDeepBatchScanAsync: runDeepBatchScanAsync
  };
})(window);
