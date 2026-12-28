/**
 * ============================================================================
 * LEITOR LOCAL DE PRINTS DE TABULEIRO DE XADREZ v2 (38 ESTILOS DO CHESS.COM)
 * ============================================================================
 * Pipeline de visão computacional 100% no navegador (zero CORS, funciona em file://):
 * 1. Detecção automática da caixa 8x8 do tabuleiro (print inteiro ou recorte justo)
 * 2. Segmentação adaptativa de peça por inundação a partir das bordas (edge flood-fill)
 *    com limiar dinâmico para fundos lisos, madeira, mármore, vidro e destaque
 * 3. Agrupamento adaptativo de cor (Brancas vs Pretas) por clusterização Otsu/2-médias
 *    sobre todas as peças do tabuleiro (funciona em Glass, Wood, Icy Sea, Bubblegum, etc.)
 * 4. Identificação automática do estilo de arte das peças entre TODOS os 38 conjuntos
 *    oficiais do Chess.com (Neo, Classic, Alpha, Wood, Glass, Gothic, Tournament,
 *    3D Staunton, 3D Wood, 3D Plastic, 8-Bit, Vintage, Marble, Metal, Icy Sea, etc.)
 * 5. Classificação multi-canal usando o estilo detectado:
 *    - Silhueta ajustada 20x20 (Dice)
 *    - Silhueta alinhada na casa 20x20 com tolerância de micro-deslocamento (±1px)
 *    - Correlação cruzada normalizada (NCC) do mapa interno de luminância 16x16
 *      (enxerga a fenda diagonal do Bispo vs olho/focinho/crina do Cavalo!)
 *    - Similaridade de cosseno do gradiente interno 16x16 (invariante à iluminação)
 *    - Perfil vertical de largura, simetria horizontal e desvio do centro de massa
 * 6. Pós-processamento de legalidade + detecção de orientação e vez de jogar
 */

