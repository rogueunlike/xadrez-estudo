/**
 * ============================================================================
 * CAMADA DE SETAS SVG (CORES PERSONALIZADAS + BRILHANTE + SETA ENTRELAÇADA BOT)
 * ============================================================================
 * Desenha setas translúcidas precisas sobre o tabuleiro (viewBox 800x800):
 * - Sépia / Marrom (#c19b72): Lance de Livro (abertura convencional estilo Chess.com)
 * - Dourado (#f5c542): Melhor jogada
 * - Azul (#38a1f3): Jogada ótima
 * - Verde (#4cb963): Jogada aceitável
 * - Turquesa (#20c9bd): Jogada brilhante (!!)
 * - Laranja (#f97316): Jogada forçada (sem escape)
 * - Roxo ENTRELAÇADO / TEXTURIZADO: Jogada de Motor / Bot (dupla hélice trançada)
 * - Vermelho (#e75a4d): Lance com erro na revisão
 * - Suporta setas retas e setas em "L" para movimentos de Cavalo
 */

(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  var TIER_COLORS = {
    book_main: { fill: 'rgba(232, 180, 98, 0.96)', stroke: 'rgba(92, 54, 10, 0.78)' },
    book: { fill: 'rgba(193, 155, 114, 0.92)', stroke: 'rgba(72, 48, 22, 0.58)' },
    book_var: { fill: 'rgba(168, 136, 101, 0.68)', stroke: 'rgba(72, 48, 22, 0.46)' },
    best: { fill: 'rgba(245, 197, 66, 0.90)', stroke: 'rgba(110, 78, 8, 0.45)' },
    good: { fill: 'rgba(56, 161, 243, 0.86)', stroke: 'rgba(18, 54, 88, 0.38)' },
    acceptable: { fill: 'rgba(76, 185, 99, 0.84)', stroke: 'rgba(22, 66, 32, 0.38)' },
    brilliant: { fill: 'rgba(32, 201, 189, 0.94)', stroke: 'rgba(8, 72, 68, 0.55)' },
    great: { fill: 'rgba(91, 141, 239, 0.94)', stroke: 'rgba(24, 53, 118, 0.58)' },
    forced: { fill: 'rgba(249, 115, 22, 0.94)', stroke: 'rgba(124, 45, 18, 0.62)' },
    bot: { fill: 'rgba(168, 85, 247, 0.92)', stroke: 'rgba(88, 28, 135, 0.78)' },
    opp_likely: { fill: 'rgba(56, 189, 248, 0.88)', stroke: 'rgba(12, 74, 110, 0.56)' },
    opp_inaccuracy: { fill: 'rgba(245, 158, 11, 0.90)', stroke: 'rgba(120, 53, 15, 0.56)' },
    opp_bad: { fill: 'rgba(239, 68, 68, 0.92)', stroke: 'rgba(127, 29, 29, 0.62)' },
    mistake: { fill: 'rgba(231, 90, 77, 0.86)', stroke: 'rgba(90, 18, 12, 0.45)' },
    correction: { fill: 'rgba(245, 197, 66, 0.96)', stroke: 'rgba(105, 72, 4, 0.55)' },
    user: { fill: 'rgba(255, 170, 0, 0.82)', stroke: 'rgba(95, 55, 0, 0.35)' }
  };

  function BoardArrows(svgElement) {
    this.svg = svgElement;
    this.orientation = 'white';
    this.enabled = true;
    this.suggestions = [];
    this.correctionArrow = null;
    this.mistakeArrow = null;
    this.userArrows = [];
    this.hoveredUci = null;
  }

  BoardArrows.prototype.setOrientation = function (orientation) {
    this.orientation = orientation === 'black' ? 'black' : 'white';
    this.render();
  };

  BoardArrows.prototype.setEnabled = function (enabled) {
    this.enabled = !!enabled;
    this.render();
  };

  BoardArrows.prototype.setSuggestions = function (suggestions) {
    this.suggestions = Array.isArray(suggestions) ? suggestions.slice() : [];
    this.correctionArrow = null;
    this.mistakeArrow = null;
    this.render();
  };

  BoardArrows.prototype.setReviewArrows = function (playedMistake, recommendedBest, bestTier) {
    this.suggestions = [];
    this.mistakeArrow = playedMistake
      ? { from: playedMistake.from, to: playedMistake.to, uci: playedMistake.uci || (playedMistake.from + playedMistake.to), tier: 'mistake' }
      : null;
    this.correctionArrow = recommendedBest
      ? { from: recommendedBest.from, to: recommendedBest.to, uci: recommendedBest.uci || (recommendedBest.from + recommendedBest.to), tier: bestTier || 'best' }
      : null;
    this.render();
  };

  BoardArrows.prototype.setBrilliantArrow = function (move) {
    this.suggestions = [];
    this.mistakeArrow = null;
    this.correctionArrow = move
      ? { from: move.from, to: move.to, uci: move.uci || (move.from + move.to), tier: 'brilliant' }
      : null;
    this.render();
  };

  BoardArrows.prototype.setCorrectionArrow = function (move) {
    this.correctionArrow = move ? { from: move.from, to: move.to, uci: move.uci || (move.from + move.to), tier: 'correction' } : null;
    this.render();
  };

  BoardArrows.prototype.setHoveredUci = function (uci) {
    if (this.hoveredUci === uci) return;
    this.hoveredUci = uci || null;
    this.render();
  };

  BoardArrows.prototype.toggleUserArrow = function (from, to) {
    if (!from || !to || from === to) return;
    var key = from + to;
    var existingIdx = -1;
    for (var i = 0; i < this.userArrows.length; i++) {
      if (this.userArrows[i].from + this.userArrows[i].to === key) {
        existingIdx = i;
        break;
      }
    }
    if (existingIdx !== -1) {
      this.userArrows.splice(existingIdx, 1);
    } else {
      this.userArrows.push({ from: from, to: to, uci: key, tier: 'user' });
    }
    this.render();
  };

  BoardArrows.prototype.clearUserArrows = function () {
    if (this.userArrows.length > 0) {
      this.userArrows = [];
      this.render();
    }
  };

  BoardArrows.prototype.clearAll = function () {
    this.suggestions = [];
    this.correctionArrow = null;
    this.mistakeArrow = null;
    this.userArrows = [];
    this.hoveredUci = null;
    this.render();
  };

  BoardArrows.prototype._squareCenter = function (sq) {
    var file = sq.charCodeAt(0) - 97;
    var rank = parseInt(sq[1], 10) - 1;
    var col = this.orientation === 'white' ? file : 7 - file;
    var row = this.orientation === 'white' ? 7 - rank : rank;
    return {
      x: col * 100 + 50,
      y: row * 100 + 50
    };
  };

  BoardArrows.prototype._isKnightMove = function (from, to) {
    var dx = Math.abs(from.charCodeAt(0) - to.charCodeAt(0));
    var dy = Math.abs(parseInt(from[1], 10) - parseInt(to[1], 10));
    return (dx === 1 && dy === 2) || (dx === 2 && dy === 1);
  };

  // Textura trançada SVG para a ponta e detalhes de setas de Bot / Motor
  BoardArrows.prototype._buildDefs = function () {
    var defs = document.createElementNS(SVG_NS, 'defs');

    var pat = document.createElementNS(SVG_NS, 'pattern');
    pat.setAttribute('id', 'botArrowWeavePattern');
    pat.setAttribute('width', '14');
    pat.setAttribute('height', '14');
    pat.setAttribute('patternUnits', 'userSpaceOnUse');
    pat.setAttribute('patternTransform', 'rotate(45)');

    var bg = document.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('width', '14');
    bg.setAttribute('height', '14');
    bg.setAttribute('fill', '#7e22ce');
    pat.appendChild(bg);

    var stripe1 = document.createElementNS(SVG_NS, 'rect');
    stripe1.setAttribute('x', '0');
    stripe1.setAttribute('y', '0');
    stripe1.setAttribute('width', '4.5');
    stripe1.setAttribute('height', '14');
    stripe1.setAttribute('fill', '#d8b4fe');
    stripe1.setAttribute('fill-opacity', '0.88');
    pat.appendChild(stripe1);

    var stripe2 = document.createElementNS(SVG_NS, 'rect');
    stripe2.setAttribute('x', '7');
    stripe2.setAttribute('y', '0');
    stripe2.setAttribute('width', '3');
    stripe2.setAttribute('height', '14');
    stripe2.setAttribute('fill', '#4c1d95');
    stripe2.setAttribute('fill-opacity', '0.9');
    pat.appendChild(stripe2);

    var cross = document.createElementNS(SVG_NS, 'rect');
    cross.setAttribute('x', '0');
    cross.setAttribute('y', '6');
    cross.setAttribute('width', '14');
    cross.setAttribute('height', '2.4');
    cross.setAttribute('fill', '#f3e8ff');
    cross.setAttribute('fill-opacity', '0.32');
    pat.appendChild(cross);

    defs.appendChild(pat);
    return defs;
  };

  // Constrói duas fitas senoidais verdadeiramente ENTRELAÇADAS (por cima / por baixo alternados!) ao longo de um segmento
  BoardArrows.prototype._appendBraidedSegment = function (group, ax, ay, bx, by, isEmphasized) {
    var dx = bx - ax;
    var dy = by - ay;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 10) return;

    var ux = dx / len;
    var uy = dy / len;
    var px = -uy;
    var py = ux;

    var amp = isEmphasized ? 8.2 : 6.8;
    var halfWave = 24;
    var halfCycles = Math.max(2, Math.round(len / halfWave));
    var strandW = isEmphasized ? 7.8 : 6.5;
    var casingW = strandW + 4.4;

    // 1. Canal translúcido de fundo para legibilidade instantânea sobre casas claras e escuras
    var backChannel = document.createElementNS(SVG_NS, 'line');
    backChannel.setAttribute('x1', ax.toFixed(1));
    backChannel.setAttribute('y1', ay.toFixed(1));
    backChannel.setAttribute('x2', bx.toFixed(1));
    backChannel.setAttribute('y2', by.toFixed(1));
    backChannel.setAttribute('stroke', 'rgba(46, 16, 101, 0.56)');
    backChannel.setAttribute('stroke-width', String(isEmphasized ? 23 : 19));
    backChannel.setAttribute('stroke-linecap', 'round');
    group.appendChild(backChannel);

    function buildWavePath(tStart, tEnd, sign) {
      var steps = 10;
      var parts = [];
      for (var s = 0; s <= steps; s++) {
        var frac = tStart + (tEnd - tStart) * (s / steps);
        var dist = frac * len;
        // Atenua levemente a amplitude bem nas pontas para encaixar limpo na base e na cabeça
        var env = 1;
        if (frac < 0.08) env = frac / 0.08;
        else if (frac > 0.92) env = (1 - frac) / 0.08;
        var offset = sign * Math.sin(frac * halfCycles * Math.PI) * amp * Math.max(0.25, env);
        var x = ax + ux * dist + px * offset;
        var y = ay + uy * dist + py * offset;
        parts.push((s === 0 ? 'M ' : 'L ') + x.toFixed(1) + ' ' + y.toFixed(1));
      }
      return parts.join(' ');
    }

    function appendStrand(d, fillStroke) {
      var casing = document.createElementNS(SVG_NS, 'path');
      casing.setAttribute('d', d);
      casing.setAttribute('fill', 'none');
      casing.setAttribute('stroke', 'rgba(35, 11, 78, 0.92)');
      casing.setAttribute('stroke-width', String(casingW));
      casing.setAttribute('stroke-linecap', 'round');
      casing.setAttribute('stroke-linejoin', 'round');
      group.appendChild(casing);

      var strand = document.createElementNS(SVG_NS, 'path');
      strand.setAttribute('d', d);
      strand.setAttribute('fill', 'none');
      strand.setAttribute('stroke', fillStroke);
      strand.setAttribute('stroke-width', String(strandW));
      strand.setAttribute('stroke-linecap', 'round');
      strand.setAttribute('stroke-linejoin', 'round');
      group.appendChild(strand);
    }

    // 2. Desenha cada meio-ciclo alternando qual fita passa POR CIMA da outra (efeito trançado real!)
    for (var hc = 0; hc < halfCycles; hc++) {
      var t0 = Math.max(0, (hc - 0.06) / halfCycles);
      var t1 = Math.min(1, (hc + 1.06) / halfCycles);
      var dA = buildWavePath(t0, t1, 1);
      var dB = buildWavePath(t0, t1, -1);

      if (hc % 2 === 0) {
        appendStrand(dB, '#9333ea');
        appendStrand(dA, '#e9d5ff');
      } else {
        appendStrand(dA, '#e9d5ff');
        appendStrand(dB, '#a855f7');
      }
    }
  };

  BoardArrows.prototype._appendTexturedBotHead = function (group, tipX, tipY, ux, uy, headLen, headW) {
    var px = -uy;
    var py = ux;
    var bx = tipX - ux * headLen;
    var by = tipY - uy * headLen;
    var hhw = headW / 2;

    var head = document.createElementNS(SVG_NS, 'polygon');
    head.setAttribute('points', [
      tipX.toFixed(1) + ',' + tipY.toFixed(1),
      (bx + px * hhw).toFixed(1) + ',' + (by + py * hhw).toFixed(1),
      (bx - px * hhw).toFixed(1) + ',' + (by - py * hhw).toFixed(1)
    ].join(' '));
    head.setAttribute('fill', 'url(#botArrowWeavePattern)');
    head.setAttribute('stroke', '#f3e8ff');
    head.setAttribute('stroke-width', '3.2');
    head.setAttribute('stroke-linejoin', 'round');
    group.appendChild(head);

    // Detalhe interno geométrico (chevron violeta escuro na ponta)
    var innerTipX = tipX - ux * 13;
    var innerTipY = tipY - uy * 13;
    var innerBx = tipX - ux * (headLen - 7);
    var innerBy = tipY - uy * (headLen - 7);
    var ihw = hhw * 0.42;
    var core = document.createElementNS(SVG_NS, 'polygon');
    core.setAttribute('points', [
      innerTipX.toFixed(1) + ',' + innerTipY.toFixed(1),
      (innerBx + px * ihw).toFixed(1) + ',' + (innerBy + py * ihw).toFixed(1),
      (innerBx - px * ihw).toFixed(1) + ',' + (innerBy - py * ihw).toFixed(1)
    ].join(' '));
    core.setAttribute('fill', 'rgba(46, 16, 101, 0.72)');
    group.appendChild(core);
  };

  BoardArrows.prototype._createBotBraidedStraightArrow = function (p1, p2, isEmphasized, extraClass) {
    var g = document.createElementNS(SVG_NS, 'g');
    if (extraClass) g.setAttribute('class', extraClass);

    var dx = p2.x - p1.x;
    var dy = p2.y - p1.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1) return g;

    var ux = dx / dist;
    var uy = dy / dist;
    var headL = isEmphasized ? 46 : 40;
    var headW = isEmphasized ? 58 : 50;

    var sx = p1.x + ux * 20;
    var sy = p1.y + uy * 20;
    var ex = p2.x - ux * 10;
    var ey = p2.y - uy * 10;
    var bx = ex - ux * (headL - 6);
    var by = ey - uy * (headL - 6);

    this._appendBraidedSegment(g, sx, sy, bx, by, isEmphasized);
    this._appendTexturedBotHead(g, ex, ey, ux, uy, headL, headW);
    return g;
  };

  BoardArrows.prototype._createBotBraidedKnightArrow = function (p1, p2, isEmphasized, extraClass) {
    var g = document.createElementNS(SVG_NS, 'g');
    if (extraClass) g.setAttribute('class', extraClass);

    var dx = p2.x - p1.x;
    var dy = p2.y - p1.y;
    var mid = Math.abs(dx) > Math.abs(dy) ? { x: p2.x, y: p1.y } : { x: p1.x, y: p2.y };

    var headL = isEmphasized ? 46 : 40;
    var headW = isEmphasized ? 58 : 50;

    var d1x = mid.x - p1.x;
    var d1y = mid.y - p1.y;
    var l1 = Math.sqrt(d1x * d1x + d1y * d1y);
    var sx = p1.x + (d1x / l1) * 18;
    var sy = p1.y + (d1y / l1) * 18;

    var d2x = p2.x - mid.x;
    var d2y = p2.y - mid.y;
    var l2 = Math.sqrt(d2x * d2x + d2y * d2y);
    var u2x = d2x / l2;
    var u2y = d2y / l2;

    var tipX = p2.x - u2x * 10;
    var tipY = p2.y - u2y * 10;
    var baseX = tipX - u2x * (headL - 6);
    var baseY = tipY - u2y * (headL - 6);

    this._appendBraidedSegment(g, sx, sy, mid.x, mid.y, isEmphasized);
    this._appendBraidedSegment(g, mid.x, mid.y, baseX, baseY, isEmphasized);

    // Nó circular no joelho da seta em L
    var joint = document.createElementNS(SVG_NS, 'circle');
    joint.setAttribute('cx', mid.x.toFixed(1));
    joint.setAttribute('cy', mid.y.toFixed(1));
    joint.setAttribute('r', isEmphasized ? '10' : '8.5');
    joint.setAttribute('fill', '#c084fc');
    joint.setAttribute('stroke', '#2e1065');
    joint.setAttribute('stroke-width', '3');
    g.appendChild(joint);

    this._appendTexturedBotHead(g, tipX, tipY, u2x, u2y, headL, headW);
    return g;
  };

  BoardArrows.prototype._createStraightArrowPath = function (p1, p2, shaftWidth, headWidth, headLength) {
    var dx = p2.x - p1.x;
    var dy = p2.y - p1.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1) return '';

    var ux = dx / dist;
    var uy = dy / dist;
    var px = -uy;
    var py = ux;

    var startOffset = 22;
    var endOffset = 10;
    var sx = p1.x + ux * startOffset;
    var sy = p1.y + uy * startOffset;
    var ex = p2.x - ux * endOffset;
    var ey = p2.y - uy * endOffset;

    var bx = ex - ux * headLength;
    var by = ey - uy * headLength;

    var hw = shaftWidth / 2;
    var hhw = headWidth / 2;

    var pts = [
      [sx + px * hw, sy + py * hw],
      [bx + px * hw, by + py * hw],
      [bx + px * hhw, by + py * hhw],
      [ex, ey],
      [bx - px * hhw, by - py * hhw],
      [bx - px * hw, by - py * hw],
      [sx - px * hw, sy - py * hw]
    ];

    return 'M ' + pts.map(function (pt) {
      return pt[0].toFixed(1) + ' ' + pt[1].toFixed(1);
    }).join(' L ') + ' Z';
  };

  BoardArrows.prototype._createKnightArrowElements = function (p1, p2, colorObj, isEmphasized, extraClass) {
    var g = document.createElementNS(SVG_NS, 'g');
    if (extraClass) g.setAttribute('class', extraClass);

    var dx = p2.x - p1.x;
    var dy = p2.y - p1.y;

    var mid = Math.abs(dx) > Math.abs(dy) ? { x: p2.x, y: p1.y } : { x: p1.x, y: p2.y };

    var strokeW = isEmphasized ? 25 : 21;
    var headLen = isEmphasized ? 44 : 38;
    var headW = isEmphasized ? 54 : 46;

    var d1x = mid.x - p1.x;
    var d1y = mid.y - p1.y;
    var l1 = Math.sqrt(d1x * d1x + d1y * d1y);
    var sx = p1.x + (d1x / l1) * 20;
    var sy = p1.y + (d1y / l1) * 20;

    var d2x = p2.x - mid.x;
    var d2y = p2.y - mid.y;
    var l2 = Math.sqrt(d2x * d2x + d2y * d2y);
    var u2x = d2x / l2;
    var u2y = d2y / l2;
    var p2x = -u2y;
    var p2y = u2x;

    var tipX = p2.x - u2x * 10;
    var tipY = p2.y - u2y * 10;
    var baseX = tipX - u2x * (headLen - 4);
    var baseY = tipY - u2y * (headLen - 4);

    var linePath = document.createElementNS(SVG_NS, 'path');
    linePath.setAttribute(
      'd',
      'M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) +
      ' L ' + mid.x.toFixed(1) + ' ' + mid.y.toFixed(1) +
      ' L ' + baseX.toFixed(1) + ' ' + baseY.toFixed(1)
    );
    linePath.setAttribute('fill', 'none');
    linePath.setAttribute('stroke', colorObj.fill);
    linePath.setAttribute('stroke-width', String(strokeW));
    linePath.setAttribute('stroke-linecap', 'butt');
    linePath.setAttribute('stroke-linejoin', 'round');

    var head = document.createElementNS(SVG_NS, 'polygon');
    var hhw = headW / 2;
    var hbx = tipX - u2x * headLen;
    var hby = tipY - u2y * headLen;
    var points = [
      tipX.toFixed(1) + ',' + tipY.toFixed(1),
      (hbx + p2x * hhw).toFixed(1) + ',' + (hby + p2y * hhw).toFixed(1),
      (hbx - p2x * hhw).toFixed(1) + ',' + (hby - p2y * hhw).toFixed(1)
    ].join(' ');
    head.setAttribute('points', points);
    head.setAttribute('fill', colorObj.fill);

    g.appendChild(linePath);
    g.appendChild(head);
    return g;
  };

  BoardArrows.prototype._drawArrow = function (arrow, isEmphasized, isDimmed) {
    var p1 = this._squareCenter(arrow.from);
    var p2 = this._squareCenter(arrow.to);
    var isBot = arrow.tier === 'bot' || !!arrow.isBotMove || !!arrow.isRareForHumans;
    var isBookMain = !isBot && !arrow.isForced && (arrow.tier === 'book_main' || ((arrow.tier === 'book' || !!arrow.isBook) && arrow.bookRole === 'main'));
    var isBookVar = !isBot && !arrow.isForced && !isBookMain && (arrow.tier === 'book_var' || ((arrow.tier === 'book' || !!arrow.isBook) && arrow.bookRole === 'alt'));
    var effectiveTier = isBot
      ? 'bot'
      : (arrow.isForced ? 'forced' : (isBookMain ? 'book_main' : (isBookVar ? 'book_var' : arrow.tier)));
    var colorObj = TIER_COLORS[effectiveTier] || TIER_COLORS.best;
    var effectiveEmph = isEmphasized || (isBookMain && !isDimmed);

    var classes = ['board-arrow', 'board-arrow--' + effectiveTier];
    if (effectiveEmph) classes.push('board-arrow--emphasized');
    if (isDimmed) classes.push('board-arrow--dimmed');
    if (isBot) classes.push('board-arrow--bot');

    var el;
    var isKnight = this._isKnightMove(arrow.from, arrow.to);

    if (isBot) {
      // Seta de Motor / Bot: haste em dupla hélice ENTRELAÇADA + ponta com textura trançada!
      el = isKnight
        ? this._createBotBraidedKnightArrow(p1, p2, isEmphasized, classes.join(' '))
        : this._createBotBraidedStraightArrow(p1, p2, isEmphasized, classes.join(' '));
    } else if (isKnight) {
      el = this._createKnightArrowElements(p1, p2, colorObj, effectiveEmph, classes.join(' '));
    } else {
      var shaftW = isBookVar ? (isEmphasized ? 23 : 17) : (effectiveEmph ? 25 : 21);
      var headW = isBookVar ? (isEmphasized ? 50 : 39) : (effectiveEmph ? 54 : 46);
      var headL = isBookVar ? (isEmphasized ? 41 : 33) : (effectiveEmph ? 44 : 38);
      var d = this._createStraightArrowPath(p1, p2, shaftW, headW, headL);
      el = document.createElementNS(SVG_NS, 'path');
      el.setAttribute('d', d);
      el.setAttribute('fill', colorObj.fill);
      el.setAttribute('stroke', colorObj.stroke);
      el.setAttribute('stroke-width', isBookMain ? '2.8' : '2');
      el.setAttribute('stroke-linejoin', 'round');
      el.setAttribute('class', classes.join(' '));
    }

    this.svg.appendChild(el);
  };

  BoardArrows.prototype.render = function () {
    if (!this.svg) return;
    while (this.svg.firstChild) {
      this.svg.removeChild(this.svg.firstChild);
    }

    this.svg.appendChild(this._buildDefs());

    // 1. Setas de análise/orientação
    if (this.enabled && this.suggestions.length > 0) {
      var ordered = this.suggestions.slice().reverse();
      for (var i = 0; i < ordered.length; i++) {
        var s = ordered[i];
        var isEmph = this.hoveredUci && s.uci === this.hoveredUci;
        var isDim = this.hoveredUci && s.uci !== this.hoveredUci;
        this._drawArrow(s, !!isEmph, !!isDim);
      }
    }

    // 2. Seta de erro jogado na revisão (vermelha) e seta de correção (dourada/brilhante por cima)
    if (this.mistakeArrow) {
      this._drawArrow(this.mistakeArrow, false, false);
    }
    if (this.correctionArrow) {
      this._drawArrow(this.correctionArrow, true, false);
    }

    // 3. Setas manuais desenhadas pelo usuário com botão direito
    for (var u = 0; u < this.userArrows.length; u++) {
      this._drawArrow(this.userArrows[u], false, false);
    }
  };

  global.BoardArrows = BoardArrows;
})(window);
