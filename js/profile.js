/**
 * ============================================================================
 * PERFIL, ELO E HISTÓRICO DE PARTIDAS DO CHESS.COM (CONTA DINÂMICA)
 * ============================================================================
 * Consulta as APIs públicas do Chess.com para a conta ativa (padrão: miguelmendessi):
 *   - https://api.chess.com/pub/player/<username>
 *   - https://api.chess.com/pub/player/<username>/stats
 *   - https://api.chess.com/pub/player/<username>/games/archives (+ arquivos mensais recentes)
 *
 * Permite trocar de conta diretamente na interface do Perfil (salvo no localStorage),
 * atualização manual em 1 clique ("Atualizar") e tratamento elegante de falhas.
 */

(function (global) {
  'use strict';

  var DEFAULT_USERNAME = 'miguelmendessi';
  var USERNAME_STORAGE_KEY = 'xadrez_chesscom_username_v2';

  function sanitizeUsername(raw) {
    if (typeof raw !== 'string') return '';
    var cleaned = raw.trim();
    // Aceita colar URL completa (https://www.chess.com/member/nome) ou @nome
    var urlMatch = cleaned.match(/chess\.com\/member\/([^/?#\s]+)/i);
    if (urlMatch && urlMatch[1]) {
      cleaned = decodeURIComponent(urlMatch[1]);
    }
    cleaned = cleaned.replace(/^@+/, '').replace(/\/+$/, '').trim();
    if (!/^[a-zA-Z0-9_-]{2,32}$/.test(cleaned)) return '';
    return cleaned;
  }

  function loadSavedUsername() {
    try {
      var saved = global.localStorage && global.localStorage.getItem(USERNAME_STORAGE_KEY);
      var valid = sanitizeUsername(saved);
      if (valid) return valid;
    } catch (e) { /* ignore */ }
    return DEFAULT_USERNAME;
  }

  var USERNAME = loadSavedUsername();
  var PROFILE_URL = '';
  var API_PROFILE = '';
  var API_STATS = '';
  var API_ARCHIVES = '';

  function rebuildEndpoints() {
    var apiSlug = USERNAME.toLowerCase();
    PROFILE_URL = 'https://www.chess.com/member/' + encodeURIComponent(USERNAME);
    API_PROFILE = 'https://api.chess.com/pub/player/' + encodeURIComponent(apiSlug);
    API_STATS = 'https://api.chess.com/pub/player/' + encodeURIComponent(apiSlug) + '/stats';
    API_ARCHIVES = 'https://api.chess.com/pub/player/' + encodeURIComponent(apiSlug) + '/games/archives';
    if (global.ChessComSync) {
      global.ChessComSync.USERNAME = USERNAME;
      global.ChessComSync.PROFILE_URL = PROFILE_URL;
    }
  }
  rebuildEndpoints();

  var activeRequestToken = 0;

  var syncState = {
    container: null,
    loading: false,
    profile: null,
    stats: null,
    games: [],
    lastUpdated: null,
    lastError: false,
    notFound: false,
    onDataUpdated: null,
    onLoadingChanged: null,
    onOpenProfileDashboard: null,
    onAccountChanged: null
  };

  function fetchJson(url, timeoutMs) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = null;
    if (controller) {
      timer = setTimeout(function () {
        controller.abort();
      }, timeoutMs || 8000);
    }

    return fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller ? controller.signal : undefined
    })
      .then(function (resp) {
        if (timer) clearTimeout(timer);
        if (!resp.ok) {
          var httpErr = new Error('HTTP ' + resp.status);
          httpErr.status = resp.status;
          throw httpErr;
        }
        return resp.json();
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
  }

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTimeHHMM(date) {
    if (!date) return '';
    var h = String(date.getHours()).padStart(2, '0');
    var m = String(date.getMinutes()).padStart(2, '0');
    return h + ':' + m;
  }

  function formatRatingPills(stats) {
    if (!stats || typeof stats !== 'object') return '';

    var modes = [
      { key: 'chess_rapid', label: 'Rápidas' },
      { key: 'chess_blitz', label: 'Blitz' },
      { key: 'chess_bullet', label: 'Bullet' },
      { key: 'chess_daily', label: 'Diário' }
    ];

    var html = [];
    for (var i = 0; i < modes.length; i++) {
      var m = modes[i];
      var cat = stats[m.key];
      if (cat && cat.last && typeof cat.last.rating === 'number') {
        var rec = cat.record;
        var titleText = m.label + ': ' + cat.last.rating;
        if (cat.best && cat.best.rating) {
          titleText += ' (Máx: ' + cat.best.rating + ')';
        }
        if (rec) {
          titleText += ' • ' + (rec.win || 0) + 'V / ' + (rec.draw || 0) + 'E / ' + (rec.loss || 0) + 'D';
        }
        html.push(
          '<span class="rating-pill" title="' + escapeHtml(titleText) + '">' +
            '<span class="rating-pill__label">' + m.label + '</span>' +
            '<strong class="rating-pill__value">' + cat.last.rating + '</strong>' +
          '</span>'
        );
      }
    }

    if (stats.tactics && stats.tactics.highest && typeof stats.tactics.highest.rating === 'number' && html.length < 4) {
      html.push(
        '<span class="rating-pill rating-pill--puzzle" title="Melhor rating em Problemas (Táticas)">' +
          '<span class="rating-pill__label">Táticas</span>' +
          '<strong class="rating-pill__value">' + stats.tactics.highest.rating + '</strong>' +
        '</span>'
      );
    }

    return html.join('');
  }

  function buildRefreshButtonHtml(isLoading) {
    var chartSvg = global.UiIcons ? global.UiIcons.svg('chart', 14) : '';
    var refSvg = global.UiIcons ? global.UiIcons.svg('refresh', 14, 'refresh-icon') : '';
    return (
      '<div class="profile-card-actions">' +
        '<button type="button" id="btnOpenProfileHub" class="profile-hub-btn" title="Abrir estatísticas dos últimos 25 jogos, afinidade com GMs e evolução de aberturas">' +
          chartSvg +
          '<span>Perfil</span>' +
        '</button>' +
        '<button type="button" id="btnRefreshProfile" class="profile-refresh-btn' + (isLoading ? ' is-loading' : '') + '" ' +
          'title="' + (isLoading ? 'Atualizando dados do Chess.com...' : 'Atualizar perfil, Elo e histórico de partidas do Chess.com') + '" ' +
          'aria-label="Atualizar Chess.com"' + (isLoading ? ' disabled' : '') + '>' +
          refSvg +
        '</button>' +
      '</div>'
    );
  }

  function bindProfileRefreshClick() {
    if (!syncState.container) return;
    var btn = syncState.container.querySelector('#btnRefreshProfile');
    if (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        refreshAll(true);
      });
    }
    var hubBtn = syncState.container.querySelector('#btnOpenProfileHub');
    if (hubBtn) {
      hubBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (syncState.onOpenProfileDashboard) syncState.onOpenProfileDashboard();
      });
    }
    var avatarTrigger = syncState.container.querySelector('.profile-avatar-trigger');
    if (avatarTrigger) {
      avatarTrigger.addEventListener('click', function () {
        if (syncState.onOpenProfileDashboard) syncState.onOpenProfileDashboard();
      });
    }
  }

  function renderProfileBlock() {
    var container = syncState.container;
    if (!container) return;

    var profile = syncState.profile;
    var stats = syncState.stats;
    var isLoading = syncState.loading;

    if (!profile && !stats) {
      container.innerHTML =
        '<div class="profile-card profile-card--minimal">' +
          '<button type="button" class="profile-avatar-trigger" title="Clique para abrir seu Painel de Desempenho & Evolução">' +
            '<div class="profile-avatar profile-avatar--fallback" aria-hidden="true">' + USERNAME.charAt(0).toUpperCase() + '</div>' +
          '</button>' +
          '<div class="profile-meta">' +
            '<div class="profile-top-row">' +
              '<a class="profile-username-link" href="' + PROFILE_URL + '" target="_blank" rel="noopener noreferrer">' +
                USERNAME + ' <span class="profile-ext-icon">↗</span>' +
              '</a>' +
              '<span class="profile-platform-badge">chess.com</span>' +
            '</div>' +
            '<a class="profile-link" href="' + PROFILE_URL + '" target="_blank" rel="noopener noreferrer">' +
              'chess.com/member/' + USERNAME + ' ↗' +
            '</a>' +
          '</div>' +
          buildRefreshButtonHtml(isLoading) +
        '</div>';
      bindProfileRefreshClick();
      return;
    }

    var displayName = (profile && profile.username) || USERNAME;
    var titleBadge = profile && profile.title
      ? '<span class="profile-title-badge">' + escapeHtml(profile.title) + '</span>'
      : '';
    var leagueBadge = profile && profile.league
      ? '<span class="profile-league-badge">' + escapeHtml(profile.league) + '</span>'
      : '';
    var updatedBadge = syncState.lastUpdated
      ? '<span class="profile-sync-time" title="Última sincronização com o Chess.com">• ' + formatTimeHHMM(syncState.lastUpdated) + '</span>'
      : '';

    var avatarHtml = profile && profile.avatar
      ? '<img class="profile-avatar" src="' + escapeHtml(profile.avatar) + '" alt="Avatar de ' + escapeHtml(displayName) + '" onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';">' +
        '<div class="profile-avatar profile-avatar--fallback" style="display:none" aria-hidden="true">' + escapeHtml(displayName.charAt(0).toUpperCase()) + '</div>'
      : '<div class="profile-avatar profile-avatar--fallback" aria-hidden="true">' + escapeHtml(displayName.charAt(0).toUpperCase()) + '</div>';

    var ratingsHtml = formatRatingPills(stats);

    container.innerHTML =
      '<div class="profile-card">' +
        '<button type="button" class="profile-avatar-trigger" title="Clique para abrir seu Painel de Desempenho, Estatísticas e Evolução">' +
          avatarHtml +
        '</button>' +
        '<div class="profile-meta">' +
          '<div class="profile-top-row">' +
            titleBadge +
            '<a class="profile-username-link" href="' + PROFILE_URL + '" target="_blank" rel="noopener noreferrer" title="Abrir perfil de ' + escapeHtml(displayName) + ' no Chess.com">' +
              escapeHtml(displayName) +
              ' <span class="profile-ext-icon">↗</span>' +
            '</a>' +
            leagueBadge +
            updatedBadge +
          '</div>' +
          (ratingsHtml
            ? '<div class="profile-ratings">' + ratingsHtml + '</div>'
            : '<a class="profile-link" href="' + PROFILE_URL + '" target="_blank" rel="noopener noreferrer">chess.com/member/' + USERNAME + ' ↗</a>') +
        '</div>' +
        buildRefreshButtonHtml(isLoading) +
      '</div>';

    bindProfileRefreshClick();
  }

  function normalizeChessComGames(rawGames) {
    var target = USERNAME.toLowerCase();
    var resultMap = {
      win: 'Vitória',
      checkmated: 'Xeque-mate',
      resigned: 'Abandono',
      timeout: 'Tempo esgotado',
      abandoned: 'Abandonada',
      agreed: 'Empate acordado',
      repetition: 'Repetição',
      stalemate: 'Afogamento',
      insufficient: 'Material insuf.',
      '50move': 'Regra 50 lances',
      timevsinsufficient: 'Tempo vs insuf.'
    };
    var drawCodes = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];
    var timeLabels = { rapid: 'Rápidas', blitz: 'Blitz', bullet: 'Bullet', daily: 'Diário' };

    var filtered = [];
    for (var i = 0; i < rawGames.length; i++) {
      var g = rawGames[i];
      if (!g || !g.pgn) continue;
      if (g.rules && g.rules !== 'chess') continue; // Apenas xadrez padrão

      var wUser = (g.white && g.white.username) || 'Brancas';
      var bUser = (g.black && g.black.username) || 'Pretas';
      var userColor = bUser.toLowerCase() === target ? 'b' : 'w';
      var userSide = userColor === 'w' ? g.white : g.black;
      var oppSide = userColor === 'w' ? g.black : g.white;

      var rawRes = (userSide && userSide.result) || '';
      var outcome = 'loss';
      if (rawRes === 'win') outcome = 'win';
      else if (drawCodes.indexOf(rawRes) !== -1) outcome = 'draw';

      var endReason = outcome === 'win'
        ? (resultMap[(oppSide && oppSide.result) || ''] || 'Vitória')
        : (resultMap[rawRes] || rawRes || 'Encerrada');

      var ecoCodeMatch = g.pgn.match(/\[ECO\s+"([^"]+)"\]/);
      var ecoCode = ecoCodeMatch ? ecoCodeMatch[1] : '';
      var ecoName = global.GameReviewer && typeof global.GameReviewer.prettifyEcoUrl === 'function'
        ? global.GameReviewer.prettifyEcoUrl(g.eco || '')
        : '';

      var rawWAcc = g.accuracies ? parseFloat(g.accuracies.white) : NaN;
      var rawBAcc = g.accuracies ? parseFloat(g.accuracies.black) : NaN;
      var chessComAcc = (isFinite(rawWAcc) && isFinite(rawBAcc) && rawWAcc > 0 && rawBAcc > 0)
        ? { white: Number(rawWAcc.toFixed(1)), black: Number(rawBAcc.toFixed(1)) }
        : null;

      filtered.push({
        id: g.uuid || g.url || ('game-' + i + '-' + (g.end_time || 0)),
        url: g.url || PROFILE_URL,
        pgn: g.pgn,
        endTime: g.end_time || 0,
        timeClass: g.time_class || 'rapid',
        timeLabel: timeLabels[g.time_class] || (g.time_class || 'Xadrez'),
        rated: g.rated !== false,
        userColor: userColor,
        userRating: (userSide && userSide.rating) || '',
        opponentName: (oppSide && oppSide.username) || 'Oponente',
        opponentRating: (oppSide && oppSide.rating) || '',
        white: g.white,
        black: g.black,
        outcome: outcome, // 'win' | 'loss' | 'draw'
        endReason: endReason,
        ecoCode: ecoCode,
        ecoName: ecoName,
        chessComAcc: chessComAcc
      });
    }

    filtered.sort(function (a, b) {
      return (b.endTime || 0) - (a.endTime || 0);
    });

    return filtered.slice(0, 25);
  }

  function fetchRecentGames() {
    return fetchJson(API_ARCHIVES, 8000)
      .then(function (archData) {
        var archives = (archData && Array.isArray(archData.archives)) ? archData.archives : [];
        if (!archives.length) return [];

        // Pega os 3 meses mais recentes para garantir 25 partidas completas mesmo em períodos mais calmos
        var recentUrls = archives.slice(-3).reverse();
        return Promise.all(
          recentUrls.map(function (u) {
            return fetchJson(u, 9000).catch(function () { return { games: [] }; });
          })
        ).then(function (monthPayloads) {
          var combined = [];
          for (var i = 0; i < monthPayloads.length; i++) {
            if (monthPayloads[i] && Array.isArray(monthPayloads[i].games)) {
              combined = combined.concat(monthPayloads[i].games);
            }
          }
          return normalizeChessComGames(combined);
        });
      });
  }

  function refreshAll(manualTrigger, forceRestart) {
    if (syncState.loading && !forceRestart) return Promise.resolve();

    var reqToken = ++activeRequestToken;
    var reqUsername = USERNAME;
    syncState.loading = true;
    syncState.notFound = false;
    renderProfileBlock();
    if (syncState.onLoadingChanged) syncState.onLoadingChanged(true, !!manualTrigger);

    var profileNotFound = false;

    return Promise.all([
      fetchJson(API_PROFILE, 7500).catch(function (err) {
        if (err && err.status === 404) profileNotFound = true;
        return null;
      }),
      fetchJson(API_STATS, 7500).catch(function () { return null; }),
      fetchRecentGames().catch(function () { return null; })
    ])
      .then(function (results) {
        if (reqToken !== activeRequestToken) return null;

        var profile = results[0];
        var stats = results[1];
        var games = results[2];

        var anySuccess = !!(profile || stats || Array.isArray(games));
        if (profile) {
          syncState.profile = profile;
          if (profile.username && profile.username.toLowerCase() === reqUsername.toLowerCase()) {
            USERNAME = profile.username;
            rebuildEndpoints();
            try {
              if (global.localStorage) global.localStorage.setItem(USERNAME_STORAGE_KEY, USERNAME);
            } catch (e) { /* ignore */ }
          }
        }
        if (stats) syncState.stats = stats;
        if (Array.isArray(games)) syncState.games = games;

        syncState.notFound = !anySuccess && profileNotFound;
        syncState.lastError = !anySuccess;
        if (anySuccess) {
          syncState.lastUpdated = new Date();
        }
        syncState.loading = false;
        renderProfileBlock();

        var payload = {
          username: USERNAME,
          profile: syncState.profile,
          stats: syncState.stats,
          games: syncState.games,
          failed: syncState.lastError,
          notFound: syncState.notFound,
          manual: !!manualTrigger,
          lastUpdated: syncState.lastUpdated
        };
        if (syncState.onLoadingChanged) syncState.onLoadingChanged(false, !!manualTrigger);
        if (syncState.onDataUpdated) syncState.onDataUpdated(payload);
        return payload;
      })
      .catch(function () {
        if (reqToken !== activeRequestToken) return null;
        syncState.loading = false;
        syncState.lastError = true;
        renderProfileBlock();
        var errPayload = {
          username: USERNAME,
          profile: syncState.profile,
          stats: syncState.stats,
          games: syncState.games,
          failed: true,
          notFound: profileNotFound,
          manual: !!manualTrigger,
          lastUpdated: syncState.lastUpdated
        };
        if (syncState.onLoadingChanged) syncState.onLoadingChanged(false, !!manualTrigger);
        if (syncState.onDataUpdated) syncState.onDataUpdated(errPayload);
        return errPayload;
      });
  }

  function setUsername(rawInput) {
    var clean = sanitizeUsername(rawInput);
    if (!clean) {
      return Promise.resolve({
        ok: false,
        invalid: true,
        error: 'Informe um username válido do Chess.com (2 a 32 caracteres: letras, números, _ ou -).'
      });
    }

    USERNAME = clean;
    rebuildEndpoints();
    try {
      if (global.localStorage) {
        global.localStorage.setItem(USERNAME_STORAGE_KEY, USERNAME);
      }
    } catch (e) { /* ignore */ }

    syncState.profile = null;
    syncState.stats = null;
    syncState.games = [];
    syncState.lastUpdated = null;
    syncState.lastError = false;
    syncState.notFound = false;
    renderProfileBlock();

    if (syncState.onAccountChanged) {
      syncState.onAccountChanged(USERNAME);
    }

    return refreshAll(true, true).then(function (payload) {
      if (!payload) return { ok: false, superseded: true };
      if (payload.notFound) {
        return {
          ok: false,
          notFound: true,
          username: USERNAME,
          error: 'Conta "' + USERNAME + '" não encontrada no Chess.com. Confira o username e tente novamente.'
        };
      }
      if (payload.failed) {
        return {
          ok: false,
          username: USERNAME,
          error: 'Conta alterada para "' + USERNAME + '", mas não foi possível conectar ao Chess.com agora.'
        };
      }
      return {
        ok: true,
        username: USERNAME,
        gamesCount: (payload.games || []).length,
        payload: payload
      };
    });
  }

  function getUsername() {
    return USERNAME;
  }

  function init(config) {
    config = config || {};
    syncState.container = document.getElementById(config.profileContainerId || 'chesscomProfile');
    syncState.onDataUpdated = config.onDataUpdated || null;
    syncState.onLoadingChanged = config.onLoadingChanged || null;
    syncState.onOpenProfileDashboard = config.onOpenProfileDashboard || null;
    syncState.onAccountChanged = config.onAccountChanged || null;

    renderProfileBlock();
    if (typeof fetch === 'function') {
      refreshAll(false);
    }
  }

  global.ChessComSync = {
    USERNAME: USERNAME,
    PROFILE_URL: PROFILE_URL,
    getUsername: getUsername,
    setUsername: setUsername,
    sanitizeUsername: sanitizeUsername,
    init: init,
    refreshAll: refreshAll,
    getState: function () { return syncState; }
  };

  // Mantém compatibilidade com a assinatura anterior
  global.initChessComProfile = function (containerId) {
    init({ profileContainerId: containerId });
  };
})(window);