(function (global) {
  'use strict';

  var SQ_SIZE = 48;
  var MASK_SIZE = 20;
  var LUMA_SIZE = 16;
  var PIECE_TYPES = ['p', 'n', 'b', 'r', 'q', 'k'];

  // ==========================================================================
  // UTILITÁRIOS DE COR E ESTATÍSTICA
  // ==========================================================================

  function colorDistSq(r1, g1, b1, r2, g2, b2) {
    var dr = r1 - r2;
    var dg = g1 - g2;
    var db = b1 - b2;
    return dr * dr + dg * dg + db * db;
  }

  function colorDist(r1, g1, b1, r2, g2, b2) {
    return Math.sqrt(colorDistSq(r1, g1, b1, r2, g2, b2));
  }

  function rgbLuma(r, g, b) {
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function medianNum(arr) {
    if (!arr.length) return 0;
    var copy = arr.slice().sort(function (a, b) { return a - b; });
    var mid = copy.length >> 1;
    return copy.length % 2 ? copy[mid] : (copy[mid - 1] + copy[mid]) * 0.5;
  }

  function percentileNum(arr, p) {
    if (!arr.length) return 0;
    var copy = arr.slice().sort(function (a, b) { return a - b; });
    var idx = Math.max(0, Math.min(copy.length - 1, Math.floor(copy.length * p)));
    return copy[idx];
  }

  function medianRgb(samples) {
    if (!samples.length) return [128, 128, 128];
    var rs = [], gs = [], bs = [];
    for (var i = 0; i < samples.length; i++) {
      rs.push(samples[i][0]);
      gs.push(samples[i][1]);
      bs.push(samples[i][2]);
    }
    return [medianNum(rs), medianNum(gs), medianNum(bs)];
  }

  // ==========================================================================
  // DECODIFICADOR DO BANCO OFICIAL DE 38 ESTILOS DO CHESS.COM
  // ==========================================================================

  var decodedStyleBank = null;

  function decodeBitMaskHex(hex, totalBits) {
    var out = new Uint8Array(totalBits);
    var pos = 0;
    for (var i = 0; i < hex.length && pos < totalBits; i++) {
      var v = parseInt(hex.charAt(i), 16);
      out[pos++] = (v >> 3) & 1;
      if (pos < totalBits) out[pos++] = (v >> 2) & 1;
      if (pos < totalBits) out[pos++] = (v >> 1) & 1;
      if (pos < totalBits) out[pos++] = v & 1;
    }
    return out;
  }

  function flipGridHorizontal(arr, size) {
    var out = new arr.constructor(size * size);
    for (var y = 0; y < size; y++) {
      var row = y * size;
      for (var x = 0; x < size; x++) {
        out[row + x] = arr[row + (size - 1 - x)];
      }
    }
    return out;
  }

  function computeSymAndProfile(mask, size) {
    var widthProfile = new Float32Array(size);
    var symMatch = 0;
    var symTotal = 0;
    var topSumX = 0, topCnt = 0;
    var botSumX = 0, botCnt = 0;
    var halfY = size >> 1;

    for (var y = 0; y < size; y++) {
      var row = y * size;
      var lx = size, rx = -1;
      for (var x = 0; x < size; x++) {
        var v = mask[row + x];
        var mv = mask[row + (size - 1 - x)];
        if (v || mv) {
          symTotal++;
          if (v && mv) symMatch++;
        }
        if (v) {
          if (x < lx) lx = x;
          if (x > rx) rx = x;
          if (y < halfY) { topSumX += x; topCnt++; }
          else { botSumX += x; botCnt++; }
        }
      }
      widthProfile[y] = rx >= lx ? (rx - lx + 1) / size : 0;
    }

    var symScore = symTotal > 0 ? symMatch / symTotal : 1;
    var topCx = topCnt > 0 ? (topSumX / topCnt) / size : 0.5;
    var botCx = botCnt > 0 ? (botSumX / botCnt) / size : 0.5;
    var centroidSkew = Math.abs(topCx - botCx);

    return {
      widthProfile: widthProfile,
      symScore: symScore,
      centroidSkew: centroidSkew
    };
  }

  function computeGradientGrid(lumaVals, validMask, size) {
    var grad = new Float32Array(size * size);
    var normSq = 0;
    for (var y = 1; y < size - 1; y++) {
      var row = y * size;
      for (var x = 1; x < size - 1; x++) {
        var idx = row + x;
        if (!validMask[idx]) continue;
        // Só calcula gradiente estritamente interno (evita confundir com o contorno externo!)
        if (!validMask[idx - 1] || !validMask[idx + 1] || !validMask[idx - size] || !validMask[idx + size]) {
          continue;
        }
        var gx = lumaVals[idx + 1] - lumaVals[idx - 1];
        var gy = lumaVals[idx + size] - lumaVals[idx - size];
        var mag = Math.sqrt(gx * gx + gy * gy);
        grad[idx] = mag;
        normSq += mag * mag;
      }
    }
    var norm = Math.sqrt(normSq);
    if (norm > 1e-5) {
      for (var i = 0; i < grad.length; i++) grad[i] /= norm;
    }
    return { grad: grad, energy: norm };
  }

  function decodeLumaHex(hex, size) {
    var len = size * size;
    var raw = new Float32Array(len);
    var valid = new Uint8Array(len);
    var sum = 0, cnt = 0;
    for (var i = 0; i < len && i < hex.length; i++) {
      var q = parseInt(hex.charAt(i), 16);
      if (q > 0) {
        valid[i] = 1;
        var val = (q - 8) / 7; // [-1, +1]
        raw[i] = val;
        sum += val;
        cnt++;
      }
    }
    var mean = cnt > 0 ? sum / cnt : 0;
    var varSum = 0;
    for (var j = 0; j < len; j++) {
      if (valid[j]) {
        raw[j] -= mean;
        varSum += raw[j] * raw[j];
      }
    }
    var std = cnt > 0 ? Math.sqrt(varSum / cnt) : 1;
    if (std < 0.05) std = 0.05;
    for (var k = 0; k < len; k++) {
      if (valid[k]) raw[k] /= std;
    }
    var gObj = computeGradientGrid(raw, valid, size);
    return {
      luma: raw,
      valid: valid,
      grad: gObj.grad,
      gradEnergy: gObj.energy
    };
  }

  function buildDecodedPieceTemplate(rawPiece, color, type, flipped) {
    var normMask = decodeBitMaskHex(rawPiece.m, MASK_SIZE * MASK_SIZE);
    var sqMask = decodeBitMaskHex(rawPiece.s, MASK_SIZE * MASK_SIZE);
    var lumaObj = decodeLumaHex(rawPiece.l, LUMA_SIZE);

    if (flipped) {
      normMask = flipGridHorizontal(normMask, MASK_SIZE);
      sqMask = flipGridHorizontal(sqMask, MASK_SIZE);
      var fLuma = flipGridHorizontal(lumaObj.luma, LUMA_SIZE);
      var fValid = flipGridHorizontal(lumaObj.valid, LUMA_SIZE);
      var fgObj = computeGradientGrid(fLuma, fValid, LUMA_SIZE);
      lumaObj = { luma: fLuma, valid: fValid, grad: fgObj.grad, gradEnergy: fgObj.energy };
    }

    var sp = computeSymAndProfile(normMask, MASK_SIZE);
    var b = rawPiece.b || [100, 100, 900, 900];
    var wRatio = (b[2] - b[0]) / 1000;
    var hRatio = (b[3] - b[1]) / 1000;
    var normPop = 0, sqPop = 0;
    for (var i = 0; i < normMask.length; i++) {
      normPop += normMask[i];
      sqPop += sqMask[i];
    }

    return {
      color: color,
      type: type,
      flipped: !!flipped,
      normMask: normMask,
      normPop: normPop,
      sqMask: sqMask,
      sqPop: sqPop,
      luma: lumaObj.luma,
      lumaValid: lumaObj.valid,
      grad: lumaObj.grad,
      gradEnergy: lumaObj.gradEnergy,
      widthProfile: sp.widthProfile,
      symScore: sp.symScore,
      centroidSkew: sp.centroidSkew,
      widthRatio: wRatio,
      heightRatio: hRatio,
      topYRatio: b[1] / 1000,
      avgIntLuma: typeof rawPiece.v === 'number' ? rawPiece.v : (color === 'w' ? 220 : 50)
    };
  }

  function ensureStyleBank() {
    if (decodedStyleBank) return decodedStyleBank;
    decodedStyleBank = [];

    var rawBank = global.CHESSCOM_PIECE_TEMPLATES;
    if (rawBank && Array.isArray(rawBank.styles) && rawBank.styles.length > 0) {
      for (var i = 0; i < rawBank.styles.length; i++) {
        var st = rawBank.styles[i];
        if (!st || !st.pieces) continue;
        var byColor = { w: [], b: [] };
        var wLumaSum = 0, wCnt = 0, bLumaSum = 0, bCnt = 0;

        for (var ci = 0; ci < 2; ci++) {
          var col = ci === 0 ? 'w' : 'b';
          for (var ti = 0; ti < PIECE_TYPES.length; ti++) {
            var tp = PIECE_TYPES[ti];
            var key = col + tp;
            var rp = st.pieces[key];
            if (!rp) continue;
            var dec = buildDecodedPieceTemplate(rp, col, tp, false);
            byColor[col].push(dec);
            if (col === 'w') { wLumaSum += dec.avgIntLuma; wCnt++; }
            else { bLumaSum += dec.avgIntLuma; bCnt++; }
            // Para Cavalos (ou qualquer peça fortemente assimétrica), também registra espelho horizontal
            if (tp === 'n' || dec.symScore < 0.78) {
              byColor[col].push(buildDecodedPieceTemplate(rp, col, tp, true));
            }
          }
        }

        if (byColor.w.length >= 6 && byColor.b.length >= 6) {
          decodedStyleBank.push({
            id: st.id,
            name: st.name || st.id,
            byColor: byColor,
            whiteLumaMean: wCnt > 0 ? wLumaSum / wCnt : 220,
            blackLumaMean: bCnt > 0 ? bLumaSum / bCnt : 50
          });
        }
      }
    }

    // Fallback procedural de emergência caso piece-templates-data.js não tenha sido carregado
    if (!decodedStyleBank.length) {
      decodedStyleBank.push(buildFallbackProceduralStyle());
    }

    return decodedStyleBank;
  }

  function buildFallbackProceduralStyle() {
    var c = document.createElement('canvas');
    c.width = SQ_SIZE;
    c.height = SQ_SIZE;
    var ctx = c.getContext('2d');
    var byColor = { w: [], b: [] };

    function drawBasic(type) {
      ctx.clearRect(0, 0, SQ_SIZE, SQ_SIZE);
      ctx.fillStyle = '#ffffff';
      var cx = 24;
      if (type === 'p') {
        ctx.beginPath(); ctx.arc(cx, 17, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - 5, 23); ctx.lineTo(cx - 12, 39); ctx.lineTo(cx + 12, 39); ctx.lineTo(cx + 5, 23); ctx.closePath(); ctx.fill();
        ctx.fillRect(cx - 13, 38, 26, 5);
      } else if (type === 'r') {
        ctx.fillRect(cx - 12, 10, 5, 6); ctx.fillRect(cx - 3, 10, 6, 6); ctx.fillRect(cx + 7, 10, 5, 6);
        ctx.fillRect(cx - 12, 15, 24, 5); ctx.fillRect(cx - 10, 19, 20, 18); ctx.fillRect(cx - 14, 37, 28, 6);
      } else if (type === 'n') {
        ctx.beginPath();
        ctx.moveTo(cx - 13, 42); ctx.lineTo(cx + 14, 42); ctx.lineTo(cx + 13, 36);
        ctx.bezierCurveTo(cx + 14, 21, cx + 10, 11, cx + 1, 8);
        ctx.lineTo(cx - 2, 5); ctx.lineTo(cx - 6, 10);
        ctx.bezierCurveTo(cx - 11, 14, cx - 15, 21, cx - 14, 25);
        ctx.bezierCurveTo(cx - 11, 28, cx - 6, 26, cx - 3, 23);
        ctx.bezierCurveTo(cx - 8, 29, cx - 12, 34, cx - 13, 37);
        ctx.closePath(); ctx.fill();
      } else if (type === 'b') {
        ctx.beginPath(); ctx.arc(cx, 7.5, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx, 10); ctx.bezierCurveTo(cx + 11, 15, cx + 11, 26, cx + 6, 33);
        ctx.lineTo(cx - 6, 33); ctx.bezierCurveTo(cx - 11, 26, cx - 11, 15, cx, 10); ctx.closePath(); ctx.fill();
        ctx.fillRect(cx - 14, 37, 28, 6);
      } else if (type === 'q') {
        ctx.beginPath(); ctx.moveTo(cx - 16, 13); ctx.lineTo(cx - 9, 25); ctx.lineTo(cx - 8, 10); ctx.lineTo(cx - 3, 24);
        ctx.lineTo(cx, 8); ctx.lineTo(cx + 3, 24); ctx.lineTo(cx + 8, 10); ctx.lineTo(cx + 9, 25); ctx.lineTo(cx + 16, 13);
        ctx.lineTo(cx + 12, 37); ctx.lineTo(cx - 12, 37); ctx.closePath(); ctx.fill();
        ctx.fillRect(cx - 14, 37, 28, 6);
      } else {
        ctx.fillRect(cx - 2.3, 4.5, 4.6, 11); ctx.fillRect(cx - 6.8, 7.5, 13.6, 4.2);
        ctx.beginPath(); ctx.moveTo(cx, 15.5); ctx.bezierCurveTo(cx + 7, 12.5, cx + 16, 15.5, cx + 15, 26);
        ctx.lineTo(cx + 11, 37); ctx.lineTo(cx - 11, 37); ctx.lineTo(cx - 15, 26);
        ctx.bezierCurveTo(cx - 16, 15.5, cx - 7, 12.5, cx, 15.5); ctx.closePath(); ctx.fill();
        ctx.fillRect(cx - 14, 37, 28, 6);
      }
    }

    for (var t = 0; t < PIECE_TYPES.length; t++) {
      var tp = PIECE_TYPES[t];
      drawBasic(tp);
      var imgData = ctx.getImageData(0, 0, SQ_SIZE, SQ_SIZE).data;
      var mask = new Uint8Array(SQ_SIZE * SQ_SIZE);
      var luma = new Float32Array(SQ_SIZE * SQ_SIZE);
      for (var i = 0; i < SQ_SIZE * SQ_SIZE; i++) {
        mask[i] = imgData[i * 4 + 3] > 110 ? 1 : 0;
        luma[i] = 200;
      }
      var feat = extractSquareFeatures(mask, luma, SQ_SIZE);
      if (!feat) continue;
      for (var ci = 0; ci < 2; ci++) {
        var col = ci === 0 ? 'w' : 'b';
        var obj = {
          color: col, type: tp, flipped: false,
          normMask: feat.normMask, normPop: feat.normPop,
          sqMask: feat.sqMask, sqPop: feat.sqPop,
          luma: feat.luma, lumaValid: feat.lumaValid,
          grad: feat.grad, gradEnergy: feat.gradEnergy,
          widthProfile: feat.widthProfile, symScore: feat.symScore,
          centroidSkew: feat.centroidSkew, widthRatio: feat.widthRatio,
          heightRatio: feat.heightRatio, topYRatio: feat.topYRatio,
          avgIntLuma: col === 'w' ? 220 : 48
        };
        byColor[col].push(obj);
      }
    }

    return { id: 'neo', name: 'Neo (Padrão)', byColor: byColor, whiteLumaMean: 220, blackLumaMean: 48 };
  }

  // ==========================================================================
  // EXTRAÇÃO DE RECURSOS MULTI-CANAL DA CASA OBSERVADA NO PRINT
  // ==========================================================================

  function extractSquareFeatures(mask, lumaMap, size) {
    var minX = size, maxX = -1, minY = size, maxY = -1;
    var count = 0;
    for (var y = 0; y < size; y++) {
      var rowOff = y * size;
      for (var x = 0; x < size; x++) {
        if (mask[rowOff + x]) {
          count++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (count === 0 || maxX <= minX || maxY <= minY) return null;

    var bw = maxX - minX + 1;
    var bh = maxY - minY + 1;

    // 1. Silhueta ajustada 20x20 (tight bbox)
    var normMask = new Uint8Array(MASK_SIZE * MASK_SIZE);
    var normPop = 0;
    for (var ny = 0; ny < MASK_SIZE; ny++) {
      var sy = Math.min(maxY, minY + Math.floor((ny + 0.5) * bh / MASK_SIZE));
      var sOff = sy * size;
      var nOff = ny * MASK_SIZE;
      for (var nx = 0; nx < MASK_SIZE; nx++) {
        var sx = Math.min(maxX, minX + Math.floor((nx + 0.5) * bw / MASK_SIZE));
        if (mask[sOff + sx]) {
          normMask[nOff + nx] = 1;
          normPop++;
        }
      }
    }

    // 2. Silhueta alinhada na casa 20x20 (preserva altura/largura exatas relativas à casa)
    var sqMask = new Uint8Array(MASK_SIZE * MASK_SIZE);
    var sqPop = 0;
    for (var gy = 0; gy < MASK_SIZE; gy++) {
      var qy = Math.min(size - 1, Math.floor((gy + 0.5) * size / MASK_SIZE));
      var qRow = qy * size;
      var gRow = gy * MASK_SIZE;
      for (var gx = 0; gx < MASK_SIZE; gx++) {
        var qx = Math.min(size - 1, Math.floor((gx + 0.5) * size / MASK_SIZE));
        if (mask[qRow + qx]) {
          sqMask[gRow + gx] = 1;
          sqPop++;
        }
      }
    }

    // 3. Mapa interno de luminância normalizada 16x16 (captura corte diagonal do Bispo, olho/focinho do Cavalo, coroa da Dama!)
    var lumaGrid = new Float32Array(LUMA_SIZE * LUMA_SIZE);
    var lumaValid = new Uint8Array(LUMA_SIZE * LUMA_SIZE);
    var sumL = 0, validCnt = 0;

    for (var ly = 0; ly < LUMA_SIZE; ly++) {
      var y0 = minY + Math.floor(ly * bh / LUMA_SIZE);
      var y1 = Math.min(maxY, minY + Math.floor((ly + 1) * bh / LUMA_SIZE) - 1);
      if (y1 < y0) y1 = y0;
      for (var lx = 0; lx < LUMA_SIZE; lx++) {
        var x0 = minX + Math.floor(lx * bw / LUMA_SIZE);
        var x1 = Math.min(maxX, minX + Math.floor((lx + 1) * bw / LUMA_SIZE) - 1);
        if (x1 < x0) x1 = x0;

        var acc = 0, cnt = 0;
        for (var py = y0; py <= y1; py++) {
          var pRow = py * size;
          for (var px = x0; px <= x1; px++) {
            if (mask[pRow + px]) {
              acc += lumaMap[pRow + px];
              cnt++;
            }
          }
        }
        var cIdx = ly * LUMA_SIZE + lx;
        if (cnt > 0) {
          var avg = acc / cnt;
          lumaGrid[cIdx] = avg;
          lumaValid[cIdx] = 1;
          sumL += avg;
          validCnt++;
        }
      }
    }

    var meanL = validCnt > 0 ? sumL / validCnt : 128;
    var varSum = 0;
    for (var li = 0; li < lumaGrid.length; li++) {
      if (lumaValid[li]) {
        lumaGrid[li] -= meanL;
        varSum += lumaGrid[li] * lumaGrid[li];
      }
    }
    var stdL = validCnt > 0 ? Math.sqrt(varSum / validCnt) : 1;
    if (stdL < 8) stdL = 8;
    for (var lk = 0; lk < lumaGrid.length; lk++) {
      if (lumaValid[lk]) lumaGrid[lk] /= stdL;
    }

    var gObj = computeGradientGrid(lumaGrid, lumaValid, LUMA_SIZE);
    var sp = computeSymAndProfile(normMask, MASK_SIZE);

    return {
      normMask: normMask,
      normPop: normPop,
      sqMask: sqMask,
      sqPop: sqPop,
      luma: lumaGrid,
      lumaValid: lumaValid,
      grad: gObj.grad,
      gradEnergy: gObj.energy,
      widthProfile: sp.widthProfile,
      symScore: sp.symScore,
      centroidSkew: sp.centroidSkew,
      heightRatio: bh / size,
      widthRatio: bw / size,
      areaRatio: count / (size * size),
      topYRatio: minY / size
    };
  }

  // ==========================================================================
  // MÉTRICAS DE SIMILARIDADE MULTI-CANAL & IDENTIFICAÇÃO DE ESTILO DO CHESS.COM
  // ==========================================================================

  function fastDice(a, popA, b, popB) {
    var denom = popA + popB;
    if (denom <= 0) return 0;
    var inter = 0;
    for (var i = 0; i < a.length; i++) {
      inter += a[i] & b[i];
    }
    return (2 * inter) / denom;
  }

  function shiftedSqDice(a, popA, b, popB) {
    var denom = popA + popB;
    if (denom <= 0) return 0;
    var bestInter = 0;
    var shifts = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
    for (var s = 0; s < shifts.length; s++) {
      var dx = shifts[s][0];
      var dy = shifts[s][1];
      var inter = 0;
      var yMin = dy < 0 ? -dy : 0;
      var yMax = dy > 0 ? MASK_SIZE - dy : MASK_SIZE;
      var xMin = dx < 0 ? -dx : 0;
      var xMax = dx > 0 ? MASK_SIZE - dx : MASK_SIZE;
      for (var y = yMin; y < yMax; y++) {
        var rA = y * MASK_SIZE;
        var rB = (y + dy) * MASK_SIZE + dx;
        for (var x = xMin; x < xMax; x++) {
          if (a[rA + x] && b[rB + x]) inter++;
        }
      }
      if (inter > bestInter) bestInter = inter;
    }
    return (2 * bestInter) / denom;
  }

  function lumaNccSimilarity(lumaA, valA, lumaB, valB) {
    var dot = 0, sqA = 0, sqB = 0, overlap = 0;
    for (var i = 0; i < lumaA.length; i++) {
      if (valA[i] && valB[i]) {
        var a = lumaA[i];
        var b = lumaB[i];
        dot += a * b;
        sqA += a * a;
        sqB += b * b;
        overlap++;
      }
    }
    if (overlap < 18 || sqA < 1e-4 || sqB < 1e-4) return 0.5;
    var corr = dot / Math.sqrt(sqA * sqB); // [-1, 1]
    return Math.max(0, Math.min(1, (corr + 1) * 0.5));
  }

  function cosineGradSim(gradA, gradB) {
    var dot = 0;
    for (var i = 0; i < gradA.length; i++) {
      dot += gradA[i] * gradB[i];
    }
    return Math.max(0, Math.min(1, dot));
  }

  function profileSimilarity(p1, p2) {
    var diffSum = 0;
    for (var i = 0; i < p1.length; i++) {
      diffSum += Math.abs(p1[i] - p2[i]);
    }
    return Math.max(0, 1 - (diffSum / p1.length) * 1.45);
  }

  function scoreFeatAgainstTemplate(feat, tpl, useShift) {
    var normDice = fastDice(feat.normMask, feat.normPop, tpl.normMask, tpl.normPop);
    var sqDice = useShift
      ? shiftedSqDice(feat.sqMask, feat.sqPop, tpl.sqMask, tpl.sqPop)
      : fastDice(feat.sqMask, feat.sqPop, tpl.sqMask, tpl.sqPop);
    var lumaSim = lumaNccSimilarity(feat.luma, feat.lumaValid, tpl.luma, tpl.lumaValid);
    var gradSim = (feat.gradEnergy > 0.25 && tpl.gradEnergy > 0.25)
      ? cosineGradSim(feat.grad, tpl.grad)
      : 0.5;
    var profSim = profileSimilarity(feat.widthProfile, tpl.widthProfile);

    var sizeDiff = Math.abs(feat.heightRatio - tpl.heightRatio) + Math.abs(feat.widthRatio - tpl.widthRatio);
    var sizeSim = Math.max(0, 1 - sizeDiff * 1.6);

    var symDiff = Math.abs(feat.symScore - tpl.symScore);
    var symBonus = symDiff <= 0.07 ? 0.04 : (symDiff >= 0.16 ? -0.09 : 0);

    var skewDiff = Math.abs(feat.centroidSkew - tpl.centroidSkew);
    var skewPen = skewDiff > 0.08 ? -0.045 : 0;

    return (
      normDice * 0.29 +
      sqDice * 0.23 +
      lumaSim * 0.23 +
      gradSim * 0.11 +
      profSim * 0.08 +
      sizeSim * 0.06 +
      symBonus +
      skewPen
    );
  }

  function rankCellInStyle(cell, style, useShift) {
    var tpls = style.byColor[cell.color] || style.byColor.w;
    var bestByType = { p: -99, n: -99, b: -99, r: -99, q: -99, k: -99 };

    for (var i = 0; i < tpls.length; i++) {
      var tpl = tpls[i];
      var sc = scoreFeatAgainstTemplate(cell.feat, tpl, useShift);
      if (sc > bestByType[tpl.type]) {
        bestByType[tpl.type] = sc;
      }
    }

    return PIECE_TYPES.map(function (tp) {
      return { type: tp, score: bestByType[tp] };
    }).sort(function (a, b) { return b.score - a.score; });
  }

  function detectBestPieceStyle(cells, forcedStyleId) {
    var bank = ensureStyleBank();

    if (forcedStyleId && forcedStyleId !== 'auto') {
      for (var fi = 0; fi < bank.length; fi++) {
        if (bank[fi].id === forcedStyleId) {
          return {
            style: bank[fi],
            styleConfidence: 100,
            topStyles: [{ id: bank[fi].id, name: bank[fi].name, score: 100 }]
          };
        }
      }
    }

    var occupied = [];
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        if (!cells[r][c].empty && cells[r][c].feat) {
          occupied.push({ cell: cells[r][c], r: r, c: c });
        }
      }
    }

    if (!occupied.length) {
      return {
        style: bank[0],
        styleConfidence: 50,
        topStyles: [{ id: bank[0].id, name: bank[0].name, score: 50 }]
      };
    }

    // Avalia TODOS os 38 estilos do Chess.com em conjunto sobre o tabuleiro inteiro!
    var styleScores = [];
    for (var si = 0; si < bank.length; si++) {
      var st = bank[si];
      var sumTop = 0;
      var sumMargin = 0;
      var wKings = 0, bKings = 0;
      var illegalBackRankPawns = 0;
      var counts = { wp: 0, wn: 0, wb: 0, wr: 0, wq: 0, wk: 0, bp: 0, bn: 0, bb: 0, br: 0, bq: 0, bk: 0 };

      for (var oi = 0; oi < occupied.length; oi++) {
        var oc = occupied[oi];
        var ranked = rankCellInStyle(oc.cell, st, false);
        var top1 = ranked[0];
        var top2 = ranked[1];
        sumTop += top1.score;
        sumMargin += Math.max(0, top1.score - top2.score);

        var key = oc.cell.color + top1.type;
        counts[key] = (counts[key] || 0) + 1;
        if (top1.type === 'k') {
          if (oc.cell.color === 'w') wKings++;
          else bKings++;
        }
        if (top1.type === 'p' && (oc.r === 0 || oc.r === 7)) {
          illegalBackRankPawns++;
        }
      }

      var avgTop = sumTop / occupied.length;
      var avgMargin = sumMargin / occupied.length;

      // Bônus/penalidades de consistência legal global do tabuleiro
      var legalityAdj = 0;
      if (wKings === 1) legalityAdj += 0.018;
      else legalityAdj -= 0.024;
      if (bKings === 1) legalityAdj += 0.018;
      else legalityAdj -= 0.024;
      legalityAdj -= illegalBackRankPawns * 0.025;
      if (counts.wp > 8 || counts.bp > 8) legalityAdj -= 0.03;
      if (counts.wr > 2 || counts.br > 2) legalityAdj -= 0.012;
      if (counts.wn > 2 || counts.bn > 2) legalityAdj -= 0.012;
      if (counts.wb > 2 || counts.bb > 2) legalityAdj -= 0.012;

      // Prior discreto para estilos mais populares no Chess.com apenas em empates técnicos (< 0.008)
      var popularTieBreak = st.id === 'neo' ? 0.007 : ((st.id === 'classic' || st.id === 'alpha' || st.id === 'wood' || st.id === 'game_room' || st.id === 'glass') ? 0.004 : 0);

      var totalScore = avgTop + avgMargin * 0.65 + legalityAdj + popularTieBreak;
      styleScores.push({
        style: st,
        id: st.id,
        name: st.name,
        avgTop: avgTop,
        avgMargin: avgMargin,
        totalScore: totalScore
      });
    }

    styleScores.sort(function (a, b) { return b.totalScore - a.totalScore; });
    var winner = styleScores[0];
    var runnerUp = styleScores[1];
    var gap = runnerUp ? Math.max(0, winner.totalScore - runnerUp.totalScore) : 0.1;
    var styleConf = Math.max(48, Math.min(99, Math.round(winner.avgTop * 96 + Math.min(18, gap * 220))));

    return {
      style: winner.style,
      styleConfidence: styleConf,
      topStyles: styleScores.slice(0, 4).map(function (s) {
        return { id: s.id, name: s.name, score: Math.round(s.avgTop * 100) };
      })
    };
  }

  // ==========================================================================
  // CLUSTERIZAÇÃO ADAPTATIVA DE COR (BRANCAS VS PRETAS NO TABULEIRO INTEIRO)
  // ==========================================================================

  function assignAdaptivePieceColors(cells) {
    var occ = [];
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        if (!cells[r][c].empty) occ.push(cells[r][c]);
      }
    }
    if (occ.length < 2) return;

    // 2-médias 1D sobre a luminância interna (p60) de todas as peças do tabuleiro
    var minL = 255, maxL = 0;
    for (var i = 0; i < occ.length; i++) {
      var v = occ[i].colorMetric;
      if (v < minL) minL = v;
      if (v > maxL) maxL = v;
    }

    var cDark = minL;
    var cLight = maxL;
    for (var iter = 0; iter < 8; iter++) {
      var mid = (cDark + cLight) * 0.5;
      var sD = 0, nD = 0, sL = 0, nL = 0;
      for (var j = 0; j < occ.length; j++) {
        var val = occ[j].colorMetric;
        if (val < mid) { sD += val; nD++; }
        else { sL += val; nL++; }
      }
      if (nD > 0) cDark = sD / nD;
      if (nL > 0) cLight = sL / nL;
    }

    // Se houver 2 grupos bem distintos (quase todos os tabuleiros reais!), usa o limiar adaptativo!
    var sep = cLight - cDark;
    var threshold = sep >= 28 ? (cDark + cLight) * 0.5 : 134;

    for (var k = 0; k < occ.length; k++) {
      occ[k].color = occ[k].colorMetric >= threshold ? 'w' : 'b';
    }
  }

  // ==========================================================================
  // DETECTOR AUTOMÁTICO DA CAIXA 8x8 DO TABULEIRO NO PRINT
  // ==========================================================================

  function sampleCellBg(data, W, H, x0, y0, sqSize) {
    var pts = [
      [0.84, 0.14],
      [0.14, 0.84],
      [0.28, 0.08],
      [0.72, 0.92]
    ];
    var samples = [];
    for (var i = 0; i < pts.length; i++) {
      var px = Math.max(0, Math.min(W - 1, Math.round(x0 + sqSize * pts[i][0])));
      var py = Math.max(0, Math.min(H - 1, Math.round(y0 + sqSize * pts[i][1])));
      var off = (py * W + px) * 4;
      samples.push([data[off], data[off + 1], data[off + 2]]);
    }
    return medianRgb(samples);
  }

  function evaluateBoardCandidate(data, W, H, bx, by, bSize) {
    if (bSize < 96 || bx < -4 || by < -4 || bx + bSize > W + 4 || by + bSize > H + 4) {
      return { score: -9999, evenBg: [230, 230, 210], oddBg: [118, 150, 86] };
    }
    var sq = bSize / 8;
    var evenSamples = [];
    var oddSamples = [];
    var cellBgs = [];

    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var rgb = sampleCellBg(data, W, H, bx + c * sq, by + r * sq, sq);
        cellBgs.push({ r: r, c: c, rgb: rgb });
        if ((r + c) % 2 === 0) evenSamples.push(rgb);
        else oddSamples.push(rgb);
      }
    }

    var evenBg = medianRgb(evenSamples);
    var oddBg = medianRgb(oddSamples);
    var bgDist = colorDist(evenBg[0], evenBg[1], evenBg[2], oddBg[0], oddBg[1], oddBg[2]);
    if (bgDist < 22) {
      return { score: -9999, evenBg: evenBg, oddBg: oddBg };
    }

    var lumaEven = rgbLuma(evenBg[0], evenBg[1], evenBg[2]);
    var lumaOdd = rgbLuma(oddBg[0], oddBg[1], oddBg[2]);
    var parityOk = lumaEven > lumaOdd + 8;

    var inliers = 0;
    for (var i = 0; i < cellBgs.length; i++) {
      var cb = cellBgs[i];
      var ref = ((cb.r + cb.c) % 2 === 0) ? evenBg : oddBg;
      var d = colorDist(cb.rgb[0], cb.rgb[1], cb.rgb[2], ref[0], ref[1], ref[2]);
      if (d <= 32) inliers++;
    }
    var inlierRatio = inliers / 64;
    if (inlierRatio < 0.60) {
      return { score: -9999, evenBg: evenBg, oddBg: oddBg };
    }

    var seamDiffSum = 0;
    var seamCount = 0;
    for (var k = 1; k <= 7; k++) {
      var sx = Math.round(bx + k * sq);
      var sy = Math.round(by + k * sq);
      if (sx >= 2 && sx < W - 2) {
        for (var r2 = 0; r2 < 8; r2++) {
          var py1 = Math.max(0, Math.min(H - 1, Math.round(by + (r2 + 0.14) * sq)));
          var py2 = Math.max(0, Math.min(H - 1, Math.round(by + (r2 + 0.86) * sq)));
          var oL1 = (py1 * W + (sx - 2)) * 4;
          var oR1 = (py1 * W + (sx + 1)) * 4;
          var oL2 = (py2 * W + (sx - 2)) * 4;
          var oR2 = (py2 * W + (sx + 1)) * 4;
          seamDiffSum += Math.min(80, colorDist(data[oL1], data[oL1 + 1], data[oL1 + 2], data[oR1], data[oR1 + 1], data[oR1 + 2]));
          seamDiffSum += Math.min(80, colorDist(data[oL2], data[oL2 + 1], data[oL2 + 2], data[oR2], data[oR2 + 1], data[oR2 + 2]));
          seamCount += 2;
        }
      }
      if (sy >= 2 && sy < H - 2) {
        for (var c2 = 0; c2 < 8; c2++) {
          var px1 = Math.max(0, Math.min(W - 1, Math.round(bx + (c2 + 0.14) * sq)));
          var px2 = Math.max(0, Math.min(W - 1, Math.round(bx + (c2 + 0.86) * sq)));
          var oT1 = ((sy - 2) * W + px1) * 4;
          var oB1 = ((sy + 1) * W + px1) * 4;
          var oT2 = ((sy - 2) * W + px2) * 4;
          var oB2 = ((sy + 1) * W + px2) * 4;
          seamDiffSum += Math.min(80, colorDist(data[oT1], data[oT1 + 1], data[oT1 + 2], data[oB1], data[oB1 + 1], data[oB1 + 2]));
          seamDiffSum += Math.min(80, colorDist(data[oT2], data[oT2 + 1], data[oT2 + 2], data[oB2], data[oB2 + 1], data[oB2 + 2]));
          seamCount += 2;
        }
      }
    }
    var avgSeam = seamCount > 0 ? seamDiffSum / seamCount : 0;

    var parityBonus = parityOk ? 24 : -42;
    var areaBonus = (bSize / Math.min(W, H)) * 18;
    var score = inlierRatio * 120 + Math.min(55, bgDist * 0.45) + avgSeam * 0.65 + parityBonus + areaBonus;

    return {
      score: score,
      inlierRatio: inlierRatio,
      evenBg: evenBg,
      oddBg: oddBg,
      parityOk: parityOk
    };
  }

  function detectBoardRect(srcCanvas) {
    var srcW = srcCanvas.width;
    var srcH = srcCanvas.height;
    var maxWork = 440;
    var scale = Math.min(1, maxWork / Math.max(srcW, srcH));
    var W = Math.max(64, Math.round(srcW * scale));
    var H = Math.max(64, Math.round(srcH * scale));

    var workCanvas = document.createElement('canvas');
    workCanvas.width = W;
    workCanvas.height = H;
    var wctx = workCanvas.getContext('2d');
    wctx.drawImage(srcCanvas, 0, 0, W, H);
    var data = wctx.getImageData(0, 0, W, H).data;

    var vEdge = new Float32Array(W);
    var hEdge = new Float32Array(H);

    for (var y = 1; y < H - 1; y++) {
      var row = y * W;
      var rowUp = (y - 1) * W;
      var rowDn = (y + 1) * W;
      for (var x = 1; x < W - 1; x++) {
        var oL = (row + x - 1) * 4;
        var oR = (row + x + 1) * 4;
        var dx = colorDist(data[oL], data[oL + 1], data[oL + 2], data[oR], data[oR + 1], data[oR + 2]);
        if (dx > 18) {
          var oLU = (rowUp + x - 1) * 4;
          var oLD = (rowDn + x - 1) * 4;
          var smoothL = colorDist(data[oLU], data[oLU + 1], data[oLU + 2], data[oLD], data[oLD + 1], data[oLD + 2]);
          if (smoothL < 24) vEdge[x] += Math.min(60, dx);
        }

        var oU = (rowUp + x) * 4;
        var oD = (rowDn + x) * 4;
        var dy = colorDist(data[oU], data[oU + 1], data[oU + 2], data[oD], data[oD + 1], data[oD + 2]);
        if (dy > 18) {
          var oUL = (rowUp + x - 1) * 4;
          var oUR = (rowUp + x + 1) * 4;
          var smoothU = colorDist(data[oUL], data[oUL + 1], data[oUL + 2], data[oUR], data[oUR + 1], data[oUR + 2]);
          if (smoothU < 24) hEdge[y] += Math.min(60, dy);
        }
      }
    }

    var minDim = Math.min(W, H);
    var minSq = Math.max(12, Math.floor(minDim * 0.28 / 8));
    var maxSq = Math.floor(minDim / 8);
    var candidates = [];

    for (var s = minSq; s <= maxSq; s += 1) {
      var bSize = s * 8;
      var bestX = 0, bestXScore = -1;
      for (var x0 = 0; x0 <= W - bSize; x0 += 2) {
        var xs = 0;
        for (var k = 1; k <= 7; k++) {
          var ix = x0 + k * s;
          xs += Math.max(vEdge[ix - 1] || 0, vEdge[ix] || 0, vEdge[ix + 1] || 0);
        }
        xs += 0.25 * ((vEdge[x0] || 0) + (vEdge[x0 + bSize] || 0));
        if (xs > bestXScore) {
          bestXScore = xs;
          bestX = x0;
        }
      }

      var bestY = 0, bestYScore = -1;
      for (var y0 = 0; y0 <= H - bSize; y0 += 2) {
        var ys = 0;
        for (var k2 = 1; k2 <= 7; k2++) {
          var iy = y0 + k2 * s;
          ys += Math.max(hEdge[iy - 1] || 0, hEdge[iy] || 0, hEdge[iy + 1] || 0);
        }
        ys += 0.25 * ((hEdge[y0] || 0) + (hEdge[y0 + bSize] || 0));
        if (ys > bestYScore) {
          bestYScore = ys;
          bestY = y0;
        }
      }

      candidates.push({
        x: bestX,
        y: bestY,
        size: bSize,
        edgeScore: bestXScore + bestYScore
      });
    }

    candidates.sort(function (a, b) { return b.edgeScore - a.edgeScore; });
    var toVerify = candidates.slice(0, 26);

    toVerify.push({ x: 0, y: 0, size: minDim });
    toVerify.push({ x: Math.round((W - minDim) * 0.5), y: Math.round((H - minDim) * 0.5), size: minDim });
    var m2 = Math.round(minDim * 0.02);
    toVerify.push({ x: m2, y: m2, size: minDim - m2 * 2 });
    var m4 = Math.round(minDim * 0.04);
    toVerify.push({ x: m4, y: m4, size: minDim - m4 * 2 });

    var bestCand = { x: Math.round((W - minDim) * 0.5), y: Math.round((H - minDim) * 0.5), size: minDim };
    var bestEval = evaluateBoardCandidate(data, W, H, bestCand.x, bestCand.y, bestCand.size);

    for (var i = 0; i < toVerify.length; i++) {
      var cand = toVerify[i];
      var ev = evaluateBoardCandidate(data, W, H, cand.x, cand.y, cand.size);
      if (ev.score > bestEval.score) {
        bestEval = ev;
        bestCand = { x: cand.x, y: cand.y, size: cand.size };
      }
      if (ev.inlierRatio > 0.65 && !ev.parityOk) {
        var sqStep = Math.round(cand.size / 8);
        var shifts = [
          [cand.x + sqStep, cand.y],
          [cand.x - sqStep, cand.y],
          [cand.x, cand.y + sqStep],
          [cand.x, cand.y - sqStep]
        ];
        for (var sh = 0; sh < shifts.length; sh++) {
          var evSh = evaluateBoardCandidate(data, W, H, shifts[sh][0], shifts[sh][1], cand.size);
          if (evSh.score > bestEval.score) {
            bestEval = evSh;
            bestCand = { x: shifts[sh][0], y: shifts[sh][1], size: cand.size };
          }
        }
      }
    }

    var improved = true;
    var iter = 0;
    while (improved && iter < 4) {
      improved = false;
      iter++;
      var deltas = [
        [-2, 0, 0], [2, 0, 0], [0, -2, 0], [0, 2, 0],
        [-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0],
        [0, 0, -2], [0, 0, 2], [-1, -1, 2], [1, 1, -2],
        [0, 0, -1], [0, 0, 1]
      ];
      for (var d = 0; d < deltas.length; d++) {
        var nx = bestCand.x + deltas[d][0];
        var ny = bestCand.y + deltas[d][1];
        var ns = bestCand.size + deltas[d][2];
        var ev2 = evaluateBoardCandidate(data, W, H, nx, ny, ns);
        if (ev2.score > bestEval.score + 0.15) {
          bestEval = ev2;
          bestCand = { x: nx, y: ny, size: ns };
          improved = true;
        }
      }
    }

    var inv = 1 / scale;
    var rx = Math.max(0, Math.round(bestCand.x * inv));
    var ry = Math.max(0, Math.round(bestCand.y * inv));
    var rSize = Math.min(Math.round(bestCand.size * inv), Math.min(srcW - rx, srcH - ry));

    return {
      x: rx,
      y: ry,
      size: Math.max(64, rSize),
      confidence: bestEval.score > 90 ? Math.min(99, Math.round(55 + (bestEval.inlierRatio || 0.7) * 44)) : 40,
      evenBg: bestEval.evenBg,
      oddBg: bestEval.oddBg
    };
  }

  // ==========================================================================
  // SEGMENTAÇÃO DE CADA UMA DAS 64 CASAS
  // ==========================================================================

  function segmentSingleSquare(sqCanvas, expectedParityBg) {
    var ctx = sqCanvas.getContext('2d');
    var data = ctx.getImageData(0, 0, SQ_SIZE, SQ_SIZE).data;
    var N = SQ_SIZE;

    // 1. Cor de fundo exata DESTA casa (evitando coordenadas nos cantos)
    var borderPts = [
      [41, 6], [43, 12], [43, 24],
      [6, 41], [12, 43], [24, 43],
      [24, 3], [16, 3], [32, 3],
      [3, 24], [3, 32], [32, 44]
    ];
    var bgSamples = [];
    for (var i = 0; i < borderPts.length; i++) {
      var bp = borderPts[i];
      var bo = (bp[1] * N + bp[0]) * 4;
      bgSamples.push([data[bo], data[bo + 1], data[bo + 2]]);
    }
    var sqBg = medianRgb(bgSamples);
    var bgR = sqBg[0], bgG = sqBg[1], bgB = sqBg[2];

    var bgDists = [];
    for (var bi = 0; bi < bgSamples.length; bi++) {
      bgDists.push(colorDist(bgSamples[bi][0], bgSamples[bi][1], bgSamples[bi][2], bgR, bgG, bgB));
    }
    var bgSpread = percentileNum(bgDists, 0.75);

    var isHighlighted = expectedParityBg
      ? colorDist(bgR, bgG, bgB, expectedParityBg[0], expectedParityBg[1], expectedParityBg[2]) > Math.max(26, bgSpread * 1.4 + 19)
      : false;

    // 2. Mapa de distância ao fundo + gradiente local (sensível inclusive a Glass / Icy Sea / Wood)
    var distMap = new Float32Array(N * N);
    var lumaMap = new Float32Array(N * N);
    for (var y = 0; y < N; y++) {
      var rOff = y * N;
      for (var x = 0; x < N; x++) {
        var o = (rOff + x) * 4;
        distMap[rOff + x] = colorDist(data[o], data[o + 1], data[o + 2], bgR, bgG, bgB);
        lumaMap[rOff + x] = rgbLuma(data[o], data[o + 1], data[o + 2]);
      }
    }

    var barrier = new Uint8Array(N * N);
    var edgeThr = Math.max(19, Math.min(42, bgSpread * 1.45 + 17));
    var gradThr = Math.max(32, Math.min(64, bgSpread * 1.55 + 28));
    for (var y2 = 1; y2 < N - 1; y2++) {
      var r2 = y2 * N;
      for (var x2 = 1; x2 < N - 1; x2++) {
        var idx = r2 + x2;
        var gx = Math.abs(lumaMap[idx + 1] - lumaMap[idx - 1]);
        var gy = Math.abs(lumaMap[idx + N] - lumaMap[idx - N]);
        if (distMap[idx] > edgeThr || (gx + gy) > gradThr) {
          barrier[idx] = 1;
        }
      }
    }

    // 3. Inundação BFS a partir das 4 bordas => silhueta fechada da peça
    var visited = new Uint8Array(N * N);
    var queue = new Int32Array(N * N);
    var qHead = 0, qTail = 0;

    function pushBg(x, y) {
      var id = y * N + x;
      if (!visited[id] && !barrier[id]) {
        visited[id] = 1;
        queue[qTail++] = id;
      }
    }

    for (var k = 0; k < N; k++) {
      pushBg(k, 0);
      pushBg(k, N - 1);
      pushBg(0, k);
      pushBg(N - 1, k);
    }

    while (qHead < qTail) {
      var cur = queue[qHead++];
      var cx = cur % N;
      var cy = (cur - cx) / N;
      if (cx > 0) pushBg(cx - 1, cy);
      if (cx < N - 1) pushBg(cx + 1, cy);
      if (cy > 0) pushBg(cx, cy - 1);
      if (cy < N - 1) pushBg(cx, cy + 1);
    }

    var rawMask = new Uint8Array(N * N);
    for (var my = 2; my < N - 2; my++) {
      var mRow = my * N;
      for (var mx = 2; mx < N - 2; mx++) {
        if (!visited[mRow + mx]) {
          rawMask[mRow + mx] = 1;
        }
      }
    }

    // 4. Componentes conexos: mantém corpo da peça + detalhes do topo, descarta coordenadas isoladas nos cantos
    var compId = new Int32Array(N * N);
    var compNext = 1;
    var compMeta = [];
    for (var cy2 = 2; cy2 < N - 2; cy2++) {
      for (var cx2 = 2; cx2 < N - 2; cx2++) {
        var cid0 = cy2 * N + cx2;
        if (!rawMask[cid0] || compId[cid0]) continue;
        var idNum = compNext++;
        var qh = 0, qt = 0;
        queue[qt++] = cid0;
        compId[cid0] = idNum;
        var pixels = 0;
        var touchesCenter = false;
        var cMinX = N, cMaxX = 0, cMinY = N, cMaxY = 0;
        while (qh < qt) {
          var p = queue[qh++];
          var px = p % N;
          var py = (p - px) / N;
          pixels++;
          if (px >= 13 && px <= 34 && py >= 11 && py <= 38) touchesCenter = true;
          if (px < cMinX) cMinX = px;
          if (px > cMaxX) cMaxX = px;
          if (py < cMinY) cMinY = py;
          if (py > cMaxY) cMaxY = py;

          var nbs = [p - 1, p + 1, p - N, p + N];
          for (var nb = 0; nb < 4; nb++) {
            var np = nbs[nb];
            if (np >= 0 && np < N * N && rawMask[np] && !compId[np]) {
              compId[np] = idNum;
              queue[qt++] = np;
            }
          }
        }
        compMeta.push({
          id: idNum,
          pixels: pixels,
          touchesCenter: touchesCenter,
          minX: cMinX, maxX: cMaxX, minY: cMinY, maxY: cMaxY
        });
      }
    }

    var mainComp = null;
    for (var cm = 0; cm < compMeta.length; cm++) {
      if (compMeta[cm].touchesCenter && (!mainComp || compMeta[cm].pixels > mainComp.pixels)) {
        mainComp = compMeta[cm];
      }
    }

    if (!mainComp || mainComp.pixels < 105) {
      return {
        empty: true,
        isHighlighted: isHighlighted,
        fgRatio: mainComp ? mainComp.pixels / (N * N) : 0
      };
    }

    var keepIds = {};
    keepIds[mainComp.id] = true;
    for (var cm2 = 0; cm2 < compMeta.length; cm2++) {
      var m = compMeta[cm2];
      if (m.id === mainComp.id) continue;
      var inCornerLabel = (m.maxX < 14 && m.maxY < 16) || (m.minX > 34 && m.minY > 33);
      if (inCornerLabel) continue;
      var nearMain = m.maxY >= mainComp.minY - 7 && m.minY <= mainComp.maxY + 4 && m.maxX >= mainComp.minX - 6 && m.minX <= mainComp.maxX + 6;
      if (nearMain && m.pixels >= 5) {
        keepIds[m.id] = true;
      }
    }

    var cleanMask = new Uint8Array(N * N);
    var cleanCount = 0;
    for (var pIdx = 0; pIdx < N * N; pIdx++) {
      if (keepIds[compId[pIdx]]) {
        cleanMask[pIdx] = 1;
        cleanCount++;
      }
    }

    var fgRatio = cleanCount / (N * N);
    if (fgRatio < 0.062 || fgRatio > 0.86) {
      return {
        empty: true,
        isHighlighted: isHighlighted,
        fgRatio: fgRatio
      };
    }

    // 5. Medição da luminância do interior erodido (evita contorno preto da peça branca!)
    var interiorLumas = [];
    for (var ly = 2; ly < N - 2; ly++) {
      var lRow = ly * N;
      for (var lx = 2; lx < N - 2; lx++) {
        var li = lRow + lx;
        if (!cleanMask[li]) continue;
        if (
          cleanMask[li - 1] && cleanMask[li + 1] &&
          cleanMask[li - N] && cleanMask[li + N] &&
          cleanMask[li - 2] && cleanMask[li + 2] &&
          cleanMask[li - 2 * N] && cleanMask[li + 2 * N]
        ) {
          interiorLumas.push(lumaMap[li]);
        }
      }
    }
    if (interiorLumas.length < 16) {
      for (var ly2 = 2; ly2 < N - 2; ly2++) {
        for (var lx2 = 2; lx2 < N - 2; lx2++) {
          var li2 = ly2 * N + lx2;
          if (cleanMask[li2]) interiorLumas.push(lumaMap[li2]);
        }
      }
    }

    var p50Luma = medianNum(interiorLumas);
    var p65Luma = percentileNum(interiorLumas, 0.65);
    var colorMetric = p50Luma * 0.45 + p65Luma * 0.55;
    var fallbackColor = colorMetric >= 134 ? 'w' : 'b';

    var feat = extractSquareFeatures(cleanMask, lumaMap, N);
    if (!feat) {
      return { empty: true, isHighlighted: isHighlighted, fgRatio: fgRatio };
    }

    return {
      empty: false,
      isHighlighted: isHighlighted,
      color: fallbackColor,
      colorMetric: colorMetric,
      luma: Math.round(p50Luma),
      fgRatio: fgRatio,
      feat: feat,
      type: 'p',
      ranked: null,
      confidence: 70
    };
  }

  // ==========================================================================
  // PÓS-PROCESSAMENTO DE LEGALIDADE + ORIENTAÇÃO + VEZ DE JOGAR + FEN
  // ==========================================================================

  function postProcessGrid(cells) {
    // 1. Peões nunca podem estar na 1ª ou 8ª fileira (row === 0 ou row === 7)
    for (var r = 0; r < 8; r += 7) {
      for (var c = 0; c < 8; c++) {
        var cell = cells[r][c];
        if (!cell.empty && cell.type === 'p' && cell.ranked) {
          for (var k = 0; k < cell.ranked.length; k++) {
            if (cell.ranked[k].type !== 'p') {
              cell.type = cell.ranked[k].type;
              break;
            }
          }
        }
      }
    }

    // 2. Exatamente 1 Rei por cor
    var colors = ['w', 'b'];
    for (var ci = 0; ci < colors.length; ci++) {
      var col = colors[ci];
      var kings = [];
      var allOfColor = [];
      for (var rr = 0; rr < 8; rr++) {
        for (var cc = 0; cc < 8; cc++) {
          var ce = cells[rr][cc];
          if (ce.empty || ce.color !== col) continue;
          allOfColor.push(ce);
          if (ce.type === 'k') kings.push(ce);
        }
      }

      if (kings.length > 1) {
        kings.sort(function (a, b) {
          var sa = (a.ranked && a.ranked[0]) ? a.ranked[0].score : 0;
          var sb = (b.ranked && b.ranked[0]) ? b.ranked[0].score : 0;
          return sb - sa;
        });
        for (var ki = 1; ki < kings.length; ki++) {
          var dup = kings[ki];
          if (dup.ranked) {
            for (var rIdx = 0; rIdx < dup.ranked.length; rIdx++) {
              if (dup.ranked[rIdx].type !== 'k') {
                dup.type = dup.ranked[rIdx].type;
                break;
              }
            }
          }
        }
      } else if (kings.length === 0 && allOfColor.length > 0) {
        var bestKCell = null;
        var bestKScore = -999;
        for (var ai = 0; ai < allOfColor.length; ai++) {
          var cand = allOfColor[ai];
          if (!cand.ranked) continue;
          for (var ri = 0; ri < cand.ranked.length; ri++) {
            if (cand.ranked[ri].type === 'k') {
              var sc = cand.ranked[ri].score - (cand.type === 'p' ? 0.14 : 0);
              if (sc > bestKScore) {
                bestKScore = sc;
                bestKCell = cand;
              }
              break;
            }
          }
        }
        if (bestKCell && bestKScore > 0.35) {
          bestKCell.type = 'k';
        }
      }

      // 3. Desempate suave para excesso improvável de peças menores (ex.: 3 Bispos quando 1 era quase empate com Cavalo!)
      var caps = { n: 2, b: 2, r: 2, q: 1 };
      var minorTypes = ['b', 'n', 'r'];
      for (var mt = 0; mt < minorTypes.length; mt++) {
        var tp = minorTypes[mt];
        var sameList = allOfColor.filter(function (x) { return x.type === tp; });
        if (sameList.length > caps[tp]) {
          // Ordena do menor para o maior score nesse tipo
          sameList.sort(function (a, b) {
            var sa = (a.ranked && a.ranked[0]) ? a.ranked[0].score : 0;
            var sb = (b.ranked && b.ranked[0]) ? b.ranked[0].score : 0;
            return sa - sb;
          });
          var weak = sameList[0];
          if (weak.ranked && weak.ranked.length > 1) {
            var alt = weak.ranked[1];
            var diff = weak.ranked[0].score - alt.score;
            var altCount = allOfColor.filter(function (x) { return x.type === alt.type; }).length;
            var altCap = caps[alt.type] || 8;
            if (alt.type !== 'k' && diff <= 0.055 && altCount < altCap) {
              weak.type = alt.type;
            }
          }
        }
      }
    }
  }

  function inferOrientation(cells) {
    var wSum = 0, wWt = 0;
    var bSum = 0, bWt = 0;
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var cell = cells[r][c];
        if (cell.empty) continue;
        var wt = cell.type === 'p' ? 2.5 : (cell.type === 'k' ? 1.5 : 1.0);
        if (cell.color === 'w') {
          wSum += r * wt;
          wWt += wt;
        } else {
          bSum += r * wt;
          bWt += wt;
        }
      }
    }
    if (wWt === 0 || bWt === 0) return 'w';
    return (wSum / wWt) >= (bSum / bWt) ? 'w' : 'b';
  }

  function inferTurnFromHighlights(cells, defaultSide) {
    var highlightedOccupied = [];
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        if (cells[r][c].isHighlighted && !cells[r][c].empty) {
          highlightedOccupied.push(cells[r][c]);
        }
      }
    }
    if (highlightedOccupied.length === 1) {
      return {
        turn: highlightedOccupied[0].color === 'w' ? 'b' : 'w',
        detectedFromHighlight: true
      };
    }
    if (highlightedOccupied.length === 2 && highlightedOccupied[0].color === highlightedOccupied[1].color) {
      return {
        turn: highlightedOccupied[0].color === 'w' ? 'b' : 'w',
        detectedFromHighlight: true
      };
    }
    return {
      turn: defaultSide || 'w',
      detectedFromHighlight: false
    };
  }

  function buildBoardMapAndFen(cells, bottomColor, turn) {
    var files = 'abcdefgh';
    var boardMap = {};
    var rowsFen = [];

    for (var fenRow = 0; fenRow < 8; fenRow++) {
      var imgRow = bottomColor === 'w' ? fenRow : (7 - fenRow);
      var emptyRun = 0;
      var rowStr = '';

      for (var fenCol = 0; fenCol < 8; fenCol++) {
        var imgCol = bottomColor === 'w' ? fenCol : (7 - fenCol);
        var cell = cells[imgRow][imgCol];
        var sqName = files[fenCol] + (8 - fenRow);

        if (cell.empty) {
          emptyRun++;
        } else {
          if (emptyRun > 0) {
            rowStr += emptyRun;
            emptyRun = 0;
          }
          var letter = cell.color === 'w' ? cell.type.toUpperCase() : cell.type.toLowerCase();
          rowStr += letter;
          boardMap[sqName] = cell.color + cell.type.toUpperCase();
        }
      }
      if (emptyRun > 0) rowStr += emptyRun;
      rowsFen.push(rowStr);
    }

    var castling = '';
    if (boardMap.e1 === 'wK') {
      if (boardMap.h1 === 'wR') castling += 'K';
      if (boardMap.a1 === 'wR') castling += 'Q';
    }
    if (boardMap.e8 === 'bK') {
      if (boardMap.h8 === 'bR') castling += 'k';
      if (boardMap.a8 === 'bR') castling += 'q';
    }
    if (!castling) castling = '-';

    var fen = rowsFen.join('/') + ' ' + (turn === 'b' ? 'b' : 'w') + ' ' + castling + ' - 0 1';
    return {
      fen: fen,
      boardMap: boardMap
    };
  }

  // ==========================================================================
  // API PÚBLICA: getAvailablePieceStyles(), detectBoardRect(), scanCanvas()
  // ==========================================================================

  function getAvailablePieceStyles() {
    var bank = ensureStyleBank();
    return bank.map(function (st) {
      return { id: st.id, name: st.name };
    });
  }

  function scanCanvas(srcCanvas, options) {
    options = options || {};
    var rect = options.rect || detectBoardRect(srcCanvas);

    var cropCanvas = document.createElement('canvas');
    var boardPx = SQ_SIZE * 8;
    cropCanvas.width = boardPx;
    cropCanvas.height = boardPx;
    var cctx = cropCanvas.getContext('2d');
    cctx.imageSmoothingEnabled = true;
    cctx.drawImage(
      srcCanvas,
      rect.x, rect.y, rect.size, rect.size,
      0, 0, boardPx, boardPx
    );

    var cropData = cctx.getImageData(0, 0, boardPx, boardPx).data;
    var evenBgList = [];
    var oddBgList = [];
    for (var er = 0; er < 8; er++) {
      for (var ec = 0; ec < 8; ec++) {
        var sRgb = sampleCellBg(cropData, boardPx, boardPx, ec * SQ_SIZE, er * SQ_SIZE, SQ_SIZE);
        if ((er + ec) % 2 === 0) evenBgList.push(sRgb);
        else oddBgList.push(sRgb);
      }
    }
    var evenBg = medianRgb(evenBgList);
    var oddBg = medianRgb(oddBgList);

    // 1. Segmenta todas as 64 casas e extrai os 4 canais de características
    var sqCanvas = document.createElement('canvas');
    sqCanvas.width = SQ_SIZE;
    sqCanvas.height = SQ_SIZE;
    var sqCtx = sqCanvas.getContext('2d');

    var cells = [];
    for (var r = 0; r < 8; r++) {
      var rowArr = [];
      for (var c = 0; c < 8; c++) {
        sqCtx.clearRect(0, 0, SQ_SIZE, SQ_SIZE);
        sqCtx.drawImage(cropCanvas, c * SQ_SIZE, r * SQ_SIZE, SQ_SIZE, SQ_SIZE, 0, 0, SQ_SIZE, SQ_SIZE);
        var expBg = ((r + c) % 2 === 0) ? evenBg : oddBg;
        rowArr.push(segmentSingleSquare(sqCanvas, expBg));
      }
      cells.push(rowArr);
    }

    // 2. Separação adaptativa Brancas vs Pretas sobre o tabuleiro inteiro (resolve Glass/Wood/Icy Sea/Bubblegum/etc.)
    assignAdaptivePieceColors(cells);

    // 3. Detecta o estilo exato de arte das peças entre os 38 estilos do Chess.com!
    var styleMatch = detectBestPieceStyle(cells, options.forcedStyleId || 'auto');
    var activeStyle = styleMatch.style;

    // 4. Classificação final de alta precisão usando EXCLUSIVAMENTE o estilo detectado (com micro-alinhamento ±1px!)
    for (var r1 = 0; r1 < 8; r1++) {
      for (var c1 = 0; c1 < 8; c1++) {
        var cell = cells[r1][c1];
        if (cell.empty || !cell.feat) continue;
        var ranked = rankCellInStyle(cell, activeStyle, true);
        var top1 = ranked[0];
        var top2 = ranked[1];
        var margin = Math.max(0, top1.score - top2.score);
        cell.type = top1.type;
        cell.ranked = ranked;
        cell.confidence = Math.max(35, Math.min(99, Math.round(top1.score * 92 + Math.min(18, margin * 145))));
        // Libera buffers pesados antes de retornar
        cell.feat = null;
      }
    }

    // 5. Pós-processamento de legalidade (peões fora da 1ª/8ª, exatamente 1 Rei por cor, desempate suave)
    postProcessGrid(cells);

    var pieceCount = 0;
    var confSum = 0;
    var lowConfSquares = [];
    for (var r2 = 0; r2 < 8; r2++) {
      for (var c2 = 0; c2 < 8; c2++) {
        if (!cells[r2][c2].empty) {
          pieceCount++;
          confSum += cells[r2][c2].confidence || 75;
          if ((cells[r2][c2].confidence || 75) < 62) {
            lowConfSquares.push({ r: r2, c: c2 });
          }
        }
      }
    }

    var bottomColor = options.forcedBottomColor || inferOrientation(cells);
    var turnInfo = options.forcedTurn
      ? { turn: options.forcedTurn, detectedFromHighlight: false }
      : inferTurnFromHighlights(cells, bottomColor);

    var built = buildBoardMapAndFen(cells, bottomColor, turnInfo.turn);
    var avgConf = pieceCount > 0 ? Math.round(confSum / pieceCount) : 0;

    return {
      rect: { x: rect.x, y: rect.y, size: rect.size },
      cells: cells,
      bottomColor: bottomColor,
      turn: turnInfo.turn,
      turnDetectedFromHighlight: turnInfo.detectedFromHighlight,
      fen: built.fen,
      boardMap: built.boardMap,
      pieceCount: pieceCount,
      confidence: avgConf,
      lowConfCount: lowConfSquares.length,
      detectedStyle: {
        id: activeStyle.id,
        name: activeStyle.name,
        confidence: styleMatch.styleConfidence
      },
      topStyles: styleMatch.topStyles
    };
  }

  function rebuildFenFromBoardMap(boardMap, turn) {
    var files = 'abcdefgh';
    var rows = [];
    for (var rank = 8; rank >= 1; rank--) {
      var emptyRun = 0;
      var rowStr = '';
      for (var f = 0; f < 8; f++) {
        var sq = files[f] + rank;
        var code = boardMap[sq];
        if (!code) {
          emptyRun++;
        } else {
          if (emptyRun > 0) {
            rowStr += emptyRun;
            emptyRun = 0;
          }
          var ch = code.charAt(0) === 'w' ? code.charAt(1).toUpperCase() : code.charAt(1).toLowerCase();
          rowStr += ch;
        }
      }
      if (emptyRun > 0) rowStr += emptyRun;
      rows.push(rowStr);
    }

    var castling = '';
    if (boardMap.e1 === 'wK') {
      if (boardMap.h1 === 'wR') castling += 'K';
      if (boardMap.a1 === 'wR') castling += 'Q';
    }
    if (boardMap.e8 === 'bK') {
      if (boardMap.h8 === 'bR') castling += 'k';
      if (boardMap.a8 === 'bR') castling += 'q';
    }
    if (!castling) castling = '-';

    return rows.join('/') + ' ' + (turn === 'b' ? 'b' : 'w') + ' ' + castling + ' - 0 1';
  }

  global.BoardScanner = {
    getAvailablePieceStyles: getAvailablePieceStyles,
    detectBoardRect: detectBoardRect,
    scanCanvas: scanCanvas,
    rebuildFenFromBoardMap: rebuildFenFromBoardMap
  };
})(window);
