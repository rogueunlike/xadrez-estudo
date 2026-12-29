(function (global) {
  'use strict';

  var STORAGE_REPO_KEY = 'xadrez_updater_github_repo_v1';
  var STORAGE_DISMISSED_KEY = 'xadrez_updater_dismissed_tag_v1';

  var FALLBACK_META = {
    appName: 'Escaque',
    version: '2.0.0',
    versionCode: 10,
    githubRepo: 'rogueunlike/xadrez-estudo',
    releaseNotes: ''
  };

  var state = {
    meta: Object.assign({}, FALLBACK_META),
    githubRepo: '',
    isAndroid: false,
    checking: false,
    latestRelease: null,
    onToast: null
  };

  var els = {};

  function toast(msg) {
    if (typeof state.onToast === 'function') {
      state.onToast(msg);
    }
  }

  function cleanRepoSlug(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    // Aceita "usuario/repo" ou URL completa "https://github.com/usuario/repo"
    s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '');
    s = s.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
    var parts = s.split('/');
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return parts[0] + '/' + parts[1];
    }
    return '';
  }

  function parseSemver(ver) {
    var clean = String(ver || '0.0.0').trim().replace(/^v/i, '').split('-')[0];
    var parts = clean.split('.');
    return [
      parseInt(parts[0], 10) || 0,
      parseInt(parts[1], 10) || 0,
      parseInt(parts[2], 10) || 0
    ];
  }

  function extractBuildNumber(tagOrName) {
    var m = String(tagOrName || '').match(/(?:build|b|r)[._-]?(\d+)/i);
    return m ? (parseInt(m[1], 10) || 0) : 0;
  }

  function isRemoteNewer(remoteTag, remoteName) {
    var remoteBuild = extractBuildNumber(remoteTag) || extractBuildNumber(remoteName);
    var localBuild = parseInt(state.meta.versionCode, 10) || 1;
    if (remoteBuild > 0 && remoteBuild > localBuild) {
      return true;
    }

    var r = parseSemver(remoteTag);
    var l = parseSemver(state.meta.version);
    for (var i = 0; i < 3; i++) {
      if (r[i] > l[i]) return true;
      if (r[i] < l[i]) return false;
    }
    return false;
  }

  function cacheElements() {
    els.banner = document.getElementById('appUpdateBanner');
    els.bannerTitle = document.getElementById('appUpdateBannerTitle');
    els.bannerNotes = document.getElementById('appUpdateBannerNotes');
    els.btnBannerInstall = document.getElementById('btnAppUpdateInstall');
    els.btnBannerDismiss = document.getElementById('btnAppUpdateDismiss');

    els.versionText = document.getElementById('appUpdaterVersionText');
    els.envBadge = document.getElementById('appUpdaterEnvBadge');
    els.repoInput = document.getElementById('appUpdaterRepoInput');
    els.btnSaveRepo = document.getElementById('btnAppUpdaterSaveRepo');
    els.btnCheckNow = document.getElementById('btnAppUpdaterCheckNow');
    els.statusBox = document.getElementById('appUpdaterStatusBox');
  }

  function renderVersionHeader() {
    if (els.versionText) {
      els.versionText.textContent = 'v' + state.meta.version + ' (Build #' + (state.meta.versionCode || 1) + ')';
    }
    if (els.envBadge) {
      els.envBadge.textContent = state.isAndroid ? 'App Android (.apk)' : 'Navegador Desktop';
    }
    if (els.repoInput && !els.repoInput.value && state.githubRepo) {
      els.repoInput.value = state.githubRepo;
    }
  }

  function setStatus(kind, message, actionRelease) {
    if (!els.statusBox) return;
    els.statusBox.className = 'app-updater-status app-updater-status--' + (kind || 'idle');
    els.statusBox.innerHTML = '';

    var txt = document.createElement('span');
    txt.className = 'app-updater-status__text';
    txt.textContent = message;
    els.statusBox.appendChild(txt);

    if (actionRelease && actionRelease.apkUrl) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--primary btn--xs';
      btn.textContent = state.isAndroid ? 'Baixar e atualizar (.apk)' : 'Abrir versão ' + actionRelease.tag;
      btn.addEventListener('click', function () {
        triggerInstall(actionRelease);
      });
      els.statusBox.appendChild(btn);
    }
  }

  function showUpdateBanner(rel) {
    if (!els.banner || !rel) return;
    if (els.bannerTitle) {
      els.bannerTitle.textContent = 'Nova versão disponível: ' + rel.tag;
    }
    if (els.bannerNotes) {
      var cleanNotes = String(rel.notes || '').replace(/\s+/g, ' ').trim();
      els.bannerNotes.textContent = cleanNotes
        ? (cleanNotes.length > 120 ? cleanNotes.slice(0, 117) + '...' : cleanNotes)
        : 'Toque em Atualizar para baixar e instalar por cima mantendo seus dados salvos.';
    }
    els.banner.hidden = false;
  }

  function hideUpdateBanner() {
    if (els.banner) els.banner.hidden = true;
  }

  function triggerInstall(rel) {
    if (!rel) return;
    var url = rel.apkUrl || rel.htmlUrl;
    if (!url) {
      toast('Link do APK não encontrado nesta versão.');
      return;
    }

    if (state.isAndroid && global.AndroidAppBridge && typeof global.AndroidAppBridge.downloadAndInstallApk === 'function' && rel.apkUrl) {
      toast('Baixando atualização ' + rel.tag + '... O instalador abrirá ao concluir.');
      try {
        global.AndroidAppBridge.downloadAndInstallApk(rel.apkUrl, rel.tag || 'update');
      } catch (e) {
        if (typeof global.AndroidAppBridge.openExternalUrl === 'function') {
          global.AndroidAppBridge.openExternalUrl(rel.apkUrl);
        }
      }
      return;
    }

    if (state.isAndroid && global.AndroidAppBridge && typeof global.AndroidAppBridge.openExternalUrl === 'function') {
      global.AndroidAppBridge.openExternalUrl(url);
      return;
    }

    global.open(url, '_blank', 'noopener,noreferrer');
  }

  function pickApkAsset(assets) {
    if (!Array.isArray(assets)) return null;
    for (var i = 0; i < assets.length; i++) {
      var a = assets[i];
      if (a && typeof a.name === 'string' && /\.apk$/i.test(a.name) && a.browser_download_url) {
        return a;
      }
    }
    return null;
  }

  function checkNow(isManual) {
    if (state.checking) return;

    var repo = cleanRepoSlug(state.githubRepo);
    if (!repo) {
      if (isManual) {
        setStatus('warn', 'Informe seu repositório GitHub (ex.: seu-usuario/xadrez-estudo) para buscar atualizações.');
        toast('Configure seu repositório GitHub em Configurações -> Atualizações.');
      } else {
        setStatus('idle', 'Pronto para checar atualizações assim que o repositório GitHub for configurado.');
      }
      return;
    }

    if (typeof global.fetch !== 'function') {
      if (isManual) setStatus('error', 'Este ambiente não suporta verificação online.');
      return;
    }

    state.checking = true;
    if (els.btnCheckNow) els.btnCheckNow.disabled = true;
    if (isManual) {
      setStatus('loading', 'Verificando novas versões em github.com/' + repo + '...');
    }

    var apiUrl = 'https://api.github.com/repos/' + repo + '/releases/latest';
    var ctrl = typeof global.AbortController === 'function' ? new global.AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 6500) : null;

    global.fetch(apiUrl, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (resp) {
        if (timer) clearTimeout(timer);
        if (resp.status === 404) {
          throw new Error('Nenhuma versão publicada ainda em ' + repo + '.');
        }
        if (!resp.ok) {
          throw new Error('Falha ao consultar GitHub (HTTP ' + resp.status + ').');
        }
        return resp.json();
      })
      .then(function (data) {
        state.checking = false;
        if (els.btnCheckNow) els.btnCheckNow.disabled = false;

        var tag = String(data.tag_name || data.name || '').trim();
        var apkAsset = pickApkAsset(data.assets);
        var rel = {
          tag: tag || 'nova versão',
          name: data.name || tag,
          notes: data.body || '',
          htmlUrl: data.html_url || ('https://github.com/' + repo + '/releases/latest'),
          apkUrl: apkAsset ? apkAsset.browser_download_url : null,
          apkName: apkAsset ? apkAsset.name : ''
        };
        state.latestRelease = rel;

        if (isRemoteNewer(rel.tag, rel.name)) {
          setStatus('available', 'Nova versão ' + rel.tag + ' disponível!', rel);
          var dismissedTag = '';
          try {
            dismissedTag = (global.localStorage && global.localStorage.getItem(STORAGE_DISMISSED_KEY)) || '';
          } catch (e) {}
          if (isManual || dismissedTag !== rel.tag) {
            showUpdateBanner(rel);
          }
          if (isManual) {
            toast('Nova versão ' + rel.tag + ' encontrada!');
          }
        } else {
          hideUpdateBanner();
          setStatus('ok', 'Seu app já está na versão mais recente (' + (tag || ('v' + state.meta.version)) + ').');
          if (isManual) {
            toast('Você já está na versão mais recente!');
          }
        }
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        state.checking = false;
        if (els.btnCheckNow) els.btnCheckNow.disabled = false;
        var msg = (err && err.name === 'AbortError')
          ? 'Sem resposta da rede (modo offline ativo).'
          : ((err && err.message) || 'Não foi possível verificar atualizações agora.');
        if (isManual) {
          setStatus('error', msg);
          toast(msg);
        }
      });
  }

  function loadLocalMetadata(doneCb) {
    // 1. Lê versão real do APK nativo quando rodando dentro do Android
    if (state.isAndroid && global.AndroidAppBridge) {
      try {
        if (typeof global.AndroidAppBridge.getAppVersionName === 'function') {
          var vName = global.AndroidAppBridge.getAppVersionName();
          if (vName) state.meta.version = String(vName);
        }
        if (typeof global.AndroidAppBridge.getAppVersionCode === 'function') {
          var vCode = parseInt(global.AndroidAppBridge.getAppVersionCode(), 10);
          if (vCode > 0) state.meta.versionCode = vCode;
        }
      } catch (e) {}
    }

    // 2. Carrega version.json (no APK via https://appassets.androidplatform.net/assets/www/version.json)
    var canFetchLocalJson = typeof global.fetch === 'function' && global.location && global.location.protocol !== 'file:';
    if (!canFetchLocalJson) {
      doneCb();
      return;
    }

    global.fetch('version.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (j && typeof j === 'object') {
          if (!state.isAndroid && j.version) state.meta.version = String(j.version);
          if (!state.isAndroid && j.versionCode) state.meta.versionCode = parseInt(j.versionCode, 10) || 1;
          if (j.githubRepo) state.meta.githubRepo = cleanRepoSlug(j.githubRepo);
          if (j.releaseNotes) state.meta.releaseNotes = String(j.releaseNotes);
        }
        doneCb();
      })
      .catch(function () {
        doneCb();
      });
  }

  function bindEvents() {
    if (els.btnBannerInstall) {
      els.btnBannerInstall.addEventListener('click', function () {
        if (state.latestRelease) triggerInstall(state.latestRelease);
      });
    }
    if (els.btnBannerDismiss) {
      els.btnBannerDismiss.addEventListener('click', function () {
        hideUpdateBanner();
        if (state.latestRelease && state.latestRelease.tag) {
          try {
            if (global.localStorage) {
              global.localStorage.setItem(STORAGE_DISMISSED_KEY, state.latestRelease.tag);
            }
          } catch (e) {}
        }
      });
    }
    if (els.btnSaveRepo && els.repoInput) {
      els.btnSaveRepo.addEventListener('click', function () {
        var slug = cleanRepoSlug(els.repoInput.value);
        if (!slug && els.repoInput.value.trim()) {
          toast('Formato inválido. Use usuario/repositorio (ex.: miguel/xadrez-estudo).');
          return;
        }
        state.githubRepo = slug;
        els.repoInput.value = slug;
        try {
          if (global.localStorage) {
            if (slug) global.localStorage.setItem(STORAGE_REPO_KEY, slug);
            else global.localStorage.removeItem(STORAGE_REPO_KEY);
          }
        } catch (e) {}
        if (slug) {
          toast('Repositório salvo: ' + slug + '. Verificando atualizações...');
          checkNow(true);
        } else {
          setStatus('idle', 'Repositório limpo.');
        }
      });
    }
    if (els.btnCheckNow) {
      els.btnCheckNow.addEventListener('click', function () {
        if (els.repoInput && els.repoInput.value.trim()) {
          var typed = cleanRepoSlug(els.repoInput.value);
          if (typed && typed !== state.githubRepo) {
            state.githubRepo = typed;
            try {
              if (global.localStorage) global.localStorage.setItem(STORAGE_REPO_KEY, typed);
            } catch (e) {}
          }
        }
        checkNow(true);
      });
    }
  }

  function init(opts) {
    opts = opts || {};
    state.onToast = typeof opts.onToast === 'function' ? opts.onToast : null;
    state.isAndroid = !!(global.AndroidAppBridge && typeof global.AndroidAppBridge.isAndroidApp === 'function' && global.AndroidAppBridge.isAndroidApp());

    if (state.isAndroid) {
      document.body.classList.add('is-android-app');
    }

    cacheElements();
    bindEvents();

    loadLocalMetadata(function () {
      var savedRepo = '';
      try {
        savedRepo = (global.localStorage && global.localStorage.getItem(STORAGE_REPO_KEY)) || '';
      } catch (e) {}
      state.githubRepo = cleanRepoSlug(savedRepo) || cleanRepoSlug(state.meta.githubRepo);
      renderVersionHeader();

      if (state.githubRepo) {
        setStatus('idle', 'Monitorando atualizações de ' + state.githubRepo + '.');
        // No app Android, checa silenciosamente ao abrir (se houver internet)
        if (state.isAndroid) {
          setTimeout(function () {
            checkNow(false);
          }, 2600);
        }
      } else {
        setStatus('idle', 'Ao gerar o APK pelo GitHub Actions, seu repositório é vinculado automaticamente.');
      }
    });
  }

  global.AppUpdater = {
    init: init,
    checkNow: checkNow,
    getMeta: function () { return Object.assign({}, state.meta, { githubRepo: state.githubRepo, isAndroid: state.isAndroid }); }
  };
})(window);
