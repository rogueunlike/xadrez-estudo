/**
 * ============================================================================
 * CENTRAL DO PERFIL (CONTA DINÂMICA) — 25 JOGOS, AFINIDADE COM GMs & EVOLUÇÃO
 * ============================================================================
 * Interface editorial sem emojis, usando fotos reais dos Grandes Mestres,
 * artes características das 16 aberturas, ilustrações temáticas e ícones SVG.
 */

(function (global) {
  'use strict';

  var STORAGE_KEY = 'xadrez_opening_evolution_v1';

  var MASTERY_LEVELS = [
    { val: 0, label: 'Não conheço', cls: 'lvl-0' },
    { val: 1, label: 'Iniciando',   cls: 'lvl-1' },
    { val: 2, label: 'Praticando',  cls: 'lvl-2' },
    { val: 3, label: 'Confortável', cls: 'lvl-3' },
    { val: 4, label: 'Dominada',    cls: 'lvl-4' }
  ];

  var dashState = {
    container: null,
    activeSubTab: 'overview', // 'overview' | 'style' | 'roadmap' | 'evolution'
    selectedGmId: null,       // null = seleciona automaticamente o GM mais parecido com a jogabilidade!
    evoFilter: 'all',         // 'all' | 'w' | 'b' | 'started'
    profile: null,
    stats: null,
    games: [],
    report: null,
    deepScan: null,
    deepScanning: false,
    deepScanProgress: '',
    deepScanHandle: null,
    switchingAccount: false,
    accountNotice: null,
    engine: null,
    callbacks: {},
    evolution: {
      ratings: {},
      history: []
    }
  };

  function icon(name, size) {
    return global.UiIcons ? global.UiIcons.svg(name, size || 15) : '';
  }

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function todayLabel() {
    var d = new Date();
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function getBotById(botId) {
    var list = Array.isArray(global.BOT_PROFILES) ? global.BOT_PROFILES : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === botId) return list[i];
    }
    return null;
  }

  function renderGmPhotoHtml(gmId, fallbackInitials, extraCls) {
    var bot = getBotById(gmId);
    var src = bot ? (bot.avatarImg || bot.resolvedAvatarUrl || '') : '';
    var bg = (bot && bot.avatarBg) || '#2c323d';
    var badge = escapeHtml((bot && bot.badge) || fallbackInitials || 'GM');
    var name = escapeHtml((bot && bot.name) || 'Grande Mestre');
    var cls = 'pd-gm-avatar' + (extraCls ? ' ' + extraCls : '');
    if (src) {
      return (
        '<span class="' + cls + '" style="background:' + escapeHtml(bg) + '">' +
          '<img src="' + escapeHtml(src) + '" alt="' + name + '" loading="lazy" referrerpolicy="no-referrer" ' +
            'onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'grid\';" />' +
          '<span class="pd-gm-avatar__fallback" style="display:none">' + badge + '</span>' +
        '</span>'
      );
    }
    return '<span class="' + cls + '" style="background:' + escapeHtml(bg) + '"><span class="pd-gm-avatar__fallback">' + badge + '</span></span>';
  }

  function loadEvolution() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          dashState.evolution.ratings = parsed.ratings && typeof parsed.ratings === 'object' ? parsed.ratings : {};
          dashState.evolution.history = Array.isArray(parsed.history) ? parsed.history : [];
        }
      }
    } catch (e) { /* ignore */ }
  }

  function saveEvolution() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(dashState.evolution));
      }
    } catch (e) { /* ignore */ }
  }

  function computeEvolutionSummary() {
    var openings = dashState.engine ? dashState.engine.getAllOpenings() : (global.OPENINGS_DATA || []);
    var total = openings.length || 16;
    var sum = 0;
    var counts = [0, 0, 0, 0, 0];
    for (var i = 0; i < openings.length; i++) {
      var v = Number(dashState.evolution.ratings[openings[i].id]) || 0;
      v = Math.max(0, Math.min(4, v));
      sum += v;
      counts[v]++;
    }
    var scorePct = Math.round((sum / (total * 4)) * 100);
    return {
      total: total,
      scorePct: scorePct,
      counts: counts,
      mastered: counts[4],
      comfortable: counts[3],
      practicing: counts[2],
      learning: counts[1],
      unfamiliar: counts[0]
    };
  }

  function setOpeningMastery(openingId, levelVal) {
    var val = Math.max(0, Math.min(4, Number(levelVal) || 0));
    dashState.evolution.ratings[openingId] = val;

    var summary = computeEvolutionSummary();
    var iso = todayIso();
    var lbl = todayLabel();
    var hist = dashState.evolution.history;

    if (hist.length === 0) {
      hist.push({ date: iso + '-init', label: 'Início', scorePct: 0, mastered: 0 });
    }

    var last = hist[hist.length - 1];
    if (last && last.date === iso) {
      last.scorePct = summary.scorePct;
      last.mastered = summary.mastered;
      last.label = lbl;
    } else {
      hist.push({ date: iso, label: lbl, scorePct: summary.scorePct, mastered: summary.mastered });
      if (hist.length > 40) hist.shift();
    }

    saveEvolution();
    render();
  }

  function renderTimelineSvg(timeline) {
    if (!timeline || !timeline.length) {
      return '<div class="pd-empty-mini">Sincronize suas partidas para visualizar o gráfico dos últimos 25 jogos.</div>';
    }
    var w = 680;
    var h = 155;
    var padL = 38;
    var padR = 18;
    var padT = 18;
    var padB = 28;
    var innerW = w - padL - padR;
    var innerH = h - padT - padB;

    var ratings = timeline.map(function (t) { return t.rating; }).filter(function (r) { return r > 0; });
    var useRating = ratings.length >= 2;
    var minY = useRating ? Math.min.apply(null, ratings) - 25 : 0;
    var maxY = useRating ? Math.max.apply(null, ratings) + 25 : 100;
    if (maxY - minY < 40) { minY -= 20; maxY += 20; }

    function xAt(i) {
      if (timeline.length === 1) return padL + innerW / 2;
      return padL + (i / (timeline.length - 1)) * innerW;
    }
    function yAt(val) {
      var ratio = (val - minY) / (maxY - minY);
      return padT + innerH - Math.max(0, Math.min(1, ratio)) * innerH;
    }

    var pts = [];
    var dots = [];
    var labels = [];
    var stepLbl = Math.max(1, Math.ceil(timeline.length / 6));

    for (var i = 0; i < timeline.length; i++) {
      var item = timeline[i];
      var yVal = useRating ? (item.rating || minY + (maxY - minY) / 2) : item.cumWinPct;
      var x = xAt(i);
      var y = yAt(yVal);
      pts.push(x.toFixed(1) + ',' + y.toFixed(1));
      var dotColor = item.outcome === 'win' ? '#81b64c' : (item.outcome === 'draw' ? '#8d96a5' : '#d9534f');
      dots.push(
        '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.4" fill="' + dotColor + '" stroke="#141518" stroke-width="1.5">' +
          '<title>' + escapeHtml(item.dateLabel + ' | ' + (item.outcome === 'win' ? 'Vitória' : (item.outcome === 'draw' ? 'Empate' : 'Derrota')) + (item.rating ? ' | Elo ' + item.rating : '') + ' | ' + item.openingName) + '</title>' +
        '</circle>'
      );
      if (i % stepLbl === 0 || i === timeline.length - 1) {
        labels.push('<text x="' + x.toFixed(1) + '" y="' + (h - 7) + '" text-anchor="middle" fill="#8b92a1" font-size="10.5">' + escapeHtml(item.dayMonth) + '</text>');
      }
    }

    var areaPts = xAt(0).toFixed(1) + ',' + (padT + innerH) + ' ' + pts.join(' ') + ' ' + xAt(timeline.length - 1).toFixed(1) + ',' + (padT + innerH);
    var midY = Math.round((minY + maxY) / 2);

    return (
      '<svg class="pd-chart-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet">' +
        '<defs>' +
          '<linearGradient id="pdChartFill" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#81b64c" stop-opacity="0.24"/>' +
            '<stop offset="100%" stop-color="#81b64c" stop-opacity="0.01"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="rgba(255,255,255,0.07)" stroke-dasharray="3 3"/>' +
        '<line x1="' + padL + '" y1="' + (padT + innerH / 2) + '" x2="' + (w - padR) + '" y2="' + (padT + innerH / 2) + '" stroke="rgba(255,255,255,0.07)" stroke-dasharray="3 3"/>' +
        '<line x1="' + padL + '" y1="' + (padT + innerH) + '" x2="' + (w - padR) + '" y2="' + (padT + innerH) + '" stroke="rgba(255,255,255,0.12)"/>' +
        '<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" fill="#8b92a1" font-size="10.5">' + Math.round(maxY) + (useRating ? '' : '%') + '</text>' +
        '<text x="' + (padL - 6) + '" y="' + (padT + innerH / 2 + 4) + '" text-anchor="end" fill="#8b92a1" font-size="10.5">' + midY + (useRating ? '' : '%') + '</text>' +
        '<text x="' + (padL - 6) + '" y="' + (padT + innerH + 4) + '" text-anchor="end" fill="#8b92a1" font-size="10.5">' + Math.round(minY) + (useRating ? '' : '%') + '</text>' +
        '<polygon points="' + areaPts + '" fill="url(#pdChartFill)"/>' +
        '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#81b64c" stroke-width="2.2" stroke-linejoin="round"/>' +
        dots.join('') +
        labels.join('') +
      '</svg>'
    );
  }

  function renderEvolutionCurveSvg(history, currentPct) {
    var ptsData = history && history.length >= 2
      ? history
      : [
          { label: 'Início', scorePct: 0 },
          { label: todayLabel(), scorePct: currentPct }
        ];

    var w = 680;
    var h = 150;
    var padL = 40;
    var padR = 20;
    var padT = 18;
    var padB = 28;
    var innerW = w - padL - padR;
    var innerH = h - padT - padB;

    function xAt(i) {
      if (ptsData.length === 1) return padL + innerW / 2;
      return padL + (i / (ptsData.length - 1)) * innerW;
    }
    function yAt(pctVal) {
      return padT + innerH - (Math.max(0, Math.min(100, pctVal)) / 100) * innerH;
    }

    var pts = [];
    var dots = [];
    var labels = [];
    var step = Math.max(1, Math.ceil(ptsData.length / 7));

    for (var i = 0; i < ptsData.length; i++) {
      var x = xAt(i);
      var y = yAt(ptsData[i].scorePct);
      pts.push(x.toFixed(1) + ',' + y.toFixed(1));
      dots.push(
        '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.6" fill="#e5b84b" stroke="#141518" stroke-width="1.5">' +
          '<title>' + escapeHtml(ptsData[i].label + ': ' + ptsData[i].scorePct + '% de domínio') + '</title>' +
        '</circle>'
      );
      if (i % step === 0 || i === ptsData.length - 1) {
        labels.push('<text x="' + x.toFixed(1) + '" y="' + (h - 7) + '" text-anchor="middle" fill="#8b92a1" font-size="10.5">' + escapeHtml(ptsData[i].label) + '</text>');
      }
    }

    var areaPts = xAt(0).toFixed(1) + ',' + (padT + innerH) + ' ' + pts.join(' ') + ' ' + xAt(ptsData.length - 1).toFixed(1) + ',' + (padT + innerH);

    return (
      '<svg class="pd-chart-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid meet">' +
        '<defs>' +
          '<linearGradient id="evoGoldFill" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#e5b84b" stop-opacity="0.28"/>' +
            '<stop offset="100%" stop-color="#e5b84b" stop-opacity="0.01"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="rgba(255,255,255,0.07)" stroke-dasharray="3 3"/>' +
        '<line x1="' + padL + '" y1="' + (padT + innerH / 2) + '" x2="' + (w - padR) + '" y2="' + (padT + innerH / 2) + '" stroke="rgba(255,255,255,0.07)" stroke-dasharray="3 3"/>' +
        '<line x1="' + padL + '" y1="' + (padT + innerH) + '" x2="' + (w - padR) + '" y2="' + (padT + innerH) + '" stroke="rgba(255,255,255,0.12)"/>' +
        '<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" fill="#8b92a1" font-size="10.5">100%</text>' +
        '<text x="' + (padL - 6) + '" y="' + (padT + innerH / 2 + 4) + '" text-anchor="end" fill="#8b92a1" font-size="10.5">50%</text>' +
        '<text x="' + (padL - 6) + '" y="' + (padT + innerH + 4) + '" text-anchor="end" fill="#8b92a1" font-size="10.5">0%</text>' +
        '<polygon points="' + areaPts + '" fill="url(#evoGoldFill)"/>' +
        '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#e5b84b" stroke-width="2.4" stroke-linejoin="round"/>' +
        dots.join('') +
        labels.join('') +
      '</svg>'
    );
  }

  function renderNoGamesBanner() {
    return (
      '<div class="pd-empty-card">' +
        '<img class="pd-empty-card__img" src="img/topics/level-3.svg" alt="Estatísticas" />' +
        '<h3>Nenhuma partida sincronizada ainda</h3>' +
        '<p>Sincronize seus últimos 25 jogos públicos do Chess.com para gerar estatísticas, afinidade com Grandes Mestres e fundamentos. Você já pode usar a aba <strong>Evolução das Aberturas</strong> agora mesmo.</p>' +
        '<button type="button" class="btn btn--primary btn--md" data-pd-action="sync">' + icon('refresh', 15) + ' Sincronizar últimos 25 jogos</button>' +
      '</div>'
    );
  }

  function renderOverviewSubTab(report) {
    if (!report || !report.overview.total) {
      return renderNoGamesBanner();
    }
    var ov = report.overview;
    var topOp = report.openingsStats[0] || null;
    var formDots = ov.recentForm.map(function (r) {
      var lbl = r === 'win' ? 'V' : (r === 'draw' ? 'E' : 'D');
      return '<span class="pd-form-dot pd-form-dot--' + r + '" title="' + (r === 'win' ? 'Vitória' : (r === 'draw' ? 'Empate' : 'Derrota')) + '">' + lbl + '</span>';
    }).join('');

    var openingsHtml = report.openingsStats.slice(0, 8).map(function (o) {
      var opObj = (o.openingId && dashState.engine) ? dashState.engine.getOpening(o.openingId) : null;
      var thumb = opObj && opObj.coverImg
        ? '<img class="pd-op-stat-thumb" src="' + escapeHtml(opObj.coverImg) + '" alt="' + escapeHtml(o.name) + '" loading="lazy"/>'
        : '<div class="pd-op-stat-thumb pd-op-stat-thumb--fallback">' + escapeHtml(o.eco || 'ECO') + '</div>';
      var sidePt = o.side === 'w' ? 'Brancas' : 'Pretas';
      var verdictCls = o.winPct >= 60 ? 'good' : (o.winPct >= 42 ? 'mid' : 'low');

      return (
        '<div class="pd-op-stat-card">' +
          thumb +
          '<div class="pd-op-stat-body">' +
            '<div class="pd-op-stat-head">' +
              '<strong>' + escapeHtml(o.name) + '</strong>' +
              '<span class="pd-verdict-pill pd-verdict-pill--' + verdictCls + '">' + escapeHtml(o.verdict) + '</span>' +
            '</div>' +
            '<div class="pd-op-stat-meta">' +
              '<span>' + sidePt + (o.eco ? ' · ' + escapeHtml(o.eco) : '') + '</span>' +
              '<span><strong>' + o.count + ' jogo' + (o.count === 1 ? '' : 's') + '</strong> (' + o.pct + '%)</span>' +
            '</div>' +
            '<div class="weapon-wdl-bar">' +
              '<span class="weapon-wdl-bar__w" style="width:' + o.winPct + '%">' + (o.winPct >= 14 ? o.winPct + '%' : '') + '</span>' +
              '<span class="weapon-wdl-bar__d" style="width:' + o.drawPct + '%">' + (o.drawPct >= 14 ? o.drawPct + '%' : '') + '</span>' +
              '<span class="weapon-wdl-bar__b" style="width:' + o.lossPct + '%">' + (o.lossPct >= 14 ? o.lossPct + '%' : '') + '</span>' +
            '</div>' +
            '<div class="pd-op-stat-foot">' +
              '<span>' + o.wins + 'V · ' + o.draws + 'E · ' + o.losses + 'D</span>' +
              (opObj ? '<button type="button" class="btn btn--secondary btn--xs" data-pd-train-opening="' + escapeHtml(opObj.id) + '">Estudar</button>' : '') +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    var rowsHtml = report.games.map(function (g, idx) {
      var resPt = g.outcome === 'win' ? 'Vitória' : (g.outcome === 'draw' ? 'Empate' : 'Derrota');
      return (
        '<tr>' +
          '<td class="pd-td-num">' + (idx + 1) + '</td>' +
          '<td class="pd-td-date">' + escapeHtml(g.dateLabel) + '</td>' +
          '<td><span class="side-dot side-dot--' + g.userColor + '"></span> ' + (g.userColor === 'w' ? 'Brancas' : 'Pretas') + '</td>' +
          '<td><strong>' + escapeHtml(g.opponentName) + '</strong>' + (g.opponentRating ? ' <span class="pd-muted">(' + g.opponentRating + ')</span>' : '') + '</td>' +
          '<td class="pd-td-opening">' + escapeHtml(g.openingName) + (g.ecoCode ? ' <span class="eco-tag">' + escapeHtml(g.ecoCode) + '</span>' : '') + '</td>' +
          '<td>' + g.totalMoves + '</td>' +
          '<td>' + (g.castled ? '<span class="pd-tag-ok">L' + g.castleMoveNo + '</span>' : '<span class="pd-tag-warn">Não</span>') + '</td>' +
          '<td>' + (g.materialDropBlunders === 0 ? '<span class="pd-tag-ok">0</span>' : '<span class="pd-tag-bad">' + g.materialDropBlunders + '</span>') + '</td>' +
          '<td><span class="game-outcome-pill game-outcome-pill--' + g.outcome + '">' + resPt + '</span> <span class="pd-muted-sm">' + escapeHtml(g.endReason) + '</span></td>' +
          '<td><button type="button" class="btn btn--secondary btn--xs" data-pd-review-game="' + escapeHtml(g.id) + '">' + icon('search', 12) + ' Revisar</button></td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="pd-kpi-grid">' +
        '<div class="pd-kpi-card pd-kpi-card--green">' +
          '<span class="pd-kpi-label">Últimos ' + ov.total + ' jogos</span>' +
          '<strong class="pd-kpi-value">' + ov.winPct + '% <small>vitórias</small></strong>' +
          '<span class="pd-kpi-sub">' + ov.wins + 'V · ' + ov.draws + 'E · ' + ov.losses + 'D · ' + escapeHtml(ov.dateStart) + ' a ' + escapeHtml(ov.dateEnd) + '</span>' +
        '</div>' +
        '<div class="pd-kpi-card pd-kpi-card--blue">' +
          '<span class="pd-kpi-label">Brancas vs Pretas</span>' +
          '<strong class="pd-kpi-value pd-kpi-value--sides">' +
            '<img class="inline-piece-icon" src="img/chesspieces/wK.svg" alt="Brancas"/> ' + ov.white.winPct + '% &nbsp; ' +
            '<img class="inline-piece-icon" src="img/chesspieces/bK.svg" alt="Pretas"/> ' + ov.black.winPct + '%' +
          '</strong>' +
          '<span class="pd-kpi-sub">Brancas: ' + ov.white.wins + 'V/' + ov.white.losses + 'D (' + ov.white.total + ') · Pretas: ' + ov.black.wins + 'V/' + ov.black.losses + 'D (' + ov.black.total + ')</span>' +
        '</div>' +
        '<div class="pd-kpi-card pd-kpi-card--gold">' +
          '<span class="pd-kpi-label">Abertura mais jogada</span>' +
          '<strong class="pd-kpi-value pd-kpi-value--sm">' + escapeHtml(topOp ? topOp.name : '-') + '</strong>' +
          '<span class="pd-kpi-sub">' + (topOp ? topOp.count + ' jogos (' + topOp.pct + '%) · ' + topOp.winPct + '% vitórias' : 'Sem dados') + '</span>' +
        '</div>' +
        '<div class="pd-kpi-card">' +
          '<span class="pd-kpi-label">Sequência &amp; Derrotas</span>' +
          '<div class="pd-form-strip">' + formDots + '</div>' +
          '<span class="pd-kpi-sub">Mate: ' + ov.lossesByMate + ' · Tempo: ' + ov.lossesByTimeout + ' · Abandono: ' + ov.lossesByResign + '</span>' +
        '</div>' +
      '</div>' +

      '<section class="pd-card">' +
        '<div class="pd-card__head">' +
          '<div>' +
            '<h3>Linha do tempo dos últimos ' + ov.total + ' jogos</h3>' +
            '<p>Variação de rating e resultados por data</p>' +
          '</div>' +
          '<span class="pd-pill-info">Média de ' + ov.avgMoves + ' lances por jogo</span>' +
        '</div>' +
        '<div class="pd-chart-box">' + renderTimelineSvg(report.timeline) + '</div>' +
      '</section>' +

      '<section class="pd-card">' +
        '<div class="pd-card__head">' +
          '<div>' +
            '<h3>Aberturas mais jogadas</h3>' +
            '<p>Frequência, distribuição Vitória / Empate / Derrota e prioridades de estudo</p>' +
          '</div>' +
        '</div>' +
        '<div class="pd-op-stats-grid">' + openingsHtml + '</div>' +
      '</section>' +

      '<section class="pd-card">' +
        '<div class="pd-card__head">' +
          '<div>' +
            '<h3>Histórico detalhado dos últimos ' + ov.total + ' jogos</h3>' +
            '<p>Data, abertura, lance do roque, entregas de material e acesso direto à revisão</p>' +
          '</div>' +
        '</div>' +
        '<div class="pd-table-wrap">' +
          '<table class="pd-games-table">' +
            '<thead><tr><th>#</th><th>Data</th><th>Cor</th><th>Adversário</th><th>Abertura</th><th>Lances</th><th>Roque</th><th>Entregas</th><th>Resultado</th><th>Ação</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>'
    );
  }

  function renderStyleAndGmsSubTab(report) {
    if (!report || !report.overview.total || !report.gmMatches || !report.gmMatches.length) {
      return renderNoGamesBanner();
    }

    var matches = report.gmMatches;
    var activeGm = matches[0];
    if (dashState.selectedGmId) {
      for (var mIdx = 0; mIdx < matches.length; mIdx++) {
        if (matches[mIdx].id === dashState.selectedGmId) {
          activeGm = matches[mIdx];
          break;
        }
      }
    }
    var isClosest = activeGm.id === matches[0].id;

    // DNA Enxadrístico do usuário (6 eixos)
    var sv = report.styleVector;
    var dnaAxes = [
      { label: 'Solidez', val: sv.solidity },
      { label: 'Agressividade', val: sv.aggression },
      { label: 'Desenvolvimento', val: sv.development },
      { label: 'Precisão', val: sv.precision },
      { label: 'Finais', val: sv.endgame },
      { label: 'Ritmo & Relógio', val: sv.speed }
    ];
    var dnaHtml = dnaAxes.map(function (a) {
      return (
        '<div class="pd-dna-item">' +
          '<div class="pd-dna-item__top"><span>' + a.label + '</span><strong>' + a.val + '/100</strong></div>' +
          '<div class="pd-bar-track"><div class="pd-bar-fill pd-bar-fill--mid" style="width:' + a.val + '%"></div></div>' +
        '</div>'
      );
    }).join('');

    // Seletor visual dos 6 Grandes Mestres (com FOTO REAL + % de afinidade com sua jogabilidade!)
    var gmCardsHtml = matches.map(function (gm, rank) {
      var selected = gm.id === activeGm.id;
      return (
        '<button type="button" class="pd-gm-match-card' + (selected ? ' is-selected' : '') + '" data-pd-select-gm="' + escapeHtml(gm.id) + '">' +
          renderGmPhotoHtml(gm.id, gm.shortName.slice(0, 2), '') +
          '<div class="pd-gm-match-card__info">' +
            '<div class="pd-gm-match-card__top">' +
              '<strong>' + escapeHtml(gm.name) + '</strong>' +
              '<span class="pd-affinity-pill">' + gm.affinityPct + '%</span>' +
            '</div>' +
            '<span class="pd-gm-match-card__role">' + (rank === 0 ? 'Mais parecido com você · ' : '') + escapeHtml(gm.archetype) + '</span>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    var sharedHtml = activeGm.sharedTraits.map(function (s) {
      return '<li>' + escapeHtml(s) + '</li>';
    }).join('');

    var diffsHtml = activeGm.whatYouDoGmDoesnt.map(function (item, idx) {
      return (
        '<div class="pd-magnus-alert">' +
          '<span class="pd-magnus-alert__num">' + (idx + 1) + '</span>' +
          '<div>' +
            '<strong>' + escapeHtml(item.title) + '</strong>' +
            '<p>' + escapeHtml(item.detail) + '</p>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    var barsHtml = activeGm.metrics.map(function (m) {
      var tone = m.gap <= 10 ? 'good' : (m.gap <= 28 ? 'mid' : 'low');
      return (
        '<div class="pd-compare-card">' +
          '<div class="pd-compare-head">' +
            '<strong>' + escapeHtml(m.label) + '</strong>' +
            '<span class="pd-verdict-pill pd-verdict-pill--' + tone + '">' + (m.gap <= 10 ? 'Alinhado' : ('Diferença: -' + m.gap + ' pts')) + '</span>' +
          '</div>' +
          '<div class="pd-compare-row">' +
            '<span class="pd-compare-who">Você</span>' +
            '<div class="pd-bar-track"><div class="pd-bar-fill pd-bar-fill--' + tone + '" style="width:' + Math.max(4, Math.min(100, m.userVal)) + '%"></div></div>' +
            '<span class="pd-compare-val">' + escapeHtml(m.userText) + '</span>' +
          '</div>' +
          '<div class="pd-compare-row">' +
            '<span class="pd-compare-who pd-compare-who--gm">' + escapeHtml(activeGm.shortName) + '</span>' +
            '<div class="pd-bar-track"><div class="pd-bar-fill pd-bar-fill--gold" style="width:' + m.gmVal + '%"></div></div>' +
            '<span class="pd-compare-val pd-compare-val--gold">' + escapeHtml(m.gmText) + '</span>' +
          '</div>' +
          '<p class="pd-compare-note">' + escapeHtml(m.note) + '</p>' +
        '</div>'
      );
    }).join('');

    var strengthsHtml = report.strengths.map(function (s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('');
    var weaknessesHtml = report.weaknesses.map(function (w) { return '<li>' + escapeHtml(w) + '</li>'; }).join('');

    var deepBlock = '';
    if (dashState.deepScanning) {
      deepBlock =
        '<div class="pd-deep-box">' +
          '<div><strong>Analisando partidas com o Motor 0x88...</strong><p>' + escapeHtml(dashState.deepScanProgress) + '</p></div>' +
          '<button type="button" class="btn btn--ghost btn--sm" data-pd-action="cancel-deep">Cancelar</button>' +
        '</div>';
    } else if (dashState.deepScan) {
      var ds = dashState.deepScan;
      deepBlock =
        '<div class="pd-deep-results">' +
          '<div class="pd-deep-kpis">' +
            '<div class="pd-deep-stat"><span>Precisão Média (' + ds.analyzedGames + ' jogos)</span><strong>' + ds.avgAccuracy + '%</strong></div>' +
            '<div class="pd-deep-stat pd-deep-stat--cyan"><span>Brilhantes (!!)</span><strong>' + ds.brilliant + '</strong></div>' +
            '<div class="pd-deep-stat pd-deep-stat--gold"><span>Melhores / Livro</span><strong>' + ds.best + '</strong></div>' +
            '<div class="pd-deep-stat pd-deep-stat--warn"><span>Erros (?)</span><strong>' + ds.mistake + '</strong></div>' +
            '<div class="pd-deep-stat pd-deep-stat--bad"><span>Erros Graves (??)</span><strong>' + ds.blunder + '</strong></div>' +
            '<div class="pd-deep-stat pd-deep-stat--bad"><span>Mates Perdidos</span><strong>' + ds.missedMates + '</strong></div>' +
          '</div>' +
          '<div class="pd-deep-phases">' +
            '<span><strong>Abertura:</strong> ' + (ds.openingAcc !== null ? ds.openingAcc + '%' : '-') + '</span>' +
            '<span><strong>Meio-Jogo:</strong> ' + (ds.middlegameAcc !== null ? ds.middlegameAcc + '%' : '-') + '</span>' +
            '<span><strong>Final:</strong> ' + (ds.endgameAcc !== null ? ds.endgameAcc + '%' : '-') + '</span>' +
          '</div>' +
        '</div>';
    } else {
      deepBlock =
        '<div class="pd-deep-box">' +
          '<div>' +
            '<strong>Análise Tática Profunda (Motor 0x88)</strong>' +
            '<p>Avalia seus últimos 10 jogos para calcular precisão média, erros graves, jogadas brilhantes, mates perdidos e aproveitamento por fase.</p>' +
          '</div>' +
          '<button type="button" class="btn btn--primary btn--md" data-pd-action="run-deep">' + icon('cpu', 15) + ' Rodar Análise Profunda</button>' +
        '</div>';
    }

    return (
      '<section class="pd-card">' +
        '<div class="pd-card__head">' +
          '<div>' +
            '<h3>Personalidades mais parecidas com sua jogabilidade</h3>' +
            '<p>Calculado a partir do seu repertório, ritmo, solidez e agressividade nos últimos ' + report.overview.total + ' jogos. Clique em qualquer Grande Mestre para comparar em detalhes.</p>' +
          '</div>' +
        '</div>' +
        '<div class="pd-dna-grid">' + dnaHtml + '</div>' +
        '<div class="pd-gm-selector-grid">' + gmCardsHtml + '</div>' +
      '</section>' +

      '<section class="pd-card pd-card--gm-focus">' +
        '<div class="pd-gm-focus-head">' +
          renderGmPhotoHtml(activeGm.id, activeGm.shortName.slice(0, 2), 'pd-gm-avatar--lg') +
          '<div class="pd-gm-focus-meta">' +
            '<div class="pd-gm-focus-tags">' +
              '<span class="pd-affinity-pill">' + activeGm.affinityPct + '% de afinidade</span>' +
              (isClosest ? '<span class="pd-verdict-pill pd-verdict-pill--good">Estilo mais próximo do seu</span>' : '') +
            '</div>' +
            '<h3>Você vs ' + escapeHtml(activeGm.name) + '</h3>' +
            '<p>' + escapeHtml(activeGm.styleSummary) + '</p>' +
          '</div>' +
        '</div>' +

        '<div class="pd-gm-shared-box">' +
          '<h4>O que você já tem em comum com ' + escapeHtml(activeGm.shortName) + '</h4>' +
          '<ul class="pd-bullet-list">' + sharedHtml + '</ul>' +
        '</div>' +

        '<div class="pd-gm-diff-section">' +
          '<h4>O que você está fazendo que ' + escapeHtml(activeGm.name) + ' não faz</h4>' +
          '<div class="pd-magnus-list">' + diffsHtml + '</div>' +
        '</div>' +
      '</section>' +

      '<section class="pd-card">' +
        '<div class="pd-card__head">' +
          '<div>' +
            '<h3>Fundamento bruto: Você vs ' + escapeHtml(activeGm.name) + '</h3>' +
            '<p>Comparação técnica direta nos 6 fundamentos essenciais do xadrez</p>' +
          '</div>' +
        '</div>' +
        '<div class="pd-compare-grid">' + barsHtml + '</div>' +
      '</section>' +

      '<div class="pd-two-col">' +
        '<section class="pd-card pd-card--good">' +
          '<h3>Principais acertos</h3>' +
          '<ul class="pd-bullet-list">' + strengthsHtml + '</ul>' +
        '</section>' +
        '<section class="pd-card pd-card--bad">' +
          '<h3>Erros mais recorrentes</h3>' +
          '<ul class="pd-bullet-list">' + weaknessesHtml + '</ul>' +
        '</section>' +
      '</div>' +

      '<section class="pd-card">' +
        '<div class="pd-card__head">' +
          '<div>' +
            '<h3>Raio-X Tático (Motor 0x88)</h3>' +
            '<p>Precisão média, erros graves, jogadas brilhantes e desempenho por fase</p>' +
          '</div>' +
        '</div>' +
        deepBlock +
      '</section>'
    );
  }

  function renderRoadmapSubTab(report) {
    var allOpenings = dashState.engine ? dashState.engine.getAllOpenings() : (global.OPENINGS_DATA || []);
    var road = report && report.eloRoadmap
      ? report.eloRoadmap
      : {
          currentElo: 650,
          nextTarget: 900,
          bandTitle: 'Plano de Evolução de Elo — Fundamentos & Versatilidade',
          pillars: [
            { topicImg: 'img/topics/level-2.svg', tag: 'Tática', title: 'Checklist CCA em todo lance', detail: 'Cheque sempre Cheques, Capturas e Ameaças antes de soltar a peça.' },
            { topicImg: 'img/topics/level-1.svg', tag: 'Abertura', title: 'Desenvolvimento + Roque até o lance 8', detail: 'Controle o centro, desenvolva cavalos e bispos e proteja seu Rei.' },
            { topicImg: 'img/topics/level-6.svg', tag: 'Finais', title: 'Converter vantagens com técnica', detail: 'Simplifique quando estiver em vantagem material e ative o Rei no final.' }
          ]
        };

    var pillarsHtml = road.pillars.map(function (p) {
      return (
        '<div class="pd-pillar-card">' +
          (p.topicImg ? '<div class="pd-pillar-cover"><img src="' + escapeHtml(p.topicImg) + '" alt="' + escapeHtml(p.tag) + '" loading="lazy"/></div>' : '') +
          '<div class="pd-pillar-body">' +
            '<span class="pd-pillar-tag">' + escapeHtml(p.tag) + '</span>' +
            '<h4>' + escapeHtml(p.title) + '</h4>' +
            '<p>' + escapeHtml(p.detail) + '</p>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    var focusIds = [];
    for (var i = 0; i < allOpenings.length; i++) {
      if ((dashState.evolution.ratings[allOpenings[i].id] || 0) >= 2) {
        focusIds.push(allOpenings[i].id);
      }
    }
    if (report && report.openingsStats) {
      for (var j = 0; j < report.openingsStats.length; j++) {
        var oid = report.openingsStats[j].openingId;
        if (oid && focusIds.indexOf(oid) === -1) focusIds.push(oid);
      }
    }
    var defaults = ['london-system', 'caro-kann', 'italian-game', 'queens-gambit'];
    for (var d = 0; d < defaults.length && focusIds.length < 4; d++) {
      if (focusIds.indexOf(defaults[d]) === -1) focusIds.push(defaults[d]);
    }
    focusIds = focusIds.slice(0, 5);

    var arsenalHtml = focusIds.map(function (oid) {
      var op = dashState.engine ? dashState.engine.getOpening(oid) : null;
      var matchup = global.OPENING_MATCHUPS && global.OPENING_MATCHUPS[oid];
      if (!op || !matchup || !matchup.weapons) return '';

      var oppPt = matchup.opponentSide === 'w' ? 'Brancas' : 'Pretas';
      var weaponsList = matchup.weapons.slice(0, 3).map(function (wp) {
        return (
          '<div class="pd-counter-row">' +
            '<div class="pd-counter-row__head">' +
              '<strong>vs ' + escapeHtml(wp.name) + '</strong>' +
              '<span class="eco-tag">' + wp.freqPct + '% · ' + escapeHtml(wp.evalTag) + '</span>' +
            '</div>' +
            '<p class="pd-counter-idea"><strong>Plano das ' + oppPt + ':</strong> ' + escapeHtml(wp.opponentIdea) + '</p>' +
            '<p class="pd-counter-ans"><strong>Sua resposta:</strong> ' + escapeHtml(wp.yourCounter) + '</p>' +
            '<button type="button" class="btn btn--secondary btn--xs" data-pd-train-weapon="' + escapeHtml(oid) + '|' + escapeHtml(wp.id) + '">' + icon('swords', 12) + ' Treinar contra esta linha</button>' +
          '</div>'
        );
      }).join('');

      var masteryVal = dashState.evolution.ratings[oid] || 0;
      var masteryMeta = MASTERY_LEVELS[masteryVal] || MASTERY_LEVELS[0];

      return (
        '<article class="pd-arsenal-card">' +
          '<div class="pd-arsenal-banner">' +
            (op.coverImg ? '<img src="' + escapeHtml(op.coverImg) + '" alt="' + escapeHtml(op.name) + '" loading="lazy"/>' : '') +
            '<div class="pd-arsenal-banner__overlay">' +
              '<span class="eco-tag">' + escapeHtml(op.eco) + ' · ' + (op.side === 'w' ? 'Brancas' : 'Pretas') + '</span>' +
              '<h4>' + escapeHtml(op.name) + '</h4>' +
              '<span class="pd-mastery-chip pd-mastery-chip--' + masteryMeta.cls + '">' + escapeHtml(masteryMeta.label) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="pd-arsenal-body">' +
            '<p class="pd-arsenal-summary">' + escapeHtml(matchup.bestCounterSummary) + '</p>' +
            weaponsList +
          '</div>' +
        '</article>'
      );
    }).join('');

    return (
      '<section class="pd-card">' +
        '<div class="pd-card__head">' +
          '<div>' +
            '<span class="pd-elo-badge">Meta: ' + road.currentElo + ' → ' + road.nextTarget + ' Elo</span>' +
            '<h3>' + escapeHtml(road.bandTitle) + '</h3>' +
            '<p>Plano de treino prático baseado nas suas estatísticas reais</p>' +
          '</div>' +
          '<button type="button" class="btn btn--primary btn--md" data-pd-action="go-course">' + icon('graduation', 15) + ' Abrir Curso de Elo</button>' +
        '</div>' +
        '<div class="pd-pillars-grid">' + pillarsHtml + '</div>' +
      '</section>' +

      '<section class="pd-card">' +
        '<div class="pd-card__head">' +
          '<div>' +
            '<h3>Como jogar contra várias aberturas com o seu repertório</h3>' +
            '<p>Guia prático baseado nas aberturas que você joga ou marcou na sua Curva de Evolução</p>' +
          '</div>' +
        '</div>' +
        '<div class="pd-arsenal-grid">' + arsenalHtml + '</div>' +
      '</section>'
    );
  }

  function renderEvolutionSubTab(report) {
    var openings = dashState.engine ? dashState.engine.getAllOpenings() : (global.OPENINGS_DATA || []);
    var summary = computeEvolutionSummary();
    var hist = dashState.evolution.history;
    var firstPct = hist.length ? hist[0].scorePct : 0;
    var delta = summary.scorePct - firstPct;

    var playedMap = {};
    if (report && report.openingsStats) {
      for (var s = 0; s < report.openingsStats.length; s++) {
        var st = report.openingsStats[s];
        if (st.openingId) {
          if (!playedMap[st.openingId]) playedMap[st.openingId] = { count: 0, wins: 0 };
          playedMap[st.openingId].count += st.count;
          playedMap[st.openingId].wins += st.wins;
        }
      }
    }

    var filtered = openings.filter(function (op) {
      if (dashState.evoFilter === 'w') return op.side === 'w';
      if (dashState.evoFilter === 'b') return op.side === 'b';
      if (dashState.evoFilter === 'started') return (dashState.evolution.ratings[op.id] || 0) > 0;
      return true;
    });

    var cardsHtml = filtered.map(function (op) {
      var curLvl = Number(dashState.evolution.ratings[op.id]) || 0;
      var curMeta = MASTERY_LEVELS[curLvl] || MASTERY_LEVELS[0];
      var played = playedMap[op.id];
      var sigMoves = op.pgn ? op.pgn.split(' ').slice(0, 6).join(' ') : '';

      var levelBtns = MASTERY_LEVELS.map(function (lv) {
        var active = lv.val === curLvl;
        return (
          '<button type="button" class="evo-lvl-btn evo-lvl-btn--' + lv.cls + (active ? ' is-selected' : '') + '" ' +
            'data-evo-opening="' + escapeHtml(op.id) + '" data-evo-level="' + lv.val + '">' +
            escapeHtml(lv.label) +
          '</button>'
        );
      }).join('');

      return (
        '<article class="evo-opening-card evo-opening-card--' + curMeta.cls + '">' +
          '<div class="evo-opening-cover">' +
            (op.coverImg
              ? '<img class="evo-opening-cover__img" src="' + escapeHtml(op.coverImg) + '" alt="' + escapeHtml(op.name) + '" loading="lazy"/>'
              : '<div class="evo-opening-cover__fallback">ECO</div>') +
            '<div class="evo-opening-cover__badges">' +
              '<span class="evo-side-pill evo-side-pill--' + op.side + '">' + (op.side === 'w' ? 'Brancas' : 'Pretas') + '</span>' +
              '<span class="eco-tag">' + escapeHtml(op.eco) + ' · ' + escapeHtml(op.style) + '</span>' +
            '</div>' +
            '<span class="pd-mastery-chip pd-mastery-chip--' + curMeta.cls + ' evo-cover-status">' + escapeHtml(curMeta.label) + '</span>' +
          '</div>' +
          '<div class="evo-opening-body">' +
            '<div class="evo-opening-head">' +
              '<h4>' + escapeHtml(op.name) + '</h4>' +
              '<span class="evo-opening-moves">' + escapeHtml(sigMoves) + '</span>' +
            '</div>' +
            '<p class="evo-opening-desc">' + escapeHtml(op.summary) + '</p>' +
            (played
              ? '<div class="evo-played-chip">Jogada ' + played.count + 'x nos últimos 25 jogos (' + Math.round((played.wins / played.count) * 100) + '% vitórias)</div>'
              : '') +
            '<div class="evo-level-label">Seu nível nesta abertura</div>' +
            '<div class="evo-level-buttons" role="group" aria-label="Nível de familiaridade em ' + escapeHtml(op.name) + '">' +
              levelBtns +
            '</div>' +
            '<div class="evo-opening-footer">' +
              '<button type="button" class="btn btn--secondary btn--xs" data-pd-train-opening="' + escapeHtml(op.id) + '">' + icon('book', 12) + ' Abrir no tabuleiro</button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    return (
      '<section class="pd-card">' +
        '<div class="pd-card__head">' +
          '<div>' +
            '<h3>Curva de evolução das aberturas</h3>' +
            '<p>Marque o quanto você já domina cada abertura para acompanhar sua curva de evolução ao longo das datas.</p>' +
          '</div>' +
          '<div class="evo-hero-score">' +
            '<strong>' + summary.scorePct + '%</strong>' +
            '<span>Domínio Geral' + (delta > 0 ? ' (+' + delta + '%)' : '') + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="evo-summary-pills">' +
          '<span class="evo-stat-pill evo-stat-pill--lvl4">' + summary.mastered + ' Dominada' + (summary.mastered === 1 ? '' : 's') + '</span>' +
          '<span class="evo-stat-pill evo-stat-pill--lvl3">' + summary.comfortable + ' Confortável</span>' +
          '<span class="evo-stat-pill evo-stat-pill--lvl2">' + summary.practicing + ' Praticando</span>' +
          '<span class="evo-stat-pill evo-stat-pill--lvl1">' + summary.learning + ' Iniciando</span>' +
          '<span class="evo-stat-pill evo-stat-pill--lvl0">' + summary.unfamiliar + ' Não conheço</span>' +
        '</div>' +

        '<div class="pd-chart-box">' + renderEvolutionCurveSvg(hist, summary.scorePct) + '</div>' +
      '</section>' +

      '<div class="evo-filter-bar">' +
        '<button type="button" class="evo-filter-btn' + (dashState.evoFilter === 'all' ? ' is-active' : '') + '" data-evo-filter="all">Todas (' + openings.length + ')</button>' +
        '<button type="button" class="evo-filter-btn' + (dashState.evoFilter === 'w' ? ' is-active' : '') + '" data-evo-filter="w">Brancas</button>' +
        '<button type="button" class="evo-filter-btn' + (dashState.evoFilter === 'b' ? ' is-active' : '') + '" data-evo-filter="b">Pretas</button>' +
        '<button type="button" class="evo-filter-btn' + (dashState.evoFilter === 'started' ? ' is-active' : '') + '" data-evo-filter="started">Em evolução (' + (openings.length - summary.unfamiliar) + ')</button>' +
      '</div>' +

      '<div class="evo-openings-grid">' + cardsHtml + '</div>'
    );
  }

  function render() {
    if (!dashState.container) return;

    var profile = dashState.profile;
    var stats = dashState.stats;
    var report = dashState.report;
    var username = (profile && profile.username) || (global.ChessComSync && typeof global.ChessComSync.getUsername === 'function' ? global.ChessComSync.getUsername() : 'miguelmendessi');
    var league = (profile && profile.league) ? '<span class="profile-league-badge">' + escapeHtml(profile.league) + '</span>' : '';
    var avatarHtml = profile && profile.avatar
      ? '<img class="pd-hero-avatar" src="' + escapeHtml(profile.avatar) + '" alt="' + escapeHtml(username) + '"/>'
      : '<div class="pd-hero-avatar pd-hero-avatar--fallback">' + escapeHtml(username.charAt(0).toUpperCase()) + '</div>';

    var eloPills = [];
    if (stats) {
      if (stats.chess_rapid && stats.chess_rapid.last) eloPills.push('<span class="pd-elo-chip">Rápidas <strong>' + stats.chess_rapid.last.rating + '</strong></span>');
      if (stats.chess_blitz && stats.chess_blitz.last) eloPills.push('<span class="pd-elo-chip">Blitz <strong>' + stats.chess_blitz.last.rating + '</strong></span>');
      if (stats.chess_bullet && stats.chess_bullet.last) eloPills.push('<span class="pd-elo-chip">Bullet <strong>' + stats.chess_bullet.last.rating + '</strong></span>');
      if (stats.tactics && stats.tactics.highest) eloPills.push('<span class="pd-elo-chip">Táticas <strong>' + stats.tactics.highest.rating + '</strong></span>');
    }

    var evoSummary = computeEvolutionSummary();
    var closestLabel = report && report.closestGm ? ' (' + report.closestGm.shortName + ')' : '';

    var bodyContent = '';
    if (dashState.activeSubTab === 'overview') bodyContent = renderOverviewSubTab(report);
    else if (dashState.activeSubTab === 'style') bodyContent = renderStyleAndGmsSubTab(report);
    else if (dashState.activeSubTab === 'roadmap') bodyContent = renderRoadmapSubTab(report);
    else bodyContent = renderEvolutionSubTab(report);

    var accountNoticeHtml = dashState.accountNotice
      ? '<span class="pd-account-notice pd-account-notice--' + escapeHtml(dashState.accountNotice.type || 'info') + '">' +
          escapeHtml(dashState.accountNotice.text) +
        '</span>'
      : '';

    dashState.container.innerHTML =
      '<div class="pd-shell">' +
        '<header class="pd-hero">' +
          '<div class="pd-hero__left">' +
            avatarHtml +
            '<div class="pd-hero__meta">' +
              '<div class="pd-hero__title-row">' +
                '<h2>' + escapeHtml(username) + '</h2>' +
                league +
                '<a class="pd-ext-link" href="https://www.chess.com/member/' + encodeURIComponent(username) + '" target="_blank" rel="noopener noreferrer">Chess.com ' + icon('external', 13) + '</a>' +
              '</div>' +
              '<div class="pd-hero__elos">' +
                (eloPills.length ? eloPills.join('') : '<span class="pd-elo-chip">Sincronize com o Chess.com para exibir ratings ao vivo</span>') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="pd-hero__actions">' +
            '<button type="button" class="btn btn--secondary btn--md" data-pd-action="sync">' + icon('refresh', 15) + ' Atualizar Chess.com</button>' +
            '<button type="button" class="btn btn--primary btn--md" data-pd-action="close">' + icon('arrowLeft', 15) + ' Voltar ao Tabuleiro</button>' +
          '</div>' +
        '</header>' +

        '<form class="pd-account-bar" data-pd-account-form="1" autocomplete="off">' +
          '<div class="pd-account-bar__info">' +
            '<span class="pd-account-bar__label">' + icon('user', 14) + ' Trocar conta do Chess.com</span>' +
            '<span class="pd-account-bar__hint">Digite apenas o username (ou cole o link do perfil) para carregar Elo e últimos 25 jogos.</span>' +
          '</div>' +
          '<div class="pd-account-bar__controls">' +
            '<div class="pd-account-input-wrap">' +
              '<span class="pd-account-input-at" aria-hidden="true">@</span>' +
              '<input id="pdAccountUsernameInput" type="text" class="pd-account-input" value="' + escapeHtml(username) + '" ' +
                'placeholder="Ex.: miguelmendessi" aria-label="Username do Chess.com" spellcheck="false" autocomplete="off"' +
                (dashState.switchingAccount ? ' disabled' : '') + ' />' +
            '</div>' +
            '<button type="submit" class="btn btn--primary btn--sm pd-account-submit"' + (dashState.switchingAccount ? ' disabled' : '') + '>' +
              icon('refresh', 13) + ' ' + (dashState.switchingAccount ? 'Trocando...' : 'Atualizar conta') +
            '</button>' +
          '</div>' +
          accountNoticeHtml +
        '</form>' +

        '<nav class="pd-subtabs" role="tablist" aria-label="Seções do Perfil">' +
          '<button type="button" class="pd-subtab' + (dashState.activeSubTab === 'overview' ? ' is-active' : '') + '" data-pd-tab="overview">' + icon('chart', 15) + ' 25 Jogos &amp; Aberturas</button>' +
          '<button type="button" class="pd-subtab' + (dashState.activeSubTab === 'style' ? ' is-active' : '') + '" data-pd-tab="style">' + icon('users', 15) + ' Estilo &amp; GMs' + escapeHtml(closestLabel) + '</button>' +
          '<button type="button" class="pd-subtab' + (dashState.activeSubTab === 'roadmap' ? ' is-active' : '') + '" data-pd-tab="roadmap">' + icon('compass', 15) + ' Plano de Elo &amp; Contra-Aberturas</button>' +
          '<button type="button" class="pd-subtab' + (dashState.activeSubTab === 'evolution' ? ' is-active' : '') + '" data-pd-tab="evolution">' + icon('trend', 15) + ' Evolução (' + evoSummary.scorePct + '%)</button>' +
        '</nav>' +

        '<div class="pd-body">' + bodyContent + '</div>' +
      '</div>';
  }

  function bindContainerEvents() {
    if (!dashState.container) return;

    dashState.container.addEventListener('submit', function (e) {
      var form = e.target.closest('[data-pd-account-form]');
      if (!form) return;
      e.preventDefault();
      if (dashState.switchingAccount) return;

      var input = form.querySelector('#pdAccountUsernameInput');
      var rawVal = input ? input.value.trim() : '';
      if (!rawVal) {
        dashState.accountNotice = { type: 'error', text: 'Digite o username da conta do Chess.com.' };
        render();
        return;
      }

      if (dashState.deepScanning) cancelDeepScan();
      dashState.switchingAccount = true;
      dashState.accountNotice = { type: 'loading', text: 'Carregando perfil e partidas de ' + rawVal + ' no Chess.com...' };
      dashState.profile = null;
      dashState.stats = null;
      dashState.games = [];
      dashState.report = null;
      dashState.deepScan = null;
      render();

      var switchFn = dashState.callbacks.onSwitchAccount;
      if (typeof switchFn === 'function') {
        Promise.resolve(switchFn(rawVal)).then(function (res) {
          dashState.switchingAccount = false;
          if (!res || res.superseded) return;
          if (res.ok) {
            dashState.accountNotice = {
              type: 'ok',
              text: 'Conta atualizada para @' + res.username + ' (' + (res.gamesCount || 0) + ' partida(s) carregada(s)).'
            };
          } else {
            dashState.accountNotice = {
              type: 'error',
              text: res.error || 'Não foi possível carregar essa conta agora.'
            };
          }
          render();
        }).catch(function () {
          dashState.switchingAccount = false;
          dashState.accountNotice = { type: 'error', text: 'Erro ao trocar a conta do Chess.com.' };
          render();
        });
      } else {
        dashState.switchingAccount = false;
        render();
      }
    });

    dashState.container.addEventListener('click', function (e) {
      var tabBtn = e.target.closest('[data-pd-tab]');
      if (tabBtn) {
        dashState.activeSubTab = tabBtn.getAttribute('data-pd-tab');
        render();
        return;
      }

      var gmBtn = e.target.closest('[data-pd-select-gm]');
      if (gmBtn) {
        dashState.selectedGmId = gmBtn.getAttribute('data-pd-select-gm');
        render();
        return;
      }

      var evoFilterBtn = e.target.closest('[data-evo-filter]');
      if (evoFilterBtn) {
        dashState.evoFilter = evoFilterBtn.getAttribute('data-evo-filter');
        render();
        return;
      }

      var evoLvlBtn = e.target.closest('[data-evo-opening]');
      if (evoLvlBtn) {
        var opId = evoLvlBtn.getAttribute('data-evo-opening');
        var lvl = parseInt(evoLvlBtn.getAttribute('data-evo-level'), 10);
        setOpeningMastery(opId, lvl);
        if (dashState.callbacks.onToast) {
          var meta = MASTERY_LEVELS[lvl] || MASTERY_LEVELS[0];
          dashState.callbacks.onToast('Evolução salva: ' + meta.label + '.');
        }
        return;
      }

      var trainOpBtn = e.target.closest('[data-pd-train-opening]');
      if (trainOpBtn) {
        if (dashState.callbacks.onOpenOpening) {
          dashState.callbacks.onOpenOpening(trainOpBtn.getAttribute('data-pd-train-opening'));
        }
        return;
      }

      var trainWpBtn = e.target.closest('[data-pd-train-weapon]');
      if (trainWpBtn) {
        var parts = trainWpBtn.getAttribute('data-pd-train-weapon').split('|');
        if (parts.length === 2 && dashState.callbacks.onTrainWeapon) {
          dashState.callbacks.onTrainWeapon(parts[0], parts[1]);
        }
        return;
      }

      var revBtn = e.target.closest('[data-pd-review-game]');
      if (revBtn) {
        if (dashState.callbacks.onReviewGame) {
          dashState.callbacks.onReviewGame(revBtn.getAttribute('data-pd-review-game'));
        }
        return;
      }

      var actBtn = e.target.closest('[data-pd-action]');
      if (!actBtn) return;
      var act = actBtn.getAttribute('data-pd-action');
      if (act === 'close' && dashState.callbacks.onClose) {
        dashState.callbacks.onClose();
      } else if (act === 'sync' && dashState.callbacks.onSync) {
        dashState.callbacks.onSync();
      } else if (act === 'go-course' && dashState.callbacks.onOpenCourse) {
        dashState.callbacks.onOpenCourse();
      } else if (act === 'run-deep') {
        startDeepScan();
      } else if (act === 'cancel-deep') {
        cancelDeepScan();
      }
    });
  }

  function cancelDeepScan() {
    if (dashState.deepScanHandle) {
      dashState.deepScanHandle.cancel();
      dashState.deepScanHandle = null;
    }
    dashState.deepScanning = false;
    render();
  }

  function startDeepScan() {
    if (dashState.deepScanning || !dashState.games.length || !global.ProfileAnalytics) return;
    dashState.deepScanning = true;
    dashState.deepScanProgress = 'Iniciando análise profunda...';
    render();

    dashState.deepScanHandle = global.ProfileAnalytics.runDeepBatchScanAsync(
      dashState.games,
      dashState.engine,
      function (done, total, g) {
        dashState.deepScanProgress = 'Analisando partida ' + done + ' de ' + total + ' (vs ' + (g.opponentName || 'Oponente') + ')...';
        render();
      },
      function (result) {
        dashState.deepScanning = false;
        dashState.deepScanHandle = null;
        dashState.deepScan = result;
        render();
        if (dashState.callbacks.onToast) {
          dashState.callbacks.onToast('Análise profunda concluída. Precisão média: ' + result.avgAccuracy + '%.');
        }
      }
    );
  }

  function init(config) {
    config = config || {};
    dashState.container = document.getElementById(config.containerId || 'profileDashboardSection');
    dashState.engine = config.engine || null;
    dashState.callbacks = config.callbacks || {};
    loadEvolution();
    bindContainerEvents();
    render();
  }

  function updateData(payload) {
    payload = payload || {};
    if (payload.profile !== undefined) dashState.profile = payload.profile;
    if (payload.stats !== undefined) dashState.stats = payload.stats;
    if (Array.isArray(payload.games)) {
      dashState.games = payload.games;
      dashState.deepScan = null;
      if (global.ProfileAnalytics) {
        dashState.report = global.ProfileAnalytics.analyzeGamesBatch(dashState.games, dashState.engine, dashState.stats);
      }
    }
    render();
  }

  function open(subTab) {
    if (subTab) dashState.activeSubTab = subTab;
    if (!dashState.report && dashState.games.length && global.ProfileAnalytics) {
      dashState.report = global.ProfileAnalytics.analyzeGamesBatch(dashState.games, dashState.engine, dashState.stats);
    }
    render();
  }

  global.ProfileDashboard = {
    init: init,
    updateData: updateData,
    open: open,
    render: render,
    getMasteryLevel: function (openingId) { return dashState.evolution.ratings[openingId] || 0; }
  };
})(window);
