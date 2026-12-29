/**
 * ============================================================================
 * CONTROLADOR PRINCIPAL DA APLICAÇÃO DE ESTUDO E REVISÃO DE XADREZ
 * ============================================================================
 * Integra:
 * - chess.js + chessboard.js (clique-para-mover, arrastar/soltar, promoção, roque, en passant)
 * - 12 aberturas clássicas animadas com Pausar / Retomar / Avançar 1 lance / Velocidade
 * - Sincronização manual e automática do perfil, Elo e histórico de partidas do Chess.com
 * - Revisão completa de partidas (Game Review): Barra de avaliação, Gráfico SVG clicável,
 *   Ponto de Virada, Mates perdidos (1-3 lances), Comparação com abertura, Fases e Dicas
 */

(function (global) {
  'use strict';

  var PIECE_ORDER = ['q', 'r', 'b', 'n', 'p'];
  var PIECE_VALUE_MAP = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  var INITIAL_COUNTS = { p: 8, n: 2, b: 2, r: 2, q: 1 };

  // --- Sintetizador Web Audio leve (sons no estilo chess.com sem arquivos externos) ---
  var SoundFX = (function () {
    var ctx = null;
    var enabled = true;

    function getCtx() {
      if (!enabled) return null;
      if (!ctx) {
        var AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) ctx = new AudioCtx();
      }
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function tone(freq, duration, type, gainVal, delay) {
      var c = getCtx();
      if (!c) return;
      var t0 = c.currentTime + (delay || 0);
      var osc = c.createOscillator();
      var g = c.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.55), t0 + duration);
      g.gain.setValueAtTime(gainVal || 0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.01);
    }

    function haptic(pattern) {
      try {
        if (global.navigator && typeof global.navigator.vibrate === 'function') {
          global.navigator.vibrate(pattern);
        }
      } catch (e) {}
    }

    return {
      setEnabled: function (val) { enabled = !!val; },
      tap: function () { haptic(10); },
      move: function () { haptic(12); tone(240, 0.065, 'triangle', 0.16); },
      capture: function () { haptic([14, 18, 14]); tone(190, 0.09, 'sawtooth', 0.15); tone(120, 0.07, 'triangle', 0.14, 0.02); },
      castle: function () { haptic(14); tone(240, 0.055, 'triangle', 0.14, 0); tone(280, 0.055, 'triangle', 0.14, 0.08); },
      check: function () { haptic([18, 28, 18]); tone(560, 0.1, 'sine', 0.14, 0); tone(440, 0.12, 'sine', 0.12, 0.09); },
      error: function () { haptic([24, 30, 24]); tone(210, 0.12, 'sine', 0.12, 0); tone(165, 0.16, 'sine', 0.11, 0.11); },
      brilliant: function () { haptic([12, 20, 12, 20, 22]); tone(523, 0.11, 'sine', 0.14, 0); tone(659, 0.11, 'sine', 0.14, 0.08); tone(784, 0.14, 'sine', 0.14, 0.16); tone(1046, 0.24, 'triangle', 0.14, 0.24); },
      gameOver: function () { haptic([20, 35, 30]); tone(440, 0.12, 'triangle', 0.14, 0); tone(554, 0.12, 'triangle', 0.14, 0.11); tone(659, 0.22, 'triangle', 0.14, 0.22); }
    };
  })();

  // --- Estado global da aplicação ---
  var state = {
    game: null,
    board: null,
    engine: null,
    arrows: null,

    orientation: 'white',
    userSide: 'w', // Cor que o jogador controla (atualiza automaticamente ao escolher abertura!)
    mode: 'study', // 'study' | 'bot-w' | 'bot-b'
    selectedBotId: 'bot-marx',
    botFilter: 'all',
    botFeedbackMode: 'arrows', // 'arrows' (Setas) | 'badge' (Classificação do lance) | 'none' (Nenhum)
    botSetup: {
      open: false,
      botId: null,
      chosenColor: null,
      wasRandom: false
    },
    lastMoveBadge: null, // { square: 'e4', classification: 'best' }
    arrowsEnabled: true,
    soundEnabled: true,
    xrayEnabled: false,    // Raio-X Tático (X): destaca peças penduradas/em perigo e alvos soltos
    controlMapEnabled: false, // Mapa de Domínio (C): mostra controle territorial das 64 casas
    zenMode: false,        // Modo Foco / Zen (Z): colapsa painéis laterais para concentração total
    clock: {
      preset: 'none',      // 'none' | '3+2' | '5+0' | '10+0' | '15+10'
      active: false,
      running: false,
      wMs: 0,
      bMs: 0,
      incMs: 0,
      lastTickMs: 0,
      timerId: null,
      flagged: false,
      lastLowBeepSec: -1
    },

    activeLeftTab: 'openings', // 'openings' | 'course' | 'bots' | 'games'
    activeRightTab: 'analysis', // 'analysis' | 'review' | 'basis'
    selectedOpeningId: null,
    selectedVariationIdx: 0, // 0 = Linha Principal, 1..N = variações da abertura
    openingPracticeMode: 'open', // 'open' (livre com setas/status) | 'locked' (trancado no melhor caminho)
    openingLockedTimer: null,
    filterSide: 'all',
    searchQuery: '',

    // Histórico do tabuleiro atual
    customStartFen: null,
    history: [],
    viewPly: 0,
    redoStack: [],
    lockedWrongAttempts: 0,

    // Estado do Leitor de Print de Tabuleiro (sem precisar de PGN)
    scan: {
      active: false,
      boardRevealed: false, // false = mostra configurador pré-tabuleiro (sem tabuleiro/spoilers!)
      srcCanvas: null,
      rect: null,
      lastResult: null,
      boardMap: {},
      userColor: 'w',
      turn: 'w',
      brush: 'play', // 'play' | 'erase' | 'wK'..'bP'
      drag: null,
      preMode: 'study', // 'study' | 'bot'
      preBotId: null,
      preBotFeedback: 'arrows', // 'arrows' | 'badge' | 'none'
      preArrowBias: 'impartial', // 'impartial' | 'partial'
      preArrowsOn: true,
      preEvalBar: true,
      preSoundOn: true,
      pieceStyleId: 'auto'
    },

    // Interação de peças
    selectedSquare: null,
    wasSelectedBeforeDrag: false,
    suppressNextClickOn: null,
    suppressClickTimer: null,
    lastTouchAt: 0,
    touchDragSource: null,
    touchTapStart: null,
    mobileSheet: null, // null | 'left' | 'right'
    pendingPromotion: null,
    rightClickStartSq: null,
    rightMarkedSquares: {},

    // Controle avançado de demo (com Pausar / Retomar / Avançar / Velocidade)
    playback: {
      active: false,
      paused: false,
      openingId: null,
      currentIdx: 0,
      targetPlies: 0,
      speedMs: 700,
      timer: null
    },
    botTimer: null,
    analysisJobId: 0,
    analysisTimer: null,
    analysisRaf: null,
    lastDeviation: null,

    // Dados sincronizados do Chess.com
    chessComGames: [],
    chessComStats: null,
    chessComFailed: false,
    userElo: 700, // Atualizado automaticamente pelo Elo real da conta ativa no Chess.com
    gameFilter: 'all',

    // Estado da Revisão de Partida (Game Review)
    review: {
      active: false,
      analyzing: false,
      cancelHandle: null,
      sourceInput: null,
      sourceId: null,
      perspective: 'auto',
      compareOpeningId: 'auto',
      engineId: 'stockfish-19-lite',
      pendingRestorePly: 0,
      report: null,
      showingBeforeComparison: false,
      retryEntry: null,
      retryFeedback: null,
      autoPlayTimer: null,
      activeCategory: null,
      categoryIdx: 0,
      subTab: 'summary',
      historyDrawerOpen: false,
      mateGuide: {
        active: false,
        ply: null,
        stepIdx: 0,
        timer: null
      }
    },

    // Linha do Tempo Alternativa (ramificação livre sobre PGN importado ou Revisão, preservando 100% da original)
    timeline: {
      hasOriginal: false,
      inBranch: false,
      fromReview: false,
      originPly: 0,
      originalHistory: [],
      originalStartFen: null,
      originalLabel: '',
      origNextMoveLabel: '',
      savedReviewState: null
    },
    replayTimer: null,

    // Estado do Modo Aprender / Praticar (estilo Chessreps)
    learn: {
      active: false,
      drillMode: false, // false = Aprender (guiado), true = Praticar (memória sem dica automática)
      openingId: null,
      lines: [],
      lineIdx: 0,
      stepIdx: 0,
      userSide: 'w',
      oppTimer: null,
      completed: false,
      correctMoves: 0,
      wrongAttempts: 0
    },

    // Estado do Curso Progressivo "Aprendizado" (Hub -> Lições ou Puzzles)
    matchHudOpen: false,
    course: {
      view: 'hub', // 'hub' | 'lessons' | 'puzzles'
      hubTab: 'lessons', // 'lessons' | 'puzzles'
      active: false,
      levelId: null,
      lessonId: null,
      solved: false,
      expandedLevelId: 'level-1',
      sessionCorrect: 0,
      sessionWrong: 0
    },

    // Estado dos Puzzles Realistas & Blindagem Mental
    puzzle: {
      active: false,
      currentId: null,
      activeLine: null,
      stepIdx: 0,
      solved: false,
      revealing: false,
      failedAttempt: false,
      usedHint: false,
      hintStage: 0,
      eloFilter: 'all',
      categoryFilter: 'all',
      oppTimer: null,
      revealTimer: null,
      sessionCorrect: 0,
      sessionWrong: 0
    },

    // Preferências persistentes (Modal de Configurações estilo Chessreps)
    prefs: {
      coachNotes: 'auto',         // 'auto' | 'every' | 'tap'
      arrowsMode: 'always',       // 'off' | 'notes' | 'always'
      arrowBias: 'impartial',     // 'impartial' | 'partial' (muda setas na vez do adversário!)
      evalBar: true,              // mostra barra de avaliação após cada lance
      squareCoords: true,         // mostra coordenada (a1-h8) em cada casa do tabuleiro
      analysisEngine: 'stockfish-19-lite', // 'stockfish-19-lite' | 'stockfish-19' | 'torch-4' | 'torch-4-lite'
      boardTheme: 'theme-escaque', // 'theme-escaque' | 'theme-walnut' | 'theme-green' | 'theme-default' | 'theme-lichess' | 'theme-blue' | 'theme-darkblue'
      pieceStyle: 'pieces-staunty', // 'pieces-lichess' | 'pieces-staunty' | 'pieces-ivory'
      boardSize: 'full',          // 'sm' | 'md' | 'lg' | 'full'
      coachFont: 'default',       // 'default' | 'large' | 'xlarge'
      trainingDepth: 'full',      // 'essentials' | 'full'
      skipSharedStart: false,
      confetti: true,
      autoFlip: true,
      smartSwitch: true,
      soundEnabled: true,
      completedLines: {},
      completedCourseLessons: {},
      seenCourseLessons: {},
      activeCourseDeck: {},
      unlockedCourseLevel: 1,
      courseRefreshCount: 0,
      puzzleRating: 900,
      solvedPuzzles: {},
      puzzleStreak: 0,
      puzzleBestStreak: 0
    }
  };

  var dom = {};

  function cacheDom() {
    dom.cdnErrorBanner = document.getElementById('cdnErrorBanner');
    dom.boardFrame = document.getElementById('boardFrame');
    dom.chessboard = document.getElementById('chessboard');
    dom.arrowOverlay = document.getElementById('arrowOverlay');
    dom.moveBadgeOverlay = document.getElementById('moveBadgeOverlay');

    // Overlay central de setup Eu x IA
    dom.botMatchSetupOverlay = document.getElementById('botMatchSetupOverlay');
    // Painel de Configurações da Partida (mesma área do tabuleiro com fundo borrado)
    dom.matchHudOverlay = document.getElementById('matchHudOverlay');
    dom.btnOpenMatchHud = document.getElementById('btnOpenMatchHud');
    dom.btnMatchHudSummary = document.getElementById('btnMatchHudSummary');
    dom.matchHudSummaryText = document.getElementById('matchHudSummaryText');
    dom.btnCloseMatchHud = document.getElementById('btnCloseMatchHud');
    dom.btnHudDone = document.getElementById('btnHudDone');
    dom.btnHudOpenAppearance = document.getElementById('btnHudOpenAppearance');
    dom.btnHudToggleArrows = document.getElementById('btnHudToggleArrows');
    dom.btnHudToggleEvalBar = document.getElementById('btnHudToggleEvalBar');
    dom.btnHudToggleSound = document.getElementById('btnHudToggleSound');
    dom.btnHudToggleCoords = document.getElementById('btnHudToggleCoords');
    dom.btnHudToggleXray = document.getElementById('btnHudToggleXray');
    dom.btnHudToggleControl = document.getElementById('btnHudToggleControl');
    dom.btnToggleXray = document.getElementById('btnToggleXray');
    dom.topPlayerClock = document.getElementById('topPlayerClock');
    dom.bottomPlayerClock = document.getElementById('bottomPlayerClock');
    dom.setupClockPills = document.getElementById('setupClockPills');
    dom.btnToggleZen = document.getElementById('btnToggleZen');
    dom.btnExitZenFloat = document.getElementById('btnExitZenFloat');
    dom.btnOpenShortcuts = document.getElementById('btnOpenShortcuts');
    dom.shortcutsModal = document.getElementById('shortcutsModal');
    dom.btnCloseShortcuts = document.getElementById('btnCloseShortcuts');
    dom.gameOverOverlay = document.getElementById('gameOverOverlay');
    dom.gameOverBadge = document.getElementById('gameOverBadge');
    dom.gameOverTitle = document.getElementById('gameOverTitle');
    dom.gameOverSub = document.getElementById('gameOverSub');
    dom.gameOverUserAcc = document.getElementById('gameOverUserAcc');
    dom.gameOverMoves = document.getElementById('gameOverMoves');
    dom.gameOverOppAcc = document.getElementById('gameOverOppAcc');
    dom.btnGameOverReview = document.getElementById('btnGameOverReview');
    dom.btnGameOverRematch = document.getElementById('btnGameOverRematch');
    dom.btnGameOverClose = document.getElementById('btnGameOverClose');
    dom.hudAnalysisEngineSelect = document.getElementById('hudAnalysisEngineSelect');
    dom.btnSuggestionsBiasBadge = document.getElementById('btnSuggestionsBiasBadge');

    // Chrome Mobile Nativo (Barra inferior, faixa ao vivo acima do tabuleiro e sheets deslizantes)
    dom.btnMobileMenuPill = document.getElementById('btnMobileMenuPill');
    dom.mobileMenuPillText = document.getElementById('mobileMenuPillText');
    dom.mobileSheetBackdrop = document.getElementById('mobileSheetBackdrop');
    dom.mobileLeftSheetTitle = document.getElementById('mobileLeftSheetTitle');
    dom.btnCloseMobileLeftSheet = document.getElementById('btnCloseMobileLeftSheet');
    dom.mobileRightSheetTitle = document.getElementById('mobileRightSheetTitle');
    dom.btnCloseMobileRightSheet = document.getElementById('btnCloseMobileRightSheet');
    dom.mobileLiveBanner = document.getElementById('mobileLiveBanner');
    dom.mobileLiveBadge = document.getElementById('mobileLiveBadge');
    dom.mobileLiveTitle = document.getElementById('mobileLiveTitle');
    dom.mobileLiveBestPill = document.getElementById('mobileLiveBestPill');
    dom.mobileLiveMsg = document.getElementById('mobileLiveMsg');
    dom.btnMobileLiveUndo = document.getElementById('btnMobileLiveUndo');
    dom.btnMobileLiveCorrect = document.getElementById('btnMobileLiveCorrect');
    dom.btnMobileAltReturn = document.getElementById('btnMobileAltReturn');
    dom.altTimelineBar = document.getElementById('altTimelineBar');
    dom.altTimelineSummary = document.getElementById('altTimelineSummary');
    dom.btnAltTimelineRewind = document.getElementById('btnAltTimelineRewind');
    dom.btnAltTimelineReturn = document.getElementById('btnAltTimelineReturn');
    dom.btnLoadPastedPgnDirect = document.getElementById('btnLoadPastedPgnDirect');
    dom.btnMobileOpenDetails = document.getElementById('btnMobileOpenDetails');
    dom.btnMobileSheetDetails = document.getElementById('btnMobileSheetDetails');
    dom.mobileBottomNav = document.getElementById('mobileBottomNav');
    dom.setupBotAvatar = document.getElementById('setupBotAvatar');
    dom.setupMatchupTitle = document.getElementById('setupMatchupTitle');
    dom.setupMatchupSub = document.getElementById('setupMatchupSub');
    dom.setupStepColor = document.getElementById('setupStepColor');
    dom.setupStepFeedback = document.getElementById('setupStepFeedback');
    dom.setupChosenColorPill = document.getElementById('setupChosenColorPill');
    dom.btnCancelBotSetup = document.getElementById('btnCancelBotSetup');
    dom.btnBackBotSetup = document.getElementById('btnBackBotSetup');
    dom.btnCancelBotSetup2 = document.getElementById('btnCancelBotSetup2');

    dom.evalBar = document.getElementById('evalBar');
    dom.evalBarWhiteFill = document.getElementById('evalBarWhiteFill');
    dom.evalBarScore = document.getElementById('evalBarScore');

    // Termômetro vertical de precisão na Revisão
    dom.reviewAccThermometer = document.getElementById('reviewAccThermometer');
    dom.accThermTopCap = document.getElementById('accThermTopCap');
    dom.accThermTopDot = document.getElementById('accThermTopDot');
    dom.accThermTopNum = document.getElementById('accThermTopNum');
    dom.accThermTopLbl = document.getElementById('accThermTopLbl');
    dom.accThermTopFill = document.getElementById('accThermTopFill');
    dom.accThermBotCap = document.getElementById('accThermBotCap');
    dom.accThermBotDot = document.getElementById('accThermBotDot');
    dom.accThermBotNum = document.getElementById('accThermBotNum');
    dom.accThermBotLbl = document.getElementById('accThermBotLbl');
    dom.accThermBotFill = document.getElementById('accThermBotFill');

    // Tela Pré-Tabuleiro de Ler Print (pergunta tudo ANTES de aparecer o tabuleiro!)
    dom.scanSetupSection = document.getElementById('scanSetupSection');
    dom.scanPreDropStage = document.getElementById('scanPreDropStage');
    dom.scanPreDropZone = document.getElementById('scanPreDropZone');
    dom.btnScanPrePaste = document.getElementById('btnScanPrePaste');
    dom.btnScanPrePick = document.getElementById('btnScanPrePick');
    dom.scanPreConfigStage = document.getElementById('scanPreConfigStage');
    dom.scanPreStatusPill = document.getElementById('scanPreStatusPill');
    dom.scanPreConfigSub = document.getElementById('scanPreConfigSub');
    dom.btnScanPreChange = document.getElementById('btnScanPreChange');
    dom.btnScanPreRescan = document.getElementById('btnScanPreRescan');
    dom.scanPreCanvas = document.getElementById('scanPreCanvas');
    dom.btnScanPreModeStudy = document.getElementById('btnScanPreModeStudy');
    dom.btnScanPreModeBot = document.getElementById('btnScanPreModeBot');
    dom.btnScanPreColorW = document.getElementById('btnScanPreColorW');
    dom.btnScanPreColorB = document.getElementById('btnScanPreColorB');
    dom.btnScanPreTurnW = document.getElementById('btnScanPreTurnW');
    dom.btnScanPreTurnB = document.getElementById('btnScanPreTurnB');
    dom.scanPreBotBlock = document.getElementById('scanPreBotBlock');
    dom.scanPreBotSelect = document.getElementById('scanPreBotSelect');
    dom.scanPreFbGroup = document.getElementById('scanPreFbGroup');
    dom.scanPreExtrasHeading = document.getElementById('scanPreExtrasHeading');
    dom.scanPreBiasRow = document.getElementById('scanPreBiasRow');
    dom.scanPreBiasGroup = document.getElementById('scanPreBiasGroup');
    dom.scanPreBiasHint = document.getElementById('scanPreBiasHint');
    dom.btnScanPreToggleArrows = document.getElementById('btnScanPreToggleArrows');
    dom.btnScanPreToggleEval = document.getElementById('btnScanPreToggleEval');
    dom.btnScanPreToggleSound = document.getElementById('btnScanPreToggleSound');
    dom.scanPreWarnBanner = document.getElementById('scanPreWarnBanner');
    dom.btnScanPreEditFirst = document.getElementById('btnScanPreEditFirst');
    dom.btnScanPreStart = document.getElementById('btnScanPreStart');
    dom.scanPreStyleSelect = document.getElementById('scanPreStyleSelect');
    dom.scanSideStyleSelect = document.getElementById('scanSideStyleSelect');

    // Modo Aprender estilo Chessreps
    dom.learnProgressWrap = document.getElementById('learnProgressWrap');
    dom.learnProgressLabel = document.getElementById('learnProgressLabel');
    dom.learnProgressPct = document.getElementById('learnProgressPct');
    dom.learnProgressFill = document.getElementById('learnProgressFill');
    dom.chessrepsPanel = document.getElementById('chessrepsPanel');
    dom.crModeBadge = document.getElementById('crModeBadge');
    dom.crOpeningTitle = document.getElementById('crOpeningTitle');
    dom.btnExitLearnMode = document.getElementById('btnExitLearnMode');
    dom.crVariationSelect = document.getElementById('crVariationSelect');
    dom.crBubble = document.getElementById('crBubble');
    dom.crBubbleText = document.getElementById('crBubbleText');
    dom.crBubbleCta = document.getElementById('crBubbleCta');
    dom.crBubbleSub = document.getElementById('crBubbleSub');
    dom.btnCrOpenSettings = document.getElementById('btnCrOpenSettings');
    dom.btnCrToggleDrill = document.getElementById('btnCrToggleDrill');
    dom.btnCrHint = document.getElementById('btnCrHint');
    dom.btnCrNextVar = document.getElementById('btnCrNextVar');
    dom.btnCrPrev = document.getElementById('btnCrPrev');
    dom.btnCrNext = document.getElementById('btnCrNext');
    dom.studyBasisCard = document.getElementById('studyBasisCard');
    dom.studyBasisEmpty = document.getElementById('studyBasisEmpty');
    dom.reviewEmptyPlaceholder = document.getElementById('reviewEmptyPlaceholder');

    // Controlador Unificado (Demo / Revisão / Partida)
    dom.transportContextTag = document.getElementById('transportContextTag');
    dom.transportScrubber = document.getElementById('transportScrubber');
    dom.transportCounter = document.getElementById('transportCounter');
    dom.btnTransportStart = document.getElementById('btnTransportStart');
    dom.btnTransportPrev = document.getElementById('btnTransportPrev');
    dom.btnTransportPlayPause = document.getElementById('btnTransportPlayPause');
    dom.transportPlayIcon = document.getElementById('transportPlayIcon');
    dom.transportPlayLabel = document.getElementById('transportPlayLabel');
    dom.btnTransportNext = document.getElementById('btnTransportNext');
    dom.btnTransportEnd = document.getElementById('btnTransportEnd');

    // Abas coluna direita + Faixa rápida de Contra-Aberturas
    dom.matchupQuickStrip = document.getElementById('matchupQuickStrip');
    dom.matchupQuickText = document.getElementById('matchupQuickText');
    dom.matchupQuickCta = document.getElementById('matchupQuickCta');
    dom.rtabBtnAnalysis = document.getElementById('rtabBtnAnalysis');
    dom.rtabBtnMatchups = document.getElementById('rtabBtnMatchups');
    dom.matchupsCountBadge = document.getElementById('matchupsCountBadge');
    dom.rtabBtnReview = document.getElementById('rtabBtnReview');
    dom.rtabBtnBasis = document.getElementById('rtabBtnBasis');
    dom.rtabPanelAnalysis = document.getElementById('rtabPanelAnalysis');
    dom.rtabPanelMatchups = document.getElementById('rtabPanelMatchups');
    dom.matchupsEmpty = document.getElementById('matchupsEmpty');
    dom.matchupsPanelContent = document.getElementById('matchupsPanelContent');
    dom.rtabPanelReview = document.getElementById('rtabPanelReview');
    dom.rtabPanelBasis = document.getElementById('rtabPanelBasis');

    dom.coachRetryBar = document.getElementById('coachRetryBar');
    dom.btnCoachRetryMistake = document.getElementById('btnCoachRetryMistake');
    dom.btnCoachShowCompare = document.getElementById('btnCoachShowCompare');

    dom.promotionModal = document.getElementById('promotionModal');
    dom.promotionChoices = document.getElementById('promotionChoices');
    dom.btnCancelPromotion = document.getElementById('btnCancelPromotion');

    dom.topPlayerDot = document.getElementById('topPlayerDot');
    dom.topPlayerName = document.getElementById('topPlayerName');
    dom.topTurnBadge = document.getElementById('topTurnBadge');
    dom.topCaptured = document.getElementById('topCaptured');

    dom.bottomPlayerDot = document.getElementById('bottomPlayerDot');
    dom.bottomPlayerName = document.getElementById('bottomPlayerName');
    dom.bottomTurnBadge = document.getElementById('bottomTurnBadge');
    dom.bottomCaptured = document.getElementById('bottomCaptured');

    // Navegação superior principal (Aberturas | Aprendizado | IAs | Histórico | Ler Print | Chat)
    dom.tabBtnOpenings = document.getElementById('tabBtnOpenings');
    dom.tabBtnCourse = document.getElementById('tabBtnCourse');
    dom.tabBtnBots = document.getElementById('tabBtnBots');
    dom.tabBtnGames = document.getElementById('tabBtnGames');
    dom.tabBtnScan = document.getElementById('tabBtnScan');
    dom.tabBtnChat = document.getElementById('tabBtnChat');
    dom.coachChatSection = document.getElementById('coachChatSection');
    dom.courseNavProgress = document.getElementById('courseNavProgress');
    dom.tabPanelOpenings = document.getElementById('tabPanelOpenings');
    dom.tabPanelCourse = document.getElementById('tabPanelCourse');
    dom.tabPanelBots = document.getElementById('tabPanelBots');
    dom.tabPanelGames = document.getElementById('tabPanelGames');
    dom.tabPanelScan = document.getElementById('tabPanelScan');

    // Leitor de Print de Tabuleiro
    dom.scanDropZone = document.getElementById('scanDropZone');
    dom.scanFileInput = document.getElementById('scanFileInput');
    dom.btnScanPasteClipboard = document.getElementById('btnScanPasteClipboard');
    dom.btnScanPickFile = document.getElementById('btnScanPickFile');
    dom.scanPreviewWrap = document.getElementById('scanPreviewWrap');
    dom.scanStatusPill = document.getElementById('scanStatusPill');
    dom.btnScanRescan = document.getElementById('btnScanRescan');
    dom.btnScanNewImage = document.getElementById('btnScanNewImage');
    dom.scanCanvasStage = document.getElementById('scanCanvasStage');
    dom.scanPreviewCanvas = document.getElementById('scanPreviewCanvas');
    dom.scanMetaBox = document.getElementById('scanMetaBox');
    dom.btnScanUserW = document.getElementById('btnScanUserW');
    dom.btnScanUserB = document.getElementById('btnScanUserB');
    dom.btnScanTurnW = document.getElementById('btnScanTurnW');
    dom.btnScanTurnB = document.getElementById('btnScanTurnB');
    dom.scanSummaryText = document.getElementById('scanSummaryText');
    dom.scanPaletteBox = document.getElementById('scanPaletteBox');
    dom.btnScanModePlay = document.getElementById('btnScanModePlay');
    dom.scanPaletteGrid = document.getElementById('scanPaletteGrid');
    dom.btnScanBrushErase = document.getElementById('btnScanBrushErase');
    dom.btnScanClearBoard = document.getElementById('btnScanClearBoard');
    dom.scanActionsBox = document.getElementById('scanActionsBox');
    dom.btnScanPlayVsBot = document.getElementById('btnScanPlayVsBot');
    dom.btnScanCopyFen = document.getElementById('btnScanCopyFen');
    dom.gamesCountBadge = document.getElementById('gamesCountBadge');

    // Curso Progressivo "Aprendizado" & Puzzles Realistas
    dom.learningHubSection = document.getElementById('learningHubSection');
    dom.btnBackToLearningHub = document.getElementById('btnBackToLearningHub');
    dom.btnCourseSwitchLessons = document.getElementById('btnCourseSwitchLessons');
    dom.btnCourseSwitchPuzzles = document.getElementById('btnCourseSwitchPuzzles');
    dom.courseLessonsSidebarWrap = document.getElementById('courseLessonsSidebarWrap');
    dom.coursePuzzlesSidebarWrap = document.getElementById('coursePuzzlesSidebarWrap');
    dom.puzzleLeftStats = document.getElementById('puzzleLeftStats');
    dom.puzzleSideFilters = document.getElementById('puzzleSideFilters');
    dom.puzzleSideList = document.getElementById('puzzleSideList');
    dom.puzzleBoardBar = document.getElementById('puzzleBoardBar');
    dom.btnPuzzleBoardHint = document.getElementById('btnPuzzleBoardHint');
    dom.btnPuzzleBoardReset = document.getElementById('btnPuzzleBoardReset');
    dom.btnPuzzleBoardReveal = document.getElementById('btnPuzzleBoardReveal');
    dom.btnPuzzleBoardNext = document.getElementById('btnPuzzleBoardNext');
    dom.puzzlePlayPanel = document.getElementById('puzzlePlayPanel');
    dom.puzzleExpectedEloBadge = document.getElementById('puzzleExpectedEloBadge');
    dom.puzzleCategoryBadge = document.getElementById('puzzleCategoryBadge');
    dom.btnExitPuzzleMode = document.getElementById('btnExitPuzzleMode');
    dom.puzzleCover = document.getElementById('puzzleCover');
    dom.puzzleCoverImg = document.getElementById('puzzleCoverImg');
    dom.puzzleContext = document.getElementById('puzzleContext');
    dom.puzzleTitle = document.getElementById('puzzleTitle');
    dom.puzzleTurnPill = document.getElementById('puzzleTurnPill');
    dom.puzzleStepCounter = document.getElementById('puzzleStepCounter');
    dom.puzzlePrompt = document.getElementById('puzzlePrompt');
    dom.puzzleFeedbackBox = document.getElementById('puzzleFeedbackBox');
    dom.puzzleEloExplanation = document.getElementById('puzzleEloExplanation');
    dom.puzzleShieldBox = document.getElementById('puzzleShieldBox');
    dom.puzzleMentalShield = document.getElementById('puzzleMentalShield');
    dom.puzzleExplanation = document.getElementById('puzzleExplanation');
    dom.btnPuzzleHint = document.getElementById('btnPuzzleHint');
    dom.btnPuzzleReset = document.getElementById('btnPuzzleReset');
    dom.btnPuzzleReveal = document.getElementById('btnPuzzleReveal');
    dom.btnPuzzleNext = document.getElementById('btnPuzzleNext');

    dom.courseOverviewCard = document.getElementById('courseOverviewCard');
    dom.courseLevelsList = document.getElementById('courseLevelsList');
    dom.courseWelcomePanel = document.getElementById('courseWelcomePanel');
    dom.btnStartNextCourseLesson = document.getElementById('btnStartNextCourseLesson');
    dom.btnRefreshCourseWelcome = document.getElementById('btnRefreshCourseWelcome');
    dom.courseBoardBar = document.getElementById('courseBoardBar');
    dom.btnCourseBoardHint = document.getElementById('btnCourseBoardHint');
    dom.btnCourseBoardReset = document.getElementById('btnCourseBoardReset');
    dom.btnCourseBoardFlip = document.getElementById('btnCourseBoardFlip');
    dom.courseLessonPanel = document.getElementById('courseLessonPanel');
    dom.courseLessonCover = document.getElementById('courseLessonCover');
    dom.courseLessonCoverImg = document.getElementById('courseLessonCoverImg');
    dom.courseLessonLevelBadge = document.getElementById('courseLessonLevelBadge');
    dom.courseLessonConceptTag = document.getElementById('courseLessonConceptTag');
    dom.btnExitCourseLesson = document.getElementById('btnExitCourseLesson');
    dom.courseLessonTitle = document.getElementById('courseLessonTitle');
    dom.courseLessonSummary = document.getElementById('courseLessonSummary');
    dom.courseLessonPoints = document.getElementById('courseLessonPoints');
    dom.courseLessonMistake = document.getElementById('courseLessonMistake');
    dom.courseLessonChallengeBox = document.getElementById('courseLessonChallengeBox');
    dom.courseLessonPrompt = document.getElementById('courseLessonPrompt');
    dom.courseLessonFeedback = document.getElementById('courseLessonFeedback');
    dom.btnCourseHint = document.getElementById('btnCourseHint');
    dom.btnCourseReset = document.getElementById('btnCourseReset');
    dom.btnCourseRefreshLessons = document.getElementById('btnCourseRefreshLessons');
    dom.btnCourseNext = document.getElementById('btnCourseNext');

    // Treinadores e IAs de Campeões
    dom.selectedBotBanner = document.getElementById('selectedBotBanner');
    dom.botsList = document.getElementById('botsList');
    dom.botQuickSelect = document.getElementById('botQuickSelect');
    dom.botMatchStatusBar = document.getElementById('botMatchStatusBar');
    dom.botMatchStatusAvatar = document.getElementById('botMatchStatusAvatar');
    dom.botMatchStatusName = document.getElementById('botMatchStatusName');
    dom.botMatchStatusFeedback = document.getElementById('botMatchStatusFeedback');
    dom.btnReopenBotSetup = document.getElementById('btnReopenBotSetup');
    dom.btnReconfigBotBelow = document.getElementById('btnReconfigBotBelow');
    dom.profileDashboardSection = document.getElementById('profileDashboardSection');

    // Aberturas
    dom.openingsList = document.getElementById('openingsList');
    dom.openingsCount = document.getElementById('openingsCount');
    dom.openingSearch = document.getElementById('openingSearch');
    dom.activeOpeningBox = document.getElementById('activeOpeningBox');
    dom.chkSmartSwitch = document.getElementById('chkSmartSwitch');
    dom.chkAutoFlip = document.getElementById('chkAutoFlip');

    // Minhas Partidas / PGN
    dom.btnRefreshGames = document.getElementById('btnRefreshGames');
    dom.btnTogglePgnImport = document.getElementById('btnTogglePgnImport');
    dom.btnCalcAllHistoryAcc = document.getElementById('btnCalcAllHistoryAcc');
    dom.calcAllHistoryAccLabel = document.getElementById('calcAllHistoryAccLabel');
    dom.gamesSummaryStrip = document.getElementById('gamesSummaryStrip');
    dom.pgnImportBox = document.getElementById('pgnImportBox');
    dom.pgnTextarea = document.getElementById('pgnTextarea');
    dom.pgnPerspectiveSelect = document.getElementById('pgnPerspectiveSelect');
    dom.btnAnalyzePastedPgn = document.getElementById('btnAnalyzePastedPgn');
    dom.btnLoadSampleGame = document.getElementById('btnLoadSampleGame');
    dom.chesscomGamesList = document.getElementById('chesscomGamesList');

    // Painel de Revisão de Partida & Gaveta do Histórico
    dom.btnToggleReviewHistory = document.getElementById('btnToggleReviewHistory');
    dom.btnCloseReviewHistory = document.getElementById('btnCloseReviewHistory');
    dom.reviewDrawerBackdrop = document.getElementById('reviewDrawerBackdrop');
    dom.reviewPanel = document.getElementById('reviewPanel');
    dom.reviewPlayersHeading = document.getElementById('reviewPlayersHeading');
    dom.btnExitReview = document.getElementById('btnExitReview');
    dom.reviewPreEngineSelect = document.getElementById('reviewPreEngineSelect');
    dom.reviewEngineSelect = document.getElementById('reviewEngineSelect');
    dom.reviewOpeningSelect = document.getElementById('reviewOpeningSelect');
    dom.reviewProgressBox = document.getElementById('reviewProgressBox');
    dom.reviewProgressText = document.getElementById('reviewProgressText');
    dom.reviewProgressFill = document.getElementById('reviewProgressFill');
    dom.btnCancelReview = document.getElementById('btnCancelReview');
    dom.reviewResults = document.getElementById('reviewResults');
    dom.reviewAccuracyStrip = document.getElementById('reviewAccuracyStrip');
    dom.reviewCategoriesBox = document.getElementById('reviewCategoriesBox');
    dom.reviewFocusCard = document.getElementById('reviewFocusCard');
    dom.reviewInsightsBadge = document.getElementById('reviewInsightsBadge');
    dom.reviewSubPanelSummary = document.getElementById('reviewSubPanelSummary');
    dom.reviewSubPanelInsights = document.getElementById('reviewSubPanelInsights');
    dom.reviewSubPanelMoves = document.getElementById('reviewSubPanelMoves');
    dom.reviewMovesList = document.getElementById('reviewMovesList');
    dom.reviewTurningPointBox = document.getElementById('reviewTurningPointBox');
    dom.reviewEvalNowTag = document.getElementById('reviewEvalNowTag');
    dom.evalGraphWrap = document.getElementById('evalGraphWrap');
    dom.reviewBrilliantsBox = document.getElementById('reviewBrilliantsBox');
    dom.reviewMissedMatesBox = document.getElementById('reviewMissedMatesBox');
    dom.reviewPhasesBox = document.getElementById('reviewPhasesBox');
    dom.reviewTipsBox = document.getElementById('reviewTipsBox');

    // Coach / Melhores lances / Histórico
    dom.coachCard = document.getElementById('coachCard');
    dom.coachBadge = document.getElementById('coachBadge');
    dom.detectedOpeningTag = document.getElementById('detectedOpeningTag');
    dom.coachTitle = document.getElementById('coachTitle');
    dom.coachMessage = document.getElementById('coachMessage');
    dom.btnCoachRevealNote = document.getElementById('btnCoachRevealNote');
    dom.coachActions = document.getElementById('coachActions');
    dom.btnCoachUndo = document.getElementById('btnCoachUndo');
    dom.btnCoachShowCorrect = document.getElementById('btnCoachShowCorrect');
    dom.btnCoachContinue = document.getElementById('btnCoachContinue');

    dom.suggestionsSourceTag = document.getElementById('suggestionsSourceTag');
    dom.arrowBiasToggleBar = document.getElementById('arrowBiasToggleBar');
    dom.arrowBiasHint = document.getElementById('arrowBiasHint');
    dom.btnBiasImpartial = document.getElementById('btnBiasImpartial');
    dom.btnBiasPartial = document.getElementById('btnBiasPartial');
    dom.arrowLegendStandard = document.getElementById('arrowLegendStandard');
    dom.arrowLegendPartial = document.getElementById('arrowLegendPartial');
    dom.rareMoveWarningBanner = document.getElementById('rareMoveWarningBanner');
    dom.suggestionsList = document.getElementById('suggestionsList');
    dom.legendMistakeItem = document.getElementById('legendMistakeItem');

    dom.moveHistory = document.getElementById('moveHistory');
    dom.navCounter = document.getElementById('navCounter');
    dom.btnReviewCurrentGame = document.getElementById('btnReviewCurrentGame');
    dom.btnCopyPgn = document.getElementById('btnCopyPgn');

    dom.btnUndo = document.getElementById('btnUndo');
    dom.btnRedo = document.getElementById('btnRedo');
    dom.btnFlip = document.getElementById('btnFlip');
    dom.btnReset = document.getElementById('btnReset');
    dom.btnModeStudy = document.getElementById('btnModeStudy');
    dom.btnModeVsBot = document.getElementById('btnModeVsBot');
    dom.btnSwapBotSide = document.getElementById('btnSwapBotSide');

    dom.btnToggleSound = document.getElementById('btnToggleSound');
    dom.topSoundIcon = document.getElementById('topSoundIcon');
    dom.btnOpenSettings = document.getElementById('btnOpenSettings');

    // Modal de Configurações estilo Chessreps
    dom.settingsModal = document.getElementById('settingsModal');
    dom.btnCloseSettings = document.getElementById('btnCloseSettings');
    dom.btnModalSound = document.getElementById('btnModalSound');
    dom.modalSoundIcon = document.getElementById('modalSoundIcon');
    dom.modalSoundLabel = document.getElementById('modalSoundLabel');
    dom.btnSettingsSelectLine = document.getElementById('btnSettingsSelectLine');
    dom.coachNotesHint = document.getElementById('coachNotesHint');
    dom.arrowsModeHint = document.getElementById('arrowsModeHint');
    dom.chkEvalBar = document.getElementById('chkEvalBar');
    dom.chkSquareCoords = document.getElementById('chkSquareCoords');
    dom.settingsCourseName = document.getElementById('settingsCourseName');
    dom.settingsEssentialsCount = document.getElementById('settingsEssentialsCount');
    dom.settingsFullCount = document.getElementById('settingsFullCount');
    dom.chkSkipSharedStart = document.getElementById('chkSkipSharedStart');
    dom.chkConfetti = document.getElementById('chkConfetti');
    dom.btnShareLichess = document.getElementById('btnShareLichess');
    dom.btnSharePgn = document.getElementById('btnSharePgn');
    dom.btnShareFen = document.getElementById('btnShareFen');
    dom.settingsResetCourseName = document.getElementById('settingsResetCourseName');
    dom.btnResetCourseProgress = document.getElementById('btnResetCourseProgress');

    dom.confettiCanvas = document.getElementById('confettiCanvas');
    dom.toast = document.getElementById('toast');
  }

  var toastTimer = null;
  function showToast(msg) {
    if (!dom.toast) return;
    dom.toast.textContent = msg;
    dom.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      dom.toast.hidden = true;
    }, 2800);
  }

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatUnixDate(ts) {
    if (!ts) return '';
    var d = new Date(ts * 1000);
    var day = String(d.getDate()).padStart(2, '0');
    var mon = String(d.getMonth() + 1).padStart(2, '0');
    return day + '/' + mon + '/' + String(d.getFullYear()).slice(-2);
  }

  function isBotTurn() {
    if (state.review.active || state.course.active || state.puzzle.active || state.botSetup.open) return false;
    if (state.learn.active) return state.game.turn() !== state.learn.userSide;
    if (state.mode === 'bot-w' && state.game.turn() === 'b') return true;
    if (state.mode === 'bot-b' && state.game.turn() === 'w') return true;
    return false;
  }

  function canUserMoveColor(colorChar) {
    if (state.botSetup.open || state.matchHudOpen) return false;
    if (state.puzzle.active) {
      var pz = getActivePuzzle();
      if (!pz || state.puzzle.solved || state.puzzle.revealing || (state.puzzle.stepIdx % 2 !== 0)) return false;
      return colorChar === pz.side && colorChar === state.game.turn();
    }
    if (state.course.active) {
      var lesson = getActiveCourseLesson();
      if (!lesson || state.course.solved) return false;
      return colorChar === lesson.side && colorChar === state.game.turn();
    }
    if (global.ChessUtils.isGameOver(state.game)) return false;
    if (colorChar !== state.game.turn()) return false;
    if (isBotTurn()) return false;
    if (isOpeningLockedPathActive()) {
      var lockInfo = getActiveVariationStepAtFen(state.game.fen());
      var opLock = state.engine.getOpening(state.selectedOpeningId);
      if (lockInfo && lockInfo.step && opLock && lockInfo.step.color !== opLock.side) {
        return false; // Aguardando resposta automática teórica do adversário no modo Trancado
      }
    }
    return true;
  }

  function syncOverlayToBoard() {
    var innerBoard = dom.chessboard.querySelector('.board-b72b1');
    if (!innerBoard) return;
    if (dom.arrowOverlay) {
      dom.arrowOverlay.style.left = innerBoard.offsetLeft + 'px';
      dom.arrowOverlay.style.top = innerBoard.offsetTop + 'px';
      dom.arrowOverlay.style.width = innerBoard.offsetWidth + 'px';
      dom.arrowOverlay.style.height = innerBoard.offsetHeight + 'px';
    }
    if (dom.moveBadgeOverlay) {
      dom.moveBadgeOverlay.style.left = innerBoard.offsetLeft + 'px';
      dom.moveBadgeOverlay.style.top = innerBoard.offsetTop + 'px';
      dom.moveBadgeOverlay.style.width = innerBoard.offsetWidth + 'px';
      dom.moveBadgeOverlay.style.height = innerBoard.offsetHeight + 'px';
    }
  }

  function uiIcon(name, size, extraClass) {
    return global.UiIcons ? global.UiIcons.svg(name, size || 14, extraClass || '') : '';
  }

  // --- Ícone redondo de classificação em cima da peça movida ---
  var BADGE_STAR_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
  var BADGE_BOOK_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>';
  var BADGE_CHECK_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  var BADGE_CPU_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="5"/><line x1="15" y1="1" x2="15" y2="5"/><line x1="9" y1="19" x2="9" y2="23"/><line x1="15" y1="19" x2="15" y2="23"/><line x1="19" y1="9" x2="23" y2="9"/><line x1="19" y1="15" x2="23" y2="15"/><line x1="1" y1="9" x2="5" y2="9"/><line x1="1" y1="15" x2="5" y2="15"/></svg>';
  var BADGE_FORCED_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';

  var PIECE_BADGE_MAP = {
    brilliant:  { symbol: '!!',             cls: 'brilliant',  label: 'Brilhante !!' },
    great:      { symbol: '!',              cls: 'great',      label: 'Grande Jogada !' },
    computer:   { symbol: BADGE_CPU_SVG,    cls: 'computer',   label: 'Jogada de Bot (impossível p/ humano)', isHtml: true },
    forced:     { symbol: BADGE_FORCED_SVG, cls: 'forced',     label: 'Jogada Forçada (única saída)', isHtml: true },
    best:       { symbol: BADGE_STAR_SVG,   cls: 'best',       label: 'Melhor', isHtml: true },
    book:       { symbol: BADGE_BOOK_SVG,   cls: 'book',       label: 'Livro — Lance de abertura convencional', isHtml: true },
    good:       { symbol: BADGE_CHECK_SVG,  cls: 'good',       label: 'Ótima / Excelente', isHtml: true },
    acceptable: { symbol: '=',              cls: 'acceptable', label: 'Aceitável / Boa' },
    inaccuracy: { symbol: '?!',             cls: 'inaccuracy', label: 'Imprecisão' },
    mistake:    { symbol: '?',              cls: 'mistake',    label: 'Erro' },
    blunder:    { symbol: '??',             cls: 'blunder',    label: 'Erro Grave' },
    missed_mate:{ symbol: 'X',              cls: 'blunder',    label: 'Mate Perdido' }
  };

  function renderMoveBadgeOnBoard() {
    if (!dom.moveBadgeOverlay) return;
    var info = state.lastMoveBadge;
    if (!info || !info.square || !info.classification) {
      dom.moveBadgeOverlay.innerHTML = '';
      return;
    }
    var meta = PIECE_BADGE_MAP[info.classification] || PIECE_BADGE_MAP.good;
    var file = info.square.charCodeAt(0) - 97;
    var rank = parseInt(info.square.charAt(1), 10) - 1;
    if (file < 0 || file > 7 || rank < 0 || rank > 7) {
      dom.moveBadgeOverlay.innerHTML = '';
      return;
    }
    var col = state.orientation === 'white' ? file : (7 - file);
    var row = state.orientation === 'white' ? (7 - rank) : rank;
    var leftPct = ((col + 1) * 12.5).toFixed(3) + '%';
    var topPct = (row * 12.5).toFixed(3) + '%';

    dom.moveBadgeOverlay.innerHTML =
      '<div class="piece-move-badge piece-move-badge--' + meta.cls + '" ' +
        'style="left:' + leftPct + ';top:' + topPct + '" ' +
        'title="' + escapeHtml(meta.label) + '">' +
        (meta.isHtml ? meta.symbol : escapeHtml(meta.symbol)) +
      '</div>';
  }

  function setMoveBadgeOnBoard(square, classification) {
    state.lastMoveBadge = (square && classification)
      ? { square: square, classification: classification }
      : null;
    syncOverlayToBoard();
    renderMoveBadgeOnBoard();
  }

  function clearMoveBadgeOnBoard() {
    state.lastMoveBadge = null;
    if (dom.moveBadgeOverlay) dom.moveBadgeOverlay.innerHTML = '';
  }

  // --- Fotos dos Grandes Mestres e Figuras Históricas (Wikipedia/Chess.com em cache) & Retratos Locais ---
  var GM_PHOTOS_STORAGE_KEY = 'xadrez_gm_photos_v1';

  function getBotAvatarSrc(bot) {
    if (!bot) return '';
    return bot.avatarImg || bot.resolvedAvatarUrl || '';
  }

  function renderBotAvatarInnerHtml(bot) {
    var src = getBotAvatarSrc(bot);
    var badge = escapeHtml((bot && bot.badge) || 'IA');
    var alt = escapeHtml((bot && bot.name) || 'IA');
    if (src) {
      return (
        '<img class="bot-avatar__img" src="' + escapeHtml(src) + '" alt="' + alt + '" loading="lazy" referrerpolicy="no-referrer" ' +
          'onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'grid\';" />' +
        '<span class="bot-avatar__fallback" style="display:none">' + badge + '</span>'
      );
    }
    return '<span class="bot-avatar__fallback">' + badge + '</span>';
  }

  function renderBotAvatarHtml(bot, extraClass) {
    var cls = 'bot-avatar' + (extraClass ? ' ' + extraClass : '');
    var bg = escapeHtml((bot && bot.avatarBg) || '#4c86a8');
    return '<span class="' + cls + '" style="background:' + bg + '">' + renderBotAvatarInnerHtml(bot) + '</span>';
  }

  function applyBotAvatarToElement(el, bot) {
    if (!el || !bot) return;
    el.style.background = bot.avatarBg || '#4c86a8';
    el.innerHTML = renderBotAvatarInnerHtml(bot);
  }

  function hydrateBotPhotos() {
    var list = getAllBotProfiles();
    var cache = {};
    try {
      var raw = global.localStorage && global.localStorage.getItem(GM_PHOTOS_STORAGE_KEY);
      if (raw) cache = JSON.parse(raw) || {};
    } catch (e) { cache = {}; }

    function savePhotoCache() {
      try {
        if (global.localStorage) {
          global.localStorage.setItem(GM_PHOTOS_STORAGE_KEY, JSON.stringify(cache));
        }
      } catch (e) { /* ignore */ }
    }

    function refreshAllBotAvatarViews() {
      renderBotsPanel();
      updateBotMatchStatusBar();
      if (state.botSetup.open && dom.setupBotAvatar) {
        applyBotAvatarToElement(dom.setupBotAvatar, getSelectedBotProfile());
      }
      if (global.ProfileDashboard) {
        global.ProfileDashboard.render();
      }
    }

    var needsUiRefresh = false;
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.avatarImg) continue;
      if (cache[b.id]) {
        b.resolvedAvatarUrl = cache[b.id];
        needsUiRefresh = true;
      }
    }
    if (needsUiRefresh) refreshAllBotAvatarViews();

    if (typeof global.fetch !== 'function') return;

    list.forEach(function (bot) {
      if (bot.avatarImg || bot.resolvedAvatarUrl || (!bot.wikiSlug && !bot.chessComUser)) return;

      function trySources(urls, idx) {
        if (idx >= urls.length) return;
        var item = urls[idx];
        global.fetch(item.url)
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (data) {
            var photo = item.extract(data);
            if (photo) {
              bot.resolvedAvatarUrl = photo;
              cache[bot.id] = photo;
              savePhotoCache();
              refreshAllBotAvatarViews();
            } else {
              trySources(urls, idx + 1);
            }
          })
          .catch(function () {
            trySources(urls, idx + 1);
          });
      }

      var sources = [];
      if (bot.wikiSlug) {
        sources.push({
          url: 'https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(bot.wikiSlug),
          extract: function (d) { return d && d.thumbnail && d.thumbnail.source; }
        });
        sources.push({
          url: 'https://pt.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(bot.wikiSlug),
          extract: function (d) { return d && d.thumbnail && d.thumbnail.source; }
        });
      }
      if (bot.chessComUser) {
        sources.push({
          url: 'https://api.chess.com/pub/player/' + encodeURIComponent(bot.chessComUser),
          extract: function (d) { return d && d.avatar; }
        });
      }
      trySources(sources, 0);
    });
  }

  // --- Navegação Superior Principal (altera o layout inteiro para focar no modo clicado) ---
  function formatBotEloLabel(bot) {
    if (!bot) return '';
    return bot.eloDisplay ? String(bot.eloDisplay) : String(bot.elo);
  }

  function updateBotMatchStatusBar() {
    if (!dom.botMatchStatusName || !dom.botMatchStatusFeedback) return;
    var bot = getSelectedBotProfile();
    if (dom.botMatchStatusAvatar) {
      applyBotAvatarToElement(dom.botMatchStatusAvatar, bot);
    }
    var isVsBot = state.mode === 'bot-w' || state.mode === 'bot-b';
    var sideTag = isVsBot ? (state.mode === 'bot-b' ? ' • Você de Pretas' : ' • Você de Brancas') : '';
    var eloTxt = bot.eloDisplay && bot.eloDisplay !== String(bot.elo)
      ? bot.eloDisplay + ' • ' + bot.elo + ' Elo'
      : bot.elo + ' Elo';
    dom.botMatchStatusName.textContent =
      (isVsBot ? 'Você × ' : 'Adversário: ') + bot.name + ' (' + eloTxt + ')' + sideTag;

    var fbText = {
      arrows: 'Auxílio: Setas',
      badge: 'Auxílio: Classificação do lance',
      none: 'Auxílio: Nenhum'
    };
    dom.botMatchStatusFeedback.textContent = fbText[state.botFeedbackMode] || fbText.arrows;
  }

  function openProfileDashboard(subTab) {
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    state.review.historyDrawerOpen = false;
    if (dom.btnToggleReviewHistory) dom.btnToggleReviewHistory.hidden = true;
    if (dom.reviewDrawerBackdrop) dom.reviewDrawerBackdrop.hidden = true;
    document.body.classList.remove(
      'section-openings', 'section-course', 'section-bots', 'section-games', 'section-scan', 'section-chat',
      'course-view-hub', 'course-view-lessons', 'course-view-puzzles',
      'scan-view-setup', 'scan-view-board',
      'review-focus-mode', 'review-drawer-open'
    );
    document.body.classList.add('section-profile');
    if (dom.learningHubSection) dom.learningHubSection.hidden = true;
    if (dom.scanSetupSection) dom.scanSetupSection.hidden = true;
    if (dom.coachChatSection) dom.coachChatSection.hidden = true;
    if (dom.profileDashboardSection) dom.profileDashboardSection.hidden = false;

    var navBtns = [dom.tabBtnOpenings, dom.tabBtnCourse, dom.tabBtnBots, dom.tabBtnGames, dom.tabBtnScan, dom.tabBtnChat];
    for (var i = 0; i < navBtns.length; i++) {
      if (navBtns[i]) {
        navBtns[i].classList.remove('is-active');
        navBtns[i].setAttribute('aria-selected', 'false');
      }
    }

    if (global.ProfileDashboard) {
      global.ProfileDashboard.open(subTab);
    }
    closeMobileSheets();
    syncMobileChrome();
    if (typeof global.scrollTo === 'function') global.scrollTo(0, 0);
  }

  function closeProfileDashboard() {
    document.body.classList.remove('section-profile');
    if (dom.profileDashboardSection) dom.profileDashboardSection.hidden = true;
    setLeftTab(state.activeLeftTab || 'openings');
  }

  function isMobileViewport() {
    return (global.innerWidth || 1200) <= 900;
  }

  function scrollChildInsideContainer(container, child) {
    if (!container || !child) return;
    var cRect = container.getBoundingClientRect();
    var eRect = child.getBoundingClientRect();
    if (cRect.height <= 0 || eRect.height <= 0) return;
    if (eRect.top < cRect.top) {
      container.scrollTop -= (cRect.top - eRect.top) + 6;
    } else if (eRect.bottom > cRect.bottom) {
      container.scrollTop += (eRect.bottom - cRect.bottom) + 6;
    }
  }

  function syncMobileChrome() {
    var tabLabels = {
      openings: 'Aberturas',
      course: state.course && state.course.view === 'puzzles' ? 'Puzzles' : 'Lições',
      bots: 'IAs e Bots',
      games: 'Histórico',
      scan: 'Ler Print',
      chat: 'Chat'
    };
    var isProfileOpen = document.body.classList.contains('section-profile');
    var activeTab = state.activeLeftTab || 'openings';
    var pillLabel = isProfileOpen ? 'Perfil' : (tabLabels[activeTab] || 'Aberturas');
    if (!isProfileOpen && activeTab === 'openings' && state.selectedOpeningId && state.engine) {
      var curOp = state.engine.getOpening(state.selectedOpeningId);
      if (curOp) pillLabel = curOp.shortName;
    } else if (!isProfileOpen && activeTab === 'bots' && (state.mode === 'bot-w' || state.mode === 'bot-b')) {
      var curBot = getSelectedBotProfile();
      if (curBot) pillLabel = 'vs ' + curBot.shortName;
    }
    if (dom.mobileMenuPillText) dom.mobileMenuPillText.textContent = pillLabel;
    if (dom.mobileLeftSheetTitle) dom.mobileLeftSheetTitle.textContent = tabLabels[activeTab] || 'Menu';
    if (dom.mobileRightSheetTitle) {
      dom.mobileRightSheetTitle.textContent = state.review && state.review.active
        ? 'Revisão da Partida'
        : (state.course && state.course.active ? 'Teoria da Lição' : 'Análise e Lances');
    }
    if (dom.mobileBottomNav) {
      var bBtns = dom.mobileBottomNav.querySelectorAll('[data-mobile-tab]');
      for (var bi = 0; bi < bBtns.length; bi++) {
        var isAct = !isProfileOpen && bBtns[bi].getAttribute('data-mobile-tab') === activeTab;
        bBtns[bi].classList.toggle('is-active', isAct);
        bBtns[bi].setAttribute('aria-current', isAct ? 'page' : 'false');
      }
    }
  }

  function openMobileSheet(which) {
    if (!isMobileViewport()) return;
    if (which !== 'left' && which !== 'right') {
      closeMobileSheets();
      return;
    }
    state.mobileSheet = which;
    document.body.classList.toggle('mobile-sheet-left', which === 'left');
    document.body.classList.toggle('mobile-sheet-right', which === 'right');
    if (dom.mobileSheetBackdrop) dom.mobileSheetBackdrop.hidden = false;
    syncMobileChrome();
  }

  function closeMobileSheets() {
    var hadSheet = !!state.mobileSheet;
    state.mobileSheet = null;
    document.body.classList.remove('mobile-sheet-left', 'mobile-sheet-right');
    if (dom.mobileSheetBackdrop) dom.mobileSheetBackdrop.hidden = true;
    if (hadSheet && isMobileViewport()) {
      resizeBoardSoon();
    }
  }

  function syncMobileLiveBanner(opts) {
    if (!dom.mobileLiveBanner) return;
    opts = opts || {};
    var status = opts.status || 'neutral';
    dom.mobileLiveBanner.className = 'mobile-live-banner mobile-live-banner--' + status;
    if (dom.mobileLiveBadge) dom.mobileLiveBadge.textContent = opts.badge || 'Estudo';
    if (dom.mobileLiveTitle) dom.mobileLiveTitle.textContent = opts.title || '';
    if (dom.mobileLiveMsg) dom.mobileLiveMsg.textContent = opts.message || '';

    var showDev = !!(opts.showDeviationActions);
    if (dom.btnMobileLiveUndo) dom.btnMobileLiveUndo.hidden = !showDev;
    if (dom.btnMobileLiveCorrect) dom.btnMobileLiveCorrect.hidden = !showDev;
    if (dom.btnMobileAltReturn) {
      dom.btnMobileAltReturn.hidden = true;
    }

    if (typeof opts.bestPillText === 'string' && dom.mobileLiveBestPill) {
      dom.mobileLiveBestPill.textContent = opts.bestPillText;
      dom.mobileLiveBestPill.hidden = !opts.bestPillText;
    }
  }

  function updateMobileLiveBestPill(text) {
    if (!dom.mobileLiveBestPill) return;
    if (text) {
      dom.mobileLiveBestPill.textContent = text;
      dom.mobileLiveBestPill.hidden = false;
    } else {
      dom.mobileLiveBestPill.textContent = '';
      dom.mobileLiveBestPill.hidden = true;
    }
  }

  function setLeftTab(tabName, opts) {
    opts = opts || {};
    clearTimeout(state.openingLockedTimer);
    closeMatchHud();
    var allowed = ['openings', 'course', 'bots', 'games', 'scan', 'chat'];
    var nextTab = allowed.indexOf(tabName) !== -1 ? tabName : 'openings';
    var prevTab = state.activeLeftTab;
    state.activeLeftTab = nextTab;

    // Fecha Central do Perfil e Chat se estiverem abertos
    if (dom.profileDashboardSection) dom.profileDashboardSection.hidden = true;
    if (dom.coachChatSection && nextTab !== 'chat') dom.coachChatSection.hidden = true;

    // Sai limpo de submodos exclusivos ao trocar para outro foco superior
    if (prevTab === 'course' && nextTab !== 'course') {
      if (state.course.active) exitCourseLesson(false);
      if (state.puzzle.active) exitPuzzleMode(false);
    }
    if (prevTab === 'bots' && nextTab !== 'bots' && state.botSetup.open) {
      closeBotMatchSetup(false);
    }
    if (prevTab === 'scan' && nextTab !== 'scan') {
      setScanBrush('play');
    }
    if (nextTab !== 'games' && dom.reviewAccThermometer) {
      dom.reviewAccThermometer.hidden = true;
    }

    state.review.historyDrawerOpen = false;
    if (dom.btnToggleReviewHistory) dom.btnToggleReviewHistory.hidden = true;
    if (dom.reviewDrawerBackdrop) dom.reviewDrawerBackdrop.hidden = true;

    document.body.classList.remove(
      'section-openings', 'section-course', 'section-bots', 'section-games', 'section-scan', 'section-chat', 'section-profile',
      'course-view-hub', 'course-view-lessons', 'course-view-puzzles',
      'scan-view-setup', 'scan-view-board',
      'review-focus-mode', 'review-drawer-open'
    );
    document.body.classList.add('section-' + nextTab);

    var items = [
      { key: 'openings', btn: dom.tabBtnOpenings, panel: dom.tabPanelOpenings },
      { key: 'course', btn: dom.tabBtnCourse, panel: dom.tabPanelCourse },
      { key: 'bots', btn: dom.tabBtnBots, panel: dom.tabPanelBots },
      { key: 'games', btn: dom.tabBtnGames, panel: dom.tabPanelGames },
      { key: 'scan', btn: dom.tabBtnScan, panel: dom.tabPanelScan },
      { key: 'chat', btn: dom.tabBtnChat, panel: null }
    ];
    for (var i = 0; i < items.length; i++) {
      var active = items[i].key === nextTab;
      if (items[i].btn) {
        items[i].btn.classList.toggle('is-active', active);
        items[i].btn.setAttribute('aria-selected', String(active));
      }
      if (items[i].panel) {
        items[i].panel.hidden = !active;
      }
    }

    // Aba Chat: abre Consultor de Xadrez em tela dedicada
    if (nextTab === 'chat') {
      if (dom.learningHubSection) dom.learningHubSection.hidden = true;
      if (dom.scanSetupSection) dom.scanSetupSection.hidden = true;
      if (dom.coachChatSection) dom.coachChatSection.hidden = false;
      if (global.CoachChat) global.CoachChat.open();
      return;
    }

    // Ao clicar em "Aprendizado", exibe PRIMEIRO a tela de abas (Hub: Lições vs Puzzles) antes de abrir o tabuleiro!
    if (nextTab === 'course') {
      if (dom.scanSetupSection) dom.scanSetupSection.hidden = true;
      var desiredView = opts.courseView || 'hub';
      if (desiredView === 'lessons') {
        enterCourseLessonsView(opts.levelId, opts.lessonId);
      } else if (desiredView === 'puzzles') {
        enterCoursePuzzlesView(opts.puzzleId);
      } else {
        openLearningHub(opts.hubTab || state.course.hubTab || 'lessons');
      }
      return;
    }

    if (dom.learningHubSection) dom.learningHubSection.hidden = true;
    if (dom.courseWelcomePanel) dom.courseWelcomePanel.hidden = true;
    if (dom.courseLessonPanel) dom.courseLessonPanel.hidden = true;
    if (dom.puzzlePlayPanel) dom.puzzlePlayPanel.hidden = true;

    if (nextTab === 'scan') {
      setRightTab('analysis');
      if (dom.matchupQuickStrip) dom.matchupQuickStrip.hidden = true;
      var wantScanView = opts.scanView || (state.scan.boardRevealed ? 'board' : 'setup');
      setScanViewMode(wantScanView);
      if (wantScanView === 'setup') {
        return;
      }
      updateReviewAccuracyThermometer(null);
      resizeBoardSoon();
      return;
    }

    if (dom.scanSetupSection) dom.scanSetupSection.hidden = true;

    if (nextTab === 'openings') {
      if (state.activeRightTab === 'review') setRightTab('analysis');
    } else if (nextTab === 'bots') {
      setRightTab('analysis');
      updateBotMatchStatusBar();
      renderBotsPanel();
    } else if (nextTab === 'games') {
      setRightTab('review');
      if (state.review.active) {
        setReviewFocusMode(true);
        updateReviewAccuracyThermometer(state.review.report);
      }
    }

    updateReviewAccuracyThermometer(state.review.active ? state.review.report : null);
    syncMobileChrome();
    resizeBoardSoon();
  }

  // --- Treinadores por Elo & IAs de Campeões Mundiais ---
  function getAllBotProfiles() {
    return Array.isArray(global.BOT_PROFILES) ? global.BOT_PROFILES : [];
  }

  function getSelectedBotProfile() {
    var list = getAllBotProfiles();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === state.selectedBotId) return list[i];
    }
    return list[0] || { id: 'elo-1200', name: 'Treinador 1200', shortName: 'IA 1200', title: 'IA', elo: 1200, depth: 2, quiescence: true };
  }

  function populateBotQuickSelect() {
    if (!dom.botQuickSelect) return;
    var list = getAllBotProfiles();
    var eloOpts = [];
    var gmOpts = [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var opt = '<option value="' + b.id + '">' + escapeHtml(b.shortName + ' (' + formatBotEloLabel(b) + ')') + '</option>';
      if (b.category === 'gm') gmOpts.push(opt);
      else eloOpts.push(opt);
    }
    dom.botQuickSelect.innerHTML =
      '<optgroup label="Bots">' + eloOpts.join('') + '</optgroup>' +
      '<optgroup label="Campeões &amp; Lendas">' + gmOpts.join('') + '</optgroup>';
    dom.botQuickSelect.value = state.selectedBotId;
  }

  function renderBotsPanel() {
    if (!dom.botsList || !dom.selectedBotBanner) return;
    var activeBot = getSelectedBotProfile();

    // Faixa compacta de início rápido (sem duplicar o card inteiro do bot já exibido abaixo)
    dom.selectedBotBanner.innerHTML =
      '<div class="selected-bot-compact">' +
        '<div class="selected-bot-compact__meta">' +
          '<span class="selected-bot-compact__lbl">Adversário pronto</span>' +
          '<strong class="selected-bot-compact__name">' + escapeHtml(activeBot.name) + ' <span class="bot-elo-pill">' + escapeHtml(formatBotEloLabel(activeBot)) + '</span></strong>' +
        '</div>' +
        '<button type="button" id="btnPlaySelectedBot" class="btn btn--primary btn--sm">' +
          uiIcon('swords', 14) + ' Jogar agora' +
        '</button>' +
      '</div>';

    var playBtn = document.getElementById('btnPlaySelectedBot');
    if (playBtn) {
      playBtn.addEventListener('click', function () {
        openBotMatchSetup(activeBot.id);
      });
    }

    var filtered = getAllBotProfiles().filter(function (b) {
      if (state.botFilter === 'all') return true;
      return b.category === state.botFilter;
    });

    dom.botsList.innerHTML = filtered.map(function (b) {
      var isAct = b.id === state.selectedBotId;
      return (
        '<button type="button" class="bot-card' + (isAct ? ' is-active' : '') + '" data-bot-id="' + b.id + '">' +
          renderBotAvatarHtml(b, '') +
          '<div class="bot-card__info">' +
            '<div class="bot-card__head">' +
              '<span class="bot-title-pill' + (b.category === 'elo' ? ' bot-title-pill--elo' : '') + '">' + escapeHtml(b.title) + '</span>' +
              '<span class="bot-card__name">' + escapeHtml(b.name) + '</span>' +
              '<span class="bot-elo-pill" title="Força real: ' + b.elo + ' Elo">' + escapeHtml(formatBotEloLabel(b)) + '</span>' +
            '</div>' +
            (b.personality ? '<span class="bot-personality-tag">' + escapeHtml(b.personality) + '</span>' : '') +
            '<p class="bot-card__tagline">' + escapeHtml(b.tagline) + '</p>' +
          '</div>' +
        '</button>'
      );
    }).join('');
  }

  function selectBotProfile(botId, openSetupFlow) {
    state.selectedBotId = botId;
    if (dom.botQuickSelect) dom.botQuickSelect.value = botId;
    renderBotsPanel();
    renderActiveOpeningBox();
    updatePlayerStrips();
    updateBotMatchStatusBar();
    var bot = getSelectedBotProfile();
    if (openSetupFlow) {
      openBotMatchSetup(botId);
    } else {
      showToast('IA selecionada: ' + bot.title + ' ' + bot.name + ' (' + formatBotEloLabel(bot) + ' Elo).');
    }
  }

  // --- Fluxo dedicado: Tela de partida "Você × <IA>" com escolha de cor + modo de auxílio ---
  function openBotMatchSetup(botId) {
    closeMatchHud();
    closeMobileSheets();
    var bot = null;
    var list = getAllBotProfiles();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === botId) { bot = list[i]; break; }
    }
    bot = bot || getSelectedBotProfile();
    state.selectedBotId = bot.id;
    if (dom.botQuickSelect) dom.botQuickSelect.value = bot.id;

    if (state.activeLeftTab !== 'bots') setLeftTab('bots');
    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.botTimer);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;
    clearMoveBadgeOnBoard();

    // Migra a tela central imediatamente para a partida "Você × <Bot>" pronta para começar
    state.customStartFen = null;
    state.game = new global.Chess();
    state.history = [];
    state.viewPly = 0;
    state.redoStack = [];
    state.lastDeviation = null;
    state.mode = 'bot-w';
    state.userSide = 'w';
    state.board.position('start', false);
    state.arrows.setSuggestions([]);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
    syncModeButtonsUI();

    state.botSetup.open = true;
    state.botSetup.botId = bot.id;
    state.botSetup.chosenColor = null;
    state.botSetup.wasRandom = false;

    if (dom.setupBotAvatar) {
      applyBotAvatarToElement(dom.setupBotAvatar, bot);
    }
    updateBotMatchStatusBar();
    if (dom.setupMatchupTitle) {
      dom.setupMatchupTitle.textContent = 'Você × ' + bot.name;
    }
    if (dom.setupMatchupSub) {
      var setupEloText = bot.eloDisplay && bot.eloDisplay !== String(bot.elo)
        ? bot.eloDisplay + ' (força real ' + bot.elo + ' Elo)'
        : bot.elo + ' Elo';
      dom.setupMatchupSub.textContent = bot.title + ' • ' + setupEloText + ' — ' + bot.tagline;
    }
    if (dom.setupStepColor) dom.setupStepColor.hidden = false;
    if (dom.setupStepFeedback) dom.setupStepFeedback.hidden = true;
    if (dom.botMatchSetupOverlay) dom.botMatchSetupOverlay.hidden = false;

    setCoachCard({
      status: 'neutral',
      badge: 'Partida × ' + bot.shortName,
      title: 'Você (' + getActiveUsername() + ') × ' + bot.name,
      message: 'Escolha sua cor (Brancas, Pretas ou Aleatório) e o modo de auxílio no centro do tabuleiro para começar.'
    });
  }

  function closeBotMatchSetup(restoreStudyIfNotStarted) {
    state.botSetup.open = false;
    if (dom.botMatchSetupOverlay) dom.botMatchSetupOverlay.hidden = true;
    if (restoreStudyIfNotStarted) {
      setGameMode('study');
    }
  }

  function handleBotSetupColorChoice(choice) {
    var wasRandom = choice === 'random';
    var resolved = wasRandom ? (Math.random() < 0.5 ? 'w' : 'b') : (choice === 'b' ? 'b' : 'w');
    state.botSetup.chosenColor = resolved;
    state.botSetup.wasRandom = wasRandom;

    var colorPt = resolved === 'b' ? 'Pretas' : 'Brancas';
    if (dom.setupChosenColorPill) {
      dom.setupChosenColorPill.textContent = wasRandom
        ? 'Sorteado: você jogará de ' + colorPt
        : 'Cor escolhida: você jogará de ' + colorPt;
    }
    if (dom.setupStepColor) dom.setupStepColor.hidden = true;
    if (dom.setupStepFeedback) dom.setupStepFeedback.hidden = false;
  }

  function startConfiguredBotMatch(feedbackMode) {
    var allowed = ['arrows', 'badge', 'none'];
    var modeChoice = allowed.indexOf(feedbackMode) !== -1 ? feedbackMode : 'arrows';
    var targetColor = state.botSetup.chosenColor === 'b' ? 'b' : 'w';
    var wasRandom = !!state.botSetup.wasRandom;
    var bot = getSelectedBotProfile();

    state.botFeedbackMode = modeChoice;
    state.botSetup.open = false;
    if (dom.botMatchSetupOverlay) dom.botMatchSetupOverlay.hidden = true;
    closeMobileSheets();
    syncMobileChrome();

    clearMoveBadgeOnBoard();
    state.customStartFen = null;
    state.game = new global.Chess();
    state.history = [];
    state.viewPly = 0;
    state.redoStack = [];
    state.lastDeviation = null;
    state.board.position('start', false);
    state.userSide = targetColor;

    setGameMode(targetColor === 'b' ? 'bot-b' : 'bot-w', { silentCoach: true });
    initMatchClock(state.clock.preset);
    updateBotMatchStatusBar();
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }

    var userSidePt = targetColor === 'b' ? 'Pretas' : 'Brancas';
    var botSidePt = targetColor === 'b' ? 'Brancas' : 'Pretas';
    var feedbackDesc = {
      arrows: 'Setas ativas sobre o tabuleiro durante toda a partida.',
      badge: 'Classificação do lance ativa: após cada lance seu, um ícone redondo aparecerá sobre a peça movida.',
      none: 'Modo Nenhum ativo: sem setas e sem classificação durante a partida.'
    };

    setCoachCard({
      status: 'good',
      badge: 'Você × ' + bot.shortName + ' (' + bot.elo + ')',
      title: 'Você de ' + userSidePt + (wasRandom ? ' (aleatório)' : '') + ' • ' + bot.shortName + ' de ' + botSidePt,
      message: feedbackDesc[modeChoice] + (isBotTurn() ? ' ' + bot.shortName + ' está fazendo o primeiro lance...' : ' Sua vez de jogar.')
    });
  }

  function startMatchVsBot(userSideColor, resetFromStart) {
    var bot = getSelectedBotProfile();
    var targetColor = userSideColor === 'b' ? 'b' : 'w';
    state.userSide = targetColor;
    clearTimeout(state.openingLockedTimer);
    if (state.openingPracticeMode === 'locked') {
      state.openingPracticeMode = 'open';
    }

    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    stopPlayback(false);
    clearMoveBadgeOnBoard();

    if (resetFromStart) {
      state.game = new global.Chess();
      state.history = [];
      state.viewPly = 0;
      state.redoStack = [];
      state.lastDeviation = null;
      state.board.position('start', true);
    }

    setGameMode(targetColor === 'b' ? 'bot-b' : 'bot-w', { silentCoach: true });
    initMatchClock(state.clock.preset);
    updateBotMatchStatusBar();
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }

    var op = state.selectedOpeningId ? state.engine.getOpening(state.selectedOpeningId) : null;
    var botSideText = targetColor === 'b' ? 'Brancas' : 'Pretas';
    setCoachCard({
      status: 'good',
      badge: 'Partida vs ' + bot.shortName + ' (' + formatBotEloLabel(bot) + ')',
      title: 'Você joga de ' + (targetColor === 'b' ? 'Pretas' : 'Brancas') + ' • IA de ' + botSideText + (op ? ' (' + op.shortName + ')' : ''),
      message: bot.tagline
    });
  }

  function setRightTab(tabName) {
    var allowed = ['analysis', 'matchups', 'review', 'basis'];
    state.activeRightTab = allowed.indexOf(tabName) !== -1 ? tabName : 'analysis';
    var tabs = [
      { key: 'analysis', btn: dom.rtabBtnAnalysis, panel: dom.rtabPanelAnalysis },
      { key: 'matchups', btn: dom.rtabBtnMatchups, panel: dom.rtabPanelMatchups },
      { key: 'review', btn: dom.rtabBtnReview, panel: dom.rtabPanelReview },
      { key: 'basis', btn: dom.rtabBtnBasis, panel: dom.rtabPanelBasis }
    ];
    for (var i = 0; i < tabs.length; i++) {
      var active = tabs[i].key === state.activeRightTab;
      if (tabs[i].btn) {
        tabs[i].btn.classList.toggle('is-active', active);
        tabs[i].btn.setAttribute('aria-selected', String(active));
      }
      if (tabs[i].panel) {
        tabs[i].panel.hidden = !active;
      }
    }
  }

  // ==========================================================================
  // CONFIGURAÇÕES PERSISTENTES (ESTILO CHESSREPS) + CONFETE + BARRA DE AVALIAÇÃO
  // ==========================================================================

  var PREFS_STORAGE_KEY = 'xadrez_estudo_prefs_v1';

  function loadPrefs() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.assign(state.prefs, parsed);
          if (!state.prefs.completedLines || typeof state.prefs.completedLines !== 'object') {
            state.prefs.completedLines = {};
          }
          if (!state.prefs.completedCourseLessons || typeof state.prefs.completedCourseLessons !== 'object') {
            state.prefs.completedCourseLessons = {};
          }
          if (!state.prefs.seenCourseLessons || typeof state.prefs.seenCourseLessons !== 'object') {
            state.prefs.seenCourseLessons = {};
          }
          if (!state.prefs.activeCourseDeck || typeof state.prefs.activeCourseDeck !== 'object') {
            state.prefs.activeCourseDeck = {};
          }
          if (typeof state.prefs.unlockedCourseLevel !== 'number' || state.prefs.unlockedCourseLevel < 1) {
            state.prefs.unlockedCourseLevel = 1;
          }
          if (typeof state.prefs.courseRefreshCount !== 'number' || state.prefs.courseRefreshCount < 0) {
            state.prefs.courseRefreshCount = 0;
          }
          if (typeof state.prefs.puzzleRating !== 'number' || state.prefs.puzzleRating < 400) {
            state.prefs.puzzleRating = 900;
          }
          if (!state.prefs.solvedPuzzles || typeof state.prefs.solvedPuzzles !== 'object') {
            state.prefs.solvedPuzzles = {};
          }
          if (typeof state.prefs.puzzleStreak !== 'number' || state.prefs.puzzleStreak < 0) {
            state.prefs.puzzleStreak = 0;
          }
          if (typeof state.prefs.puzzleBestStreak !== 'number' || state.prefs.puzzleBestStreak < 0) {
            state.prefs.puzzleBestStreak = 0;
          }
        }
      }
    } catch (e) { /* file:// storage fallback */ }
  }

  function savePrefs() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(state.prefs));
      }
    } catch (e) { /* ignore quota/private mode */ }
  }

  function resizeBoardSoon() {
    setTimeout(function () {
      if (state.board) {
        state.board.resize();
        refreshBoardSquareStates();
        if (state.selectedSquare) selectSquare(state.selectedSquare);
        syncOverlayToBoard();
        renderMoveBadgeOnBoard();
      }
    }, 45);
  }

  function applyAllPrefs(skipResize) {
    var p = state.prefs;

    // 1. Tema do tabuleiro (8 temas — inclui Escaque, Nogueira e Esmeralda exclusivos)
    document.body.classList.remove('theme-escaque', 'theme-walnut', 'theme-emerald', 'theme-default', 'theme-lichess', 'theme-green', 'theme-blue', 'theme-darkblue', 'theme-wood');
    document.body.classList.add(p.boardTheme || 'theme-escaque');

    // 2. Estilo das peças (3 estilos)
    document.body.classList.remove('pieces-lichess', 'pieces-staunty', 'pieces-ivory');
    document.body.classList.add(p.pieceStyle || 'pieces-staunty');

    // 3. Tamanho do tabuleiro (4 tamanhos)
    document.body.classList.remove('board-size-sm', 'board-size-md', 'board-size-lg', 'board-size-full');
    document.body.classList.add('board-size-' + (p.boardSize || 'full'));

    // 4. Tamanho da fonte do Coach (3 tamanhos)
    document.body.classList.remove('coach-font-default', 'coach-font-large', 'coach-font-xlarge');
    document.body.classList.add('coach-font-' + (p.coachFont || 'default'));

    // 5. Som
    state.soundEnabled = p.soundEnabled !== false;
    SoundFX.setEnabled(state.soundEnabled);
    if (dom.btnToggleSound) {
      dom.btnToggleSound.classList.toggle('is-active', state.soundEnabled);
      if (dom.topSoundIcon) dom.topSoundIcon.innerHTML = uiIcon(state.soundEnabled ? 'volume' : 'volumeOff', 15);
    }
    if (dom.btnModalSound) {
      dom.btnModalSound.classList.toggle('is-on', state.soundEnabled);
      if (dom.modalSoundIcon) dom.modalSoundIcon.innerHTML = uiIcon(state.soundEnabled ? 'volume' : 'volumeOff', 14);
      if (dom.modalSoundLabel) dom.modalSoundLabel.textContent = state.soundEnabled ? 'Som ligado' : 'Som mudo';
    }

    // 6. Setas (Desligadas | Com notas | Sempre)
    state.arrowsEnabled = p.arrowsMode !== 'off';
    if (state.arrows) {
      state.arrows.setEnabled(state.arrowsEnabled);
    }

    // 7. Toggles no modal, engine ativa e coordenadas em cada casa (a1-h8)
    var activeEngProf = state.engine && typeof state.engine.setAnalysisEngine === 'function'
      ? state.engine.setAnalysisEngine(p.analysisEngine || 'stockfish-19-lite')
      : { id: p.analysisEngine || 'stockfish-19-lite', name: 'Stockfish 19 Lite', shortName: 'SF 19 Lite' };
    p.analysisEngine = activeEngProf.id;
    state.review.engineId = activeEngProf.id;
    syncAnalysisEngineSelects(activeEngProf.id);

    var showAllCoords = p.squareCoords !== false;
    document.body.classList.toggle('coords-all', showAllCoords);
    if (dom.chkSquareCoords) dom.chkSquareCoords.checked = showAllCoords;
    ensureSquareCoordLabels();
    if (dom.chkEvalBar) dom.chkEvalBar.checked = p.evalBar !== false;
    if (dom.chkAutoFlip) dom.chkAutoFlip.checked = p.autoFlip !== false;
    if (dom.chkSmartSwitch) dom.chkSmartSwitch.checked = p.smartSwitch !== false;
    if (dom.chkSkipSharedStart) dom.chkSkipSharedStart.checked = !!p.skipSharedStart;
    if (dom.chkConfetti) dom.chkConfetti.checked = p.confetti !== false;

    // 8. Seleções visuais nos cards do modal
    var coachHints = {
      auto: 'Explica o lance na primeira vez e após erros; lances que você já domina ficam mais diretos.',
      every: 'Sempre mostra a explicação completa em todos os lances.',
      tap: 'Mantém a tela super limpa e revela a explicação completa apenas quando você clicar em "Ver explicação".'
    };
    if (dom.coachNotesHint) dom.coachNotesHint.textContent = coachHints[p.coachNotes] || coachHints.auto;

    var arrowsHints = {
      off: 'Sem setas automáticas. Você encontra a melhor jogada por conta própria.',
      notes: 'Exibe setas apenas em dicas, correções de erros, revisões e jogadas brilhantes.',
      always: 'Sempre exibe setas Dourado (Melhor), Azul (Ótima), Verde (Aceitável) e Brilhante.'
    };
    if (dom.arrowsModeHint) dom.arrowsModeHint.textContent = arrowsHints[p.arrowsMode] || arrowsHints.always;

    function markActive(selector, attr, val) {
      var els = document.querySelectorAll(selector);
      for (var i = 0; i < els.length; i++) {
        els[i].classList.toggle('is-selected', els[i].getAttribute(attr) === val);
      }
    }
    markActive('[data-coach-notes]', 'data-coach-notes', p.coachNotes);
    markActive('[data-arrows-mode]', 'data-arrows-mode', p.arrowsMode);
    markActive('[data-board-theme]', 'data-board-theme', p.boardTheme);
    markActive('[data-piece-style]', 'data-piece-style', p.pieceStyle);
    markActive('[data-board-size]', 'data-board-size', p.boardSize);
    markActive('[data-coach-font]', 'data-coach-font', p.coachFont);
    markActive('[data-train-depth]', 'data-train-depth', p.trainingDepth);

    updateSettingsCourseMeta();

    // 9. Barra de avaliação global
    if (state.game && state.engine) {
      if (state.review.active && state.review.report) {
        updateEvalBar(state.review.report.evalSeries[state.viewPly] || 0);
      } else {
        updateEvalBar(state.engine.evaluateStatic(state.game.fen()));
      }
    }

    if (!skipResize) {
      resizeBoardSoon();
    }
    syncMatchHudUI();
  }

  function updateSettingsCourseMeta() {
    var op = state.selectedOpeningId ? state.engine.getOpening(state.selectedOpeningId) : null;
    if (dom.settingsCourseName) {
      dom.settingsCourseName.textContent = op ? op.name : 'Nenhuma abertura ativa';
    }
    if (dom.settingsResetCourseName) {
      dom.settingsResetCourseName.textContent = op ? op.shortName : 'Todos os cursos';
    }
    if (op && state.engine) {
      var allFull = getFilteredLearnLines(op.id, 'full');
      var ess = getFilteredLearnLines(op.id, 'essentials');
      if (dom.settingsEssentialsCount) dom.settingsEssentialsCount.textContent = ess.length + ' linhas';
      if (dom.settingsFullCount) dom.settingsFullCount.textContent = allFull.length + ' linhas';
    } else {
      if (dom.settingsEssentialsCount) dom.settingsEssentialsCount.textContent = '3 linhas/abertura';
      if (dom.settingsFullCount) dom.settingsFullCount.textContent = 'Todas as linhas';
    }
  }

  function openSettingsModal() {
    if (!dom.settingsModal) return;
    closeMatchHud();
    updateSettingsCourseMeta();
    dom.settingsModal.hidden = false;
  }

  function closeSettingsModal() {
    if (!dom.settingsModal) return;
    dom.settingsModal.hidden = true;
  }

  function syncAnalysisEngineSelects(engineId) {
    var val = engineId || (state.engine && typeof state.engine.getAnalysisEngine === 'function'
      ? state.engine.getAnalysisEngine().id
      : (state.prefs.analysisEngine || 'stockfish-19-lite'));
    if (dom.reviewEngineSelect && dom.reviewEngineSelect.value !== val) {
      dom.reviewEngineSelect.value = val;
    }
    if (dom.reviewPreEngineSelect && dom.reviewPreEngineSelect.value !== val) {
      dom.reviewPreEngineSelect.value = val;
    }
    if (dom.hudAnalysisEngineSelect && dom.hudAnalysisEngineSelect.value !== val) {
      dom.hudAnalysisEngineSelect.value = val;
    }
  }

  function handleAnalysisEngineChange(engineId, opts) {
    opts = opts || {};
    var prof = state.engine && typeof state.engine.setAnalysisEngine === 'function'
      ? state.engine.setAnalysisEngine(engineId)
      : { id: engineId || 'stockfish-19-lite', name: 'Stockfish 19 Lite', shortName: 'SF 19 Lite' };

    state.prefs.analysisEngine = prof.id;
    state.review.engineId = prof.id;
    savePrefs();
    syncAnalysisEngineSelects(prof.id);
    syncMatchHudUI();

    if (state.review.active && state.review.sourceInput) {
      var savedPly = state.review.report ? state.viewPly : (state.review.pendingRestorePly || 0);
      showToast('Engine alterada para ' + prof.name + ' — reanalisando partida...');
      startGameReview(state.review.sourceInput, {
        sourceId: state.review.sourceId,
        perspective: state.review.perspective,
        compareOpeningId: state.review.compareOpeningId,
        engineId: prof.id,
        restorePly: savedPly
      });
      return;
    }

    if (!opts.silent) {
      showToast('Engine de análise alterada para ' + prof.name + '.');
    }
    if (!state.review.active && !state.course.active && !state.puzzle.active && !state.learn.active) {
      updateAnalysisAndArrows();
    }
  }

  // --- Painel de Configurações da Partida (na mesma área do tabuleiro, borrando o fundo) ---
  function syncMatchHudUI() {
    var isBotMode = state.mode === 'bot-w' || state.mode === 'bot-b';
    var uColor = getActiveUserSideColor();
    var bot = getSelectedBotProfile();
    var isPartial = state.prefs.arrowBias === 'partial';
    var arrowsOn = state.prefs.arrowsMode !== 'off';
    var evalOn = state.prefs.evalBar !== false;
    var soundOn = state.prefs.soundEnabled !== false;

    if (dom.matchHudOverlay) {
      var colorBtns = dom.matchHudOverlay.querySelectorAll('[data-hud-color]');
      for (var c = 0; c < colorBtns.length; c++) {
        var cv = colorBtns[c].getAttribute('data-hud-color');
        colorBtns[c].classList.toggle('is-active', cv === uColor);
      }
      var fbBtns = dom.matchHudOverlay.querySelectorAll('[data-hud-bot-fb]');
      for (var f = 0; f < fbBtns.length; f++) {
        var fv = fbBtns[f].getAttribute('data-hud-bot-fb');
        fbBtns[f].classList.toggle('is-active', fv === (state.botFeedbackMode || 'arrows'));
      }
    }

    if (dom.btnHudToggleArrows) {
      dom.btnHudToggleArrows.classList.toggle('is-on', arrowsOn);
      dom.btnHudToggleArrows.setAttribute('aria-pressed', String(arrowsOn));
    }
    if (dom.btnHudToggleEvalBar) {
      dom.btnHudToggleEvalBar.classList.toggle('is-on', evalOn);
      dom.btnHudToggleEvalBar.setAttribute('aria-pressed', String(evalOn));
    }
    if (dom.btnHudToggleSound) {
      dom.btnHudToggleSound.classList.toggle('is-on', soundOn);
      dom.btnHudToggleSound.setAttribute('aria-pressed', String(soundOn));
    }
    if (dom.btnHudToggleCoords) {
      var coordsOn = state.prefs.squareCoords !== false;
      dom.btnHudToggleCoords.classList.toggle('is-on', coordsOn);
      dom.btnHudToggleCoords.setAttribute('aria-pressed', String(coordsOn));
    }
    if (dom.btnHudToggleXray) {
      dom.btnHudToggleXray.classList.toggle('is-on', !!state.xrayEnabled);
      dom.btnHudToggleXray.setAttribute('aria-pressed', String(!!state.xrayEnabled));
    }
    if (dom.btnHudToggleControl) {
      dom.btnHudToggleControl.classList.toggle('is-on', !!state.controlMapEnabled);
      dom.btnHudToggleControl.setAttribute('aria-pressed', String(!!state.controlMapEnabled));
    }
    if (dom.btnToggleXray) {
      dom.btnToggleXray.classList.toggle('is-active', !!state.xrayEnabled);
      dom.btnToggleXray.setAttribute('aria-pressed', String(!!state.xrayEnabled));
    }
    syncAnalysisEngineSelects(state.prefs.analysisEngine);

    if (dom.btnSuggestionsBiasBadge) {
      dom.btnSuggestionsBiasBadge.hidden = !isPartial;
    }

    if (dom.matchHudSummaryText) {
      var fbShortMap = { arrows: 'Setas', badge: 'Classificação', none: 'Sem auxílio' };
      var fbShort = fbShortMap[state.botFeedbackMode] || 'Setas';
      var sideShort = uColor === 'b' ? 'Pretas' : 'Brancas';
      var engShort = state.engine && typeof state.engine.getAnalysisEngine === 'function'
        ? state.engine.getAnalysisEngine().shortName
        : 'SF 19 Lite';
      var summary;
      if (state.review.active) {
        var spdLbl = state.playback.speedMs >= 1000 ? '0.5x' : (state.playback.speedMs <= 400 ? '2x' : '1x');
        summary = 'Revisão • ' + engShort + ' • ' + spdLbl;
      } else if (isBotMode && bot) {
        summary = 'vs ' + bot.shortName + ' • ' + sideShort + ' • ' + fbShort + (isPartial ? ' • Parcial' : '');
      } else {
        summary = 'Estudo • ' + sideShort + ' • ' + engShort + (isPartial ? ' • Parcial' : '');
      }
      dom.matchHudSummaryText.textContent = summary;
    }

    if (dom.btnMatchHudSummary) {
      dom.btnMatchHudSummary.classList.toggle('is-bot', isBotMode);
      dom.btnMatchHudSummary.classList.toggle('is-partial', isPartial && !state.review.active);
    }

    if (dom.btnOpenMatchHud) {
      dom.btnOpenMatchHud.classList.toggle('is-active', !!state.matchHudOpen);
      dom.btnOpenMatchHud.setAttribute('aria-expanded', String(!!state.matchHudOpen));
    }

    if (dom.boardFrame) {
      dom.boardFrame.classList.toggle('is-match-hud-open', !!state.matchHudOpen);
    }
  }

  function openMatchHud() {
    if (!dom.matchHudOverlay) return;
    if (state.botSetup.open) closeBotMatchSetup(false);
    state.matchHudOpen = true;
    dom.matchHudOverlay.hidden = false;
    syncMatchHudUI();
  }

  function closeMatchHud() {
    state.matchHudOpen = false;
    if (dom.matchHudOverlay) dom.matchHudOverlay.hidden = true;
    syncMatchHudUI();
  }

  function toggleMatchHud() {
    if (state.matchHudOpen) closeMatchHud();
    else openMatchHud();
  }

  function applyHudUserColor(choice) {
    var resolved = choice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (choice === 'b' ? 'b' : 'w');
    var isBotMode = state.mode === 'bot-w' || state.mode === 'bot-b';
    if (isBotMode) {
      setGameMode(resolved === 'b' ? 'bot-b' : 'bot-w');
    } else {
      state.userSide = resolved;
      setOrientation(resolved === 'b' ? 'black' : 'white');
      updateAnalysisAndArrows();
    }
    syncMatchHudUI();
    var sideLabel = resolved === 'b' ? 'Pretas' : 'Brancas';
    showToast(choice === 'random' ? ('Cor sorteada: ' + sideLabel + '.') : ('Você está jogando de ' + sideLabel + '.'));
  }

  function applyHudBotFeedback(fbMode) {
    var valid = (fbMode === 'badge' || fbMode === 'none') ? fbMode : 'arrows';
    state.botFeedbackMode = valid;
    if (valid !== 'badge') {
      clearMoveBadgeOnBoard();
    }
    if (state.mode === 'bot-w' || state.mode === 'bot-b') {
      if (state.arrows) {
        state.arrows.setEnabled(valid === 'arrows' && state.prefs.arrowsMode !== 'off');
      }
      if (valid !== 'arrows' && state.arrows) {
        state.arrows.setSuggestions([]);
      }
      updateAnalysisAndArrows();
    }
    updateBotMatchStatusBar();
    syncMatchHudUI();
    var labels = { arrows: 'Setas', badge: 'Classificação do lance', none: 'Nenhum' };
    showToast('Auxílio contra a IA: ' + labels[valid] + '.');
  }

  function copyTextToClipboard(text, okMsg) {
    if (!text) {
      showToast('Nada disponível para copiar.');
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(okMsg || 'Copiado!');
      }).catch(function () {
        showToast(text);
      });
    } else {
      showToast(text);
    }
  }

  function launchConfetti() {
    if (!state.prefs.confetti || !dom.confettiCanvas) return;
    var canvas = dom.confettiCanvas;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = global.innerWidth;
    canvas.height = global.innerHeight;
    var colors = ['#f5c542', '#81b64c', '#38a1f3', '#20c9bd', '#a78bfa', '#f472b6'];
    var parts = [];
    for (var i = 0; i < 68; i++) {
      parts.push({
        x: canvas.width * (0.25 + Math.random() * 0.5),
        y: canvas.height * 0.35,
        vx: (Math.random() - 0.5) * 11,
        vy: -5 - Math.random() * 8,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 5,
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 14,
        color: colors[i % colors.length],
        alpha: 1
      });
    }
    var frames = 0;
    function step() {
      frames++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var alive = false;
      for (var j = 0; j < parts.length; j++) {
        var pt = parts[j];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.28;
        pt.rot += pt.vrot;
        if (frames > 75) pt.alpha -= 0.025;
        if (pt.alpha > 0 && pt.y < canvas.height + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.alpha);
          ctx.translate(pt.x, pt.y);
          ctx.rotate((pt.rot * Math.PI) / 180);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-pt.w / 2, -pt.h / 2, pt.w, pt.h);
          ctx.restore();
        }
      }
      if (alive && frames < 130) {
        global.requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    global.requestAnimationFrame(step);
  }

  function isLineCompleted(openingId, lineId) {
    return !!(state.prefs.completedLines && state.prefs.completedLines[openingId] && state.prefs.completedLines[openingId][lineId]);
  }

  function markLineCompleted(openingId, lineId) {
    if (!openingId || !lineId) return;
    if (!state.prefs.completedLines) state.prefs.completedLines = {};
    if (!state.prefs.completedLines[openingId]) state.prefs.completedLines[openingId] = {};
    state.prefs.completedLines[openingId][lineId] = true;
    savePrefs();
  }

  function hasAnyCompletedLine(openingId) {
    var map = state.prefs.completedLines && state.prefs.completedLines[openingId];
    return !!(map && Object.keys(map).length > 0);
  }

  function getFilteredLearnLines(openingId, forceDepth) {
    var baseLines = state.engine.getTrainableLines(openingId) || [];
    var depth = forceDepth || state.prefs.trainingDepth || 'full';

    // Em "Domínio Total", adiciona também linhas extras de Contra-Aberturas (matchups) que ainda não estejam nas variações
    var allLines = baseLines.slice();
    var seenKeys = {};
    for (var i = 0; i < allLines.length; i++) {
      var sig = allLines[i].steps.map(function (s) { return s.uci; }).slice(0, 8).join(' ');
      seenKeys[sig] = true;
    }

    var matchup = global.OPENING_MATCHUPS && global.OPENING_MATCHUPS[openingId];
    if (matchup && Array.isArray(matchup.weapons)) {
      for (var w = 0; w < matchup.weapons.length; w++) {
        var wp = matchup.weapons[w];
        var wSig = wp.uci.slice(0, 8).join(' ');
        if (seenKeys[wSig]) continue;
        seenKeys[wSig] = true;

        var sim = new global.Chess();
        var steps = [];
        for (var k = 0; k < wp.uci.length; k++) {
          var fBefore = sim.fen();
          var parts = global.ChessUtils.uciToParts(wp.uci[k]);
          var mv = parts ? sim.move(parts) : null;
          if (!mv) break;
          var pieceNames = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
          var act = mv.san === 'O-O' ? 'Faça o roque curto (O-O).' :
            (mv.san === 'O-O-O' ? 'Faça o roque grande (O-O-O).' :
            ((mv.captured ? 'Capture em ' + mv.to + ' com ' : 'Jogue ' + (pieceNames[mv.piece] || 'peça') + ' para ' + mv.to + ' (') +
              (mv.captured ? (pieceNames[mv.piece] || 'peça') + ' (' : '') + global.ChessUtils.formatSanPT(mv.san) + ').'));
          steps.push({
            ply: k,
            moveNumber: Math.floor(k / 2) + 1,
            color: mv.color,
            from: mv.from,
            to: mv.to,
            promotion: mv.promotion || undefined,
            uci: global.ChessUtils.moveToUci(mv),
            san: mv.san,
            sanPT: global.ChessUtils.formatSanPT(mv.san),
            actionText: act,
            comment: (k < 4 ? wp.opponentIdea : wp.yourCounter),
            fenBefore: fBefore,
            fenAfter: sim.fen()
          });
        }
        if (steps.length >= 4) {
          allLines.push({
            id: openingId + '__wp_' + wp.id,
            index: allLines.length + 1,
            name: '#' + (allLines.length + 1) + ' vs ' + wp.name + ' (' + wp.freqPct + '%)',
            championRef: 'Winrate Masters: Brancas ' + wp.wdl.w + '% • Empate ' + wp.wdl.d + '% • Pretas ' + wp.wdl.b + '%',
            steps: steps
          });
        }
      }
    }

    if (depth === 'essentials') {
      return allLines.slice(0, Math.min(3, allLines.length));
    }
    return allLines;
  }

  // --- Destaques visuais nas casas ---
  function clearLegalHighlights() {
    var els = dom.chessboard.querySelectorAll('.sq-selected, .sq-legal-dot, .sq-legal-capture');
    for (var i = 0; i < els.length; i++) {
      els[i].classList.remove('sq-selected', 'sq-legal-dot', 'sq-legal-capture');
    }
  }

  function clearSelection() {
    state.selectedSquare = null;
    clearLegalHighlights();
  }

  function clearRightMarks() {
    state.rightMarkedSquares = {};
    var els = dom.chessboard.querySelectorAll('.sq-right-mark');
    for (var i = 0; i < els.length; i++) {
      els[i].classList.remove('sq-right-mark');
    }
    if (state.arrows) state.arrows.clearUserArrows();
  }

  function selectSquare(sq, fromUserTap) {
    clearLegalHighlights();
    state.selectedSquare = sq;
    if (fromUserTap) {
      SoundFX.tap();
    }

    var originEl = dom.chessboard.querySelector('[data-square="' + sq + '"]');
    if (originEl) originEl.classList.add('sq-selected');

    var lockedStep = getLockedExpectedUserStep();
    var legalMoves = state.game.moves({ square: sq, verbose: true });
    for (var i = 0; i < legalMoves.length; i++) {
      var m = legalMoves[i];
      if (lockedStep && (sq !== lockedStep.from || m.to !== lockedStep.to)) continue;
      var targetEl = dom.chessboard.querySelector('[data-square="' + m.to + '"]');
      if (!targetEl) continue;
      if (m.captured || (m.flags && m.flags.indexOf('e') !== -1)) {
        targetEl.classList.add('sq-legal-capture');
      } else {
        targetEl.classList.add('sq-legal-dot');
      }
    }
  }

  function ensureSquareCoordLabels() {
    if (!dom.chessboard) return;
    var squares = dom.chessboard.querySelectorAll('.square-55d63');
    for (var i = 0; i < squares.length; i++) {
      var sqEl = squares[i];
      if (sqEl.querySelector('.sq-coord-label')) continue;
      var sqName = sqEl.getAttribute('data-square');
      if (!sqName) continue;
      var lbl = document.createElement('span');
      lbl.className = 'sq-coord-label';
      lbl.setAttribute('aria-hidden', 'true');
      lbl.textContent = sqName;
      sqEl.appendChild(lbl);
    }
  }

  // --- Relógio Real de Torneio nas Partidas vs IA (3+2, 5+0, 10+0, 15+10) ---
  var CLOCK_PRESETS = {
    'none': null,
    '3+2': { baseMs: 3 * 60 * 1000, incMs: 2000, label: '3+2' },
    '5+0': { baseMs: 5 * 60 * 1000, incMs: 0, label: '5+0' },
    '10+0': { baseMs: 10 * 60 * 1000, incMs: 0, label: '10+0' },
    '15+10': { baseMs: 15 * 60 * 1000, incMs: 10000, label: '15+10' }
  };

  function formatClockMs(ms) {
    var clamped = Math.max(0, Math.ceil(ms / 100) * 100);
    var totalSec = Math.floor(clamped / 1000);
    var mins = Math.floor(totalSec / 60);
    var secs = totalSec % 60;
    if (clamped < 20000) {
      var tenths = Math.floor((clamped % 1000) / 100);
      return mins + ':' + String(secs).padStart(2, '0') + '.' + tenths;
    }
    return mins + ':' + String(secs).padStart(2, '0');
  }

  function stopMatchClock(hideClocks) {
    if (state.clock.timerId) {
      clearInterval(state.clock.timerId);
      state.clock.timerId = null;
    }
    state.clock.running = false;
    if (hideClocks) {
      state.clock.active = false;
      state.clock.flagged = false;
    }
    renderMatchClocks();
  }

  function renderMatchClocks() {
    if (!dom.topPlayerClock || !dom.bottomPlayerClock) return;
    var isBotMode = state.mode === 'bot-w' || state.mode === 'bot-b';
    var show = state.clock.active && isBotMode && !state.review.active && !state.course.active && !state.puzzle.active;
    dom.topPlayerClock.hidden = !show;
    dom.bottomPlayerClock.hidden = !show;
    if (!show) return;

    var topColor = state.orientation === 'white' ? 'b' : 'w';
    var bottomColor = state.orientation === 'white' ? 'w' : 'b';
    var topMs = topColor === 'w' ? state.clock.wMs : state.clock.bMs;
    var botMs = bottomColor === 'w' ? state.clock.wMs : state.clock.bMs;
    var turn = state.game ? state.game.turn() : 'w';
    var liveTick = state.clock.running && !state.clock.flagged;

    dom.topPlayerClock.textContent = formatClockMs(topMs);
    dom.bottomPlayerClock.textContent = formatClockMs(botMs);

    dom.topPlayerClock.className = 'match-clock' +
      (liveTick && turn === topColor ? ' is-running' : '') +
      (topMs <= 20000 ? ' is-low' : '');
    dom.bottomPlayerClock.className = 'match-clock' +
      (liveTick && turn === bottomColor ? ' is-running' : '') +
      (botMs <= 20000 ? ' is-low' : '');
  }

  function tickMatchClock() {
    if (!state.clock.active || !state.clock.running || state.clock.flagged) return;
    var isBotMode = state.mode === 'bot-w' || state.mode === 'bot-b';
    if (!isBotMode || state.review.active || state.course.active || state.puzzle.active) {
      stopMatchClock(true);
      return;
    }
    if (state.matchHudOpen || (dom.settingsModal && !dom.settingsModal.hidden) || (dom.shortcutsModal && !dom.shortcutsModal.hidden)) {
      state.clock.lastTickMs = Date.now();
      return;
    }
    var now = Date.now();
    var delta = Math.max(0, Math.min(1000, now - (state.clock.lastTickMs || now)));
    state.clock.lastTickMs = now;

    var turn = state.game.turn();
    if (turn === 'w') state.clock.wMs = Math.max(0, state.clock.wMs - delta);
    else state.clock.bMs = Math.max(0, state.clock.bMs - delta);

    var rem = turn === 'w' ? state.clock.wMs : state.clock.bMs;
    var userColor = getActiveUserSideColor();
    if (turn === userColor && rem > 0 && rem <= 10000) {
      var secNow = Math.ceil(rem / 1000);
      if (secNow !== state.clock.lastLowBeepSec) {
        state.clock.lastLowBeepSec = secNow;
        SoundFX.move();
      }
    }

    renderMatchClocks();

    if (rem <= 0) {
      state.clock.flagged = true;
      stopMatchClock(false);
      clearTimeout(state.botTimer);
      SoundFX.gameOver();
      var loserIsUser = turn === userColor;
      var activeBot = getSelectedBotProfile();
      var titleText = loserIsUser
        ? ('Tempo esgotado — ' + activeBot.shortName + ' venceu')
        : ('Você venceu ' + activeBot.shortName + ' no tempo!');
      setCoachCard({
        status: loserIsUser ? 'mistake' : 'best',
        badge: 'Tempo Esgotado',
        title: titleText,
        message: 'A bandeira caiu no relógio. Revise a partida para analisar onde gastou tempo ou deixou escapar vantagens.'
      });
      showGameOverOverlay({
        badge: loserIsUser ? 'Derrota por Tempo' : 'Vitória no Tempo',
        tone: loserIsUser ? 'loss' : 'win',
        title: titleText,
        sub: 'Controle de tempo ' + (CLOCK_PRESETS[state.clock.preset] ? CLOCK_PRESETS[state.clock.preset].label : '') + ' encerrado no relógio.'
      });
    }
  }

  function initMatchClock(presetKey) {
    stopMatchClock(true);
    var cfg = CLOCK_PRESETS[presetKey];
    if (!cfg) return;
    state.clock.active = true;
    state.clock.running = true;
    state.clock.flagged = false;
    state.clock.wMs = cfg.baseMs;
    state.clock.bMs = cfg.baseMs;
    state.clock.incMs = cfg.incMs;
    state.clock.lastTickMs = Date.now();
    state.clock.lastLowBeepSec = -1;
    state.clock.timerId = setInterval(tickMatchClock, 100);
    renderMatchClocks();
  }

  function applyClockIncrementFor(movedColor) {
    if (!state.clock.active || !state.clock.running || state.clock.flagged) return;
    if (state.clock.incMs > 0) {
      if (movedColor === 'w') state.clock.wMs += state.clock.incMs;
      else state.clock.bMs += state.clock.incMs;
    }
    state.clock.lastTickMs = Date.now();
    renderMatchClocks();
  }

  // --- Mapa de Domínio Territorial das 64 Casas (Escaque exclusivo — atalho C) ---
  function computeSquareControlMap() {
    var map = {};
    if (!state.game) return map;
    var grid = state.game.board();
    var files = 'abcdefgh';

    function countHits(tr, tc, byColor) {
      var cnt = 0;
      var pRow = byColor === 'w' ? tr + 1 : tr - 1;
      if (pRow >= 0 && pRow < 8) {
        if (tc - 1 >= 0 && grid[pRow][tc - 1] && grid[pRow][tc - 1].color === byColor && grid[pRow][tc - 1].type === 'p') cnt++;
        if (tc + 1 < 8 && grid[pRow][tc + 1] && grid[pRow][tc + 1].color === byColor && grid[pRow][tc + 1].type === 'p') cnt++;
      }
      var kn = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for (var k = 0; k < kn.length; k++) {
        var nr = tr + kn[k][0], nc = tc + kn[k][1];
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && grid[nr][nc] && grid[nr][nc].color === byColor && grid[nr][nc].type === 'n') cnt++;
      }
      for (var dr = -1; dr <= 1; dr++) {
        for (var dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          var kr = tr + dr, kc = tc + dc;
          if (kr >= 0 && kr < 8 && kc >= 0 && kc < 8 && grid[kr][kc] && grid[kr][kc].color === byColor && grid[kr][kc].type === 'k') cnt++;
        }
      }
      var rays = [
        [-1, 0, 'r'], [1, 0, 'r'], [0, -1, 'r'], [0, 1, 'r'],
        [-1, -1, 'b'], [-1, 1, 'b'], [1, -1, 'b'], [1, 1, 'b']
      ];
      for (var d = 0; d < rays.length; d++) {
        var rr = tr + rays[d][0], cc = tc + rays[d][1], req = rays[d][2];
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          var sp = grid[rr][cc];
          if (sp) {
            if (sp.color === byColor && (sp.type === req || sp.type === 'q')) cnt++;
            break;
          }
          rr += rays[d][0];
          cc += rays[d][1];
        }
      }
      return cnt;
    }

    var myColor = getActiveUserSideColor();
    var oppColor = myColor === 'w' ? 'b' : 'w';
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var mine = countHits(r, c, myColor);
        var theirs = countHits(r, c, oppColor);
        if (mine === 0 && theirs === 0) continue;
        var sq = files[c] + (8 - r);
        if (mine > theirs) map[sq] = (mine - theirs >= 2) ? 'mine-strong' : 'mine';
        else if (theirs > mine) map[sq] = (theirs - mine >= 2) ? 'opp-strong' : 'opp';
        else if (mine >= 2) map[sq] = 'contested';
      }
    }
    return map;
  }

  function toggleControlMap(forceState) {
    state.controlMapEnabled = typeof forceState === 'boolean' ? forceState : !state.controlMapEnabled;
    syncMatchHudUI();
    refreshBoardSquareStates();
    showToast(state.controlMapEnabled
      ? 'Mapa de Domínio ativo (dourado = seu controle • carmesim = controle adversário).'
      : 'Mapa de Domínio desativado.');
  }

  // --- Raio-X Tático (Escaque exclusivo): detecta peças penduradas e alvos vulneráveis ---
  function computeTacticalXray() {
    var result = { danger: [], target: [] };
    if (!state.game) return result;
    var grid = state.game.board();
    var files = 'abcdefgh';
    var vals = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

    function listAttackers(tr, tc, byColor) {
      var list = [];
      // Peões
      var pRow = byColor === 'w' ? tr + 1 : tr - 1;
      if (pRow >= 0 && pRow < 8) {
        if (tc - 1 >= 0 && grid[pRow][tc - 1] && grid[pRow][tc - 1].color === byColor && grid[pRow][tc - 1].type === 'p') list.push(1);
        if (tc + 1 < 8 && grid[pRow][tc + 1] && grid[pRow][tc + 1].color === byColor && grid[pRow][tc + 1].type === 'p') list.push(1);
      }
      // Cavalos
      var kn = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for (var k = 0; k < kn.length; k++) {
        var nr = tr + kn[k][0], nc = tc + kn[k][1];
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          var kp = grid[nr][nc];
          if (kp && kp.color === byColor && kp.type === 'n') list.push(3);
        }
      }
      // Rei
      for (var dr = -1; dr <= 1; dr++) {
        for (var dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          var kr = tr + dr, kc = tc + dc;
          if (kr >= 0 && kr < 8 && kc >= 0 && kc < 8) {
            var kg = grid[kr][kc];
            if (kg && kg.color === byColor && kg.type === 'k') list.push(100);
          }
        }
      }
      // Deslizantes (Bispo/Torre/Dama)
      var rays = [
        [-1, 0, 'r'], [1, 0, 'r'], [0, -1, 'r'], [0, 1, 'r'],
        [-1, -1, 'b'], [-1, 1, 'b'], [1, -1, 'b'], [1, 1, 'b']
      ];
      for (var d = 0; d < rays.length; d++) {
        var rr = tr + rays[d][0], cc = tc + rays[d][1], req = rays[d][2];
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          var sp = grid[rr][cc];
          if (sp) {
            if (sp.color === byColor && (sp.type === req || sp.type === 'q')) {
              list.push(vals[sp.type]);
            }
            break;
          }
          rr += rays[d][0];
          cc += rays[d][1];
        }
      }
      list.sort(function (a, b) { return a - b; });
      return list;
    }

    var myColor = getActiveUserSideColor();
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var pc = grid[r][c];
        if (!pc || pc.type === 'k') continue;
        var enemy = pc.color === 'w' ? 'b' : 'w';
        var atk = listAttackers(r, c, enemy);
        if (!atk.length) continue;
        var def = listAttackers(r, c, pc.color);
        var myVal = vals[pc.type] || 1;
        var lowestAtk = atk[0];
        var isVulnerable = (def.length === 0) || (lowestAtk < myVal) || (atk.length > def.length);
        if (!isVulnerable) continue;
        var sq = files[c] + (8 - r);
        if (pc.color === myColor) result.danger.push(sq);
        else result.target.push(sq);
      }
    }
    return result;
  }

  function toggleXrayMode(forceState) {
    state.xrayEnabled = typeof forceState === 'boolean' ? forceState : !state.xrayEnabled;
    document.body.classList.toggle('xray-active', state.xrayEnabled);
    syncMatchHudUI();
    refreshBoardSquareStates();
    if (state.xrayEnabled) {
      var xr = computeTacticalXray();
      var parts = [];
      if (xr.danger.length) parts.push(xr.danger.length + (xr.danger.length === 1 ? ' peça sua em perigo' : ' peças suas em perigo'));
      if (xr.target.length) parts.push(xr.target.length + (xr.target.length === 1 ? ' alvo solto do oponente' : ' alvos soltos do oponente'));
      showToast(parts.length ? ('Raio-X Tático: ' + parts.join(' • ')) : 'Raio-X Tático ativo: nenhuma peça pendurada no momento.');
    } else {
      showToast('Raio-X Tático desativado.');
    }
  }

  function setZenMode(on) {
    state.zenMode = !!on;
    document.body.classList.toggle('zen-mode', state.zenMode);
    if (dom.btnToggleZen) {
      dom.btnToggleZen.classList.toggle('is-active', state.zenMode);
      dom.btnToggleZen.setAttribute('aria-pressed', String(state.zenMode));
    }
    if (dom.btnExitZenFloat) dom.btnExitZenFloat.hidden = !state.zenMode;
    resizeBoardSoon();
  }

  // --- Constância Diária de Treino (Escaque Streak Engine) ---
  var STREAK_STORAGE_KEY = 'escaque_daily_streak_v1';

  function getTodayDateKey() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function getYesterdayDateKey() {
    var d = new Date(Date.now() - 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function loadDailyStreak() {
    var def = { current: 0, best: 0, todayCount: 0, lastDate: '' };
    try {
      var raw = global.localStorage && global.localStorage.getItem(STREAK_STORAGE_KEY);
      if (!raw) return def;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;
      var today = getTodayDateKey();
      var yest = getYesterdayDateKey();
      var cur = parsed.current || 0;
      var todayCnt = parsed.lastDate === today ? (parsed.todayCount || 0) : 0;
      if (parsed.lastDate && parsed.lastDate !== today && parsed.lastDate !== yest) {
        cur = 0;
      }
      return {
        current: cur,
        best: Math.max(cur, parsed.best || 0),
        todayCount: todayCnt,
        lastDate: parsed.lastDate || ''
      };
    } catch (e) {
      return def;
    }
  }

  function recordDailyTraining() {
    var st = loadDailyStreak();
    var today = getTodayDateKey();
    var yest = getYesterdayDateKey();
    if (st.lastDate === today) {
      st.todayCount = (st.todayCount || 0) + 1;
      if (st.current < 1) st.current = 1;
    } else if (st.lastDate === yest) {
      st.current = (st.current || 0) + 1;
      st.todayCount = 1;
      st.lastDate = today;
    } else {
      st.current = 1;
      st.todayCount = 1;
      st.lastDate = today;
    }
    if (st.current > st.best) st.best = st.current;
    try {
      if (global.localStorage) global.localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(st));
    } catch (e) { /* ignore */ }
    return st;
  }

  function openShortcutsModal() {
    if (dom.shortcutsModal) dom.shortcutsModal.hidden = false;
  }

  function closeShortcutsModal() {
    if (dom.shortcutsModal) dom.shortcutsModal.hidden = true;
  }

  function hideGameOverOverlay() {
    if (dom.gameOverOverlay) dom.gameOverOverlay.hidden = true;
  }

  function showGameOverOverlay(opts) {
    if (!dom.gameOverOverlay) return;
    if (dom.gameOverBadge) {
      dom.gameOverBadge.textContent = opts.badge || 'Partida Encerrada';
      dom.gameOverBadge.className = 'gameover-card__badge gameover-card__badge--' + (opts.tone || 'neutral');
    }
    if (dom.gameOverTitle) dom.gameOverTitle.textContent = opts.title || 'Partida encerrada';
    if (dom.gameOverSub) dom.gameOverSub.textContent = opts.sub || '';
    if (dom.gameOverMoves) dom.gameOverMoves.textContent = String(Math.ceil((state.history.length || 0) / 2));

    var uAccTxt = dom.accThermBotNum ? dom.accThermBotNum.textContent : '—';
    var oAccTxt = dom.accThermTopNum ? dom.accThermTopNum.textContent : '—';
    if (dom.gameOverUserAcc) dom.gameOverUserAcc.textContent = uAccTxt || '—';
    if (dom.gameOverOppAcc) dom.gameOverOppAcc.textContent = oAccTxt || '—';
    if (dom.btnGameOverReview) dom.btnGameOverReview.hidden = state.history.length < 2;
    dom.gameOverOverlay.hidden = false;
  }

  function refreshBoardSquareStates() {
    ensureSquareCoordLabels();
    var allSq = dom.chessboard.querySelectorAll('.square-55d63');
    for (var i = 0; i < allSq.length; i++) {
      allSq[i].classList.remove('sq-last-move', 'sq-in-check', 'sq-right-mark', 'sq-path-from', 'sq-path-to', 'sq-best-alt-from', 'sq-best-alt-to', 'sq-played-err', 'sq-book-main-from', 'sq-book-main-to', 'sq-xray-danger', 'sq-xray-target', 'sq-ctrl-mine', 'sq-ctrl-mine-strong', 'sq-ctrl-opp', 'sq-ctrl-opp-strong', 'sq-ctrl-contested');
    }

    if (state.viewPly > 0 && state.history[state.viewPly - 1] && !state.review.showingBeforeComparison) {
      var last = state.history[state.viewPly - 1];
      var fEl = dom.chessboard.querySelector('[data-square="' + last.from + '"]');
      var tEl = dom.chessboard.querySelector('[data-square="' + last.to + '"]');
      if (fEl) fEl.classList.add('sq-last-move');
      if (tEl) tEl.classList.add('sq-last-move');
    } else if (state.puzzle.active && state.viewPly === 0) {
      var pzNow = getActivePuzzle();
      if (pzNow && pzNow.lastOppMove) {
        var pfEl = dom.chessboard.querySelector('[data-square="' + pzNow.lastOppMove.from + '"]');
        var ptEl = dom.chessboard.querySelector('[data-square="' + pzNow.lastOppMove.to + '"]');
        if (pfEl) pfEl.classList.add('sq-last-move');
        if (ptEl) ptEl.classList.add('sq-last-move');
      }
    }

    // Na Revisão: destaca origem e destino da melhor jogada humana sempre que o lance jogado não foi o melhor
    if (state.review.active && state.review.report && state.viewPly > 0 && !state.review.mateGuide.active && !state.review.retryEntry) {
      var revEntry = state.review.report.moves[state.viewPly - 1];
      var revBetter = getReviewBetterHumanMove(revEntry);
      if (revBetter) {
        var bFromEl = dom.chessboard.querySelector('[data-square="' + revBetter.from + '"]');
        var bToEl = dom.chessboard.querySelector('[data-square="' + revBetter.to + '"]');
        if (bFromEl) bFromEl.classList.add('sq-best-alt-from');
        if (bToEl) bToEl.classList.add('sq-best-alt-to');
      }
      if (revEntry && !state.review.showingBeforeComparison) {
        var revIsProb = ['inaccuracy', 'mistake', 'blunder', 'missed_mate'].indexOf(revEntry.classification) !== -1 || !!revEntry.openingDeviation;
        if (revIsProb) {
          var errToEl = dom.chessboard.querySelector('[data-square="' + revEntry.to + '"]');
          if (errToEl) errToEl.classList.add('sq-played-err');
        }
      }
    }

    // Destaque visual do caminho guiado no Modo Trancado (peça a mexer + destino exato)
    var lockedStep = getLockedExpectedUserStep();
    if (lockedStep) {
      var lpFrom = dom.chessboard.querySelector('[data-square="' + lockedStep.from + '"]');
      var lpTo = dom.chessboard.querySelector('[data-square="' + lockedStep.to + '"]');
      if (lpFrom) lpFrom.classList.add('sq-path-from');
      if (lpTo) lpTo.classList.add('sq-path-to');
    } else if (
      state.selectedOpeningId &&
      state.openingPracticeMode !== 'locked' &&
      !state.review.active &&
      !state.learn.active &&
      !state.course.active &&
      !state.puzzle.active &&
      !state.botSetup.open &&
      state.prefs.arrowsMode !== 'off' &&
      !((state.mode === 'bot-w' || state.mode === 'bot-b') && state.botFeedbackMode !== 'arrows')
    ) {
      // No Modo Aberto com abertura ativa: destaca sutilmente origem/destino do lance da Linha Principal / Variação Ativa!
      var activeBookInfo = getActiveVariationStepAtFen(state.game.fen());
      if (activeBookInfo && activeBookInfo.step && !activeBookInfo.isEnd) {
        var bmFrom = dom.chessboard.querySelector('[data-square="' + activeBookInfo.step.from + '"]');
        var bmTo = dom.chessboard.querySelector('[data-square="' + activeBookInfo.step.to + '"]');
        if (bmFrom) bmFrom.classList.add('sq-book-main-from');
        if (bmTo) bmTo.classList.add('sq-book-main-to');
      }
    }

    if (global.ChessUtils.isCheck(state.game)) {
      var turn = state.game.turn();
      var grid = state.game.board();
      var files = 'abcdefgh';
      for (var r = 0; r < 8; r++) {
        for (var c = 0; c < 8; c++) {
          var p = grid[r][c];
          if (p && p.type === 'k' && p.color === turn) {
            var kingSq = files[c] + (8 - r);
            var kEl = dom.chessboard.querySelector('[data-square="' + kingSq + '"]');
            if (kEl) kEl.classList.add('sq-in-check');
          }
        }
      }
    }

    Object.keys(state.rightMarkedSquares).forEach(function (sq) {
      if (state.rightMarkedSquares[sq]) {
        var el = dom.chessboard.querySelector('[data-square="' + sq + '"]');
        if (el) el.classList.add('sq-right-mark');
      }
    });

    // Mapa de Domínio Territorial (C): realça sutilmente controle espacial das casas
    if (state.controlMapEnabled && !state.botSetup.open && !state.matchHudOpen) {
      var cMap = computeSquareControlMap();
      Object.keys(cMap).forEach(function (sq) {
        var cEl = dom.chessboard.querySelector('[data-square="' + sq + '"]');
        if (cEl) cEl.classList.add('sq-ctrl-' + cMap[sq]);
      });
    }

    // Raio-X Tático: realça peças penduradas suas (vermelho) e alvos soltos do oponente (dourado)
    if (state.xrayEnabled && !state.botSetup.open && !state.matchHudOpen) {
      var xr = computeTacticalXray();
      for (var xd = 0; xd < xr.danger.length; xd++) {
        var dEl = dom.chessboard.querySelector('[data-square="' + xr.danger[xd] + '"]');
        if (dEl) dEl.classList.add('sq-xray-danger');
      }
      for (var xt = 0; xt < xr.target.length; xt++) {
        var tEl = dom.chessboard.querySelector('[data-square="' + xr.target[xt] + '"]');
        if (tEl) tEl.classList.add('sq-xray-target');
      }
    }
  }

  // --- Barra de Avaliação Vertical (funciona em Estudo, vs IA, Aprender e Revisão quando ativada) ---
  function updateEvalBar(cpWhite) {
    if (!dom.evalBar) return;
    var show = state.prefs.evalBar !== false || (state.review.active && !!state.review.report);
    var wasHidden = dom.evalBar.hidden;
    dom.evalBar.hidden = !show;
    if (wasHidden !== dom.evalBar.hidden) {
      resizeBoardSoon();
    }
    if (!show) return;

    var whitePct = global.GameReviewer.evalToWhitePercent(cpWhite);
    var label = global.GameReviewer.formatEvalLabel(cpWhite);
    dom.evalBarWhiteFill.style.height = whitePct.toFixed(1) + '%';
    dom.evalBar.classList.toggle('is-flipped', state.orientation === 'black');

    var whiteAdvantage = cpWhite >= 0;
    // Coloca o rótulo do lado que tem vantagem para leitura limpa
    var scoreAtBottom = state.orientation === 'white' ? whiteAdvantage : !whiteAdvantage;
    dom.evalBarScore.textContent = label;
    dom.evalBarScore.className = 'eval-bar__score ' + (scoreAtBottom ? 'eval-bar__score--bottom' : 'eval-bar__score--top');

    if (dom.reviewEvalNowTag) {
      dom.reviewEvalNowTag.textContent = label;
    }
  }

  function cancelPendingAnalysis() {
    state.analysisJobId++;
    if (state.analysisTimer) {
      clearTimeout(state.analysisTimer);
      state.analysisTimer = null;
    }
    if (state.analysisRaf && typeof global.cancelAnimationFrame === 'function') {
      global.cancelAnimationFrame(state.analysisRaf);
      state.analysisRaf = null;
    }
  }

  function scheduleAfterPaint(fn, delayMs) {
    var jobId = state.analysisJobId;
    var raf = typeof global.requestAnimationFrame === 'function' ? global.requestAnimationFrame : null;
    function scheduleTimer() {
      if (jobId !== state.analysisJobId) return;
      state.analysisTimer = setTimeout(function () {
        state.analysisTimer = null;
        if (jobId !== state.analysisJobId) return;
        fn(jobId);
      }, delayMs || 0);
    }
    if (raf) {
      state.analysisRaf = raf(function () {
        state.analysisRaf = null;
        scheduleTimer();
      });
    } else {
      scheduleTimer();
    }
  }

  // --- Carrega qualquer ply do histórico ---
  function loadPositionAtPly(ply, animate, skipAnalysis) {
    if (state.course.active || state.puzzle.active) return;
    cancelPendingAnalysis();
    clearSelection();
    clearMoveBadgeOnBoard();
    hideGameOverOverlay();
    state.review.showingBeforeComparison = false;
    state.review.retryEntry = null;
    state.review.retryFeedback = null;
    stopMateGuide(false);
    state.viewPly = Math.max(0, Math.min(ply, state.history.length));
    state.game = state.customStartFen ? new global.Chess(state.customStartFen) : new global.Chess();
    for (var i = 0; i < state.viewPly; i++) {
      var h = state.history[i];
      state.game.move({ from: h.from, to: h.to, promotion: h.promotion || 'q' });
    }
    state.board.position(state.game.fen(), !!animate);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }

    if (state.review.active && state.review.report) {
      renderReviewMoveFocus(state.viewPly);
    } else {
      if (state.viewPly > 0 && state.history[state.viewPly - 1]) {
        var histAtPly = state.history[state.viewPly - 1];
        var hideBadgeBot = (state.mode === 'bot-w' || state.mode === 'bot-b') && state.botFeedbackMode === 'none';
        if (!hideBadgeBot && histAtPly.classification) {
          setMoveBadgeOnBoard(histAtPly.to, histAtPly.classification);
        }
      }
      if (!skipAnalysis) {
        if (state.selectedOpeningId && state.activeLeftTab === 'openings') {
          renderActiveOpeningBox();
        }
        scheduleAnalysisAndArrows(animate ? 60 : 25);
      }
    }
  }

  // --- Barras dos jogadores e peças capturadas ---
  function updatePlayerStrips() {
    var topColor = state.orientation === 'white' ? 'b' : 'w';
    var bottomColor = state.orientation === 'white' ? 'w' : 'b';

    function labelForColor(c) {
      if (state.review.active && state.review.report) {
        var rep = state.review.report;
        if (c === 'w') {
          return rep.whitePlayer + (rep.whiteElo ? ' (' + rep.whiteElo + ')' : '');
        }
        return rep.blackPlayer + (rep.blackElo ? ' (' + rep.blackElo + ')' : '');
      }
      if (state.puzzle.active) {
        var pzStrip = getActivePuzzle();
        if (pzStrip) {
          if (c === pzStrip.side) {
            return (c === 'w' ? 'Brancas' : 'Pretas') + ' (Você • Puzzle)';
          }
          return (c === 'w' ? 'Brancas' : 'Pretas') + ' (Oponente • ' + pzStrip.expectedElo + ' Elo)';
        }
      }
      var bot = getSelectedBotProfile();
      var botTag = bot.title + ' ' + bot.name + ' (' + formatBotEloLabel(bot) + ')';
      var activeUser = getActiveUsername();
      if (state.mode === 'bot-w') {
        return c === 'w' ? 'Brancas (' + activeUser + ')' : 'Pretas • ' + botTag;
      }
      if (state.mode === 'bot-b') {
        return c === 'b' ? 'Pretas (' + activeUser + ')' : 'Brancas • ' + botTag;
      }
      // Modo Estudo / Aprender: coloca o jogador EXATAMENTE na cor da abertura selecionada!
      if (state.userSide === 'b') {
        return c === 'b' ? 'Pretas (' + activeUser + ')' : 'Brancas (Oponente)';
      }
      return c === 'w' ? 'Brancas (' + activeUser + ')' : 'Pretas (Oponente)';
    }

    dom.topPlayerDot.className = 'player-piece-dot ' + (topColor === 'w' ? 'player-piece-dot--white' : 'player-piece-dot--black');
    dom.bottomPlayerDot.className = 'player-piece-dot ' + (bottomColor === 'w' ? 'player-piece-dot--white' : 'player-piece-dot--black');
    dom.topPlayerName.textContent = labelForColor(topColor);
    dom.bottomPlayerName.textContent = labelForColor(bottomColor);

    var gameOver = global.ChessUtils.isGameOver(state.game);
    var turn = state.game.turn();
    dom.topTurnBadge.hidden = gameOver || turn !== topColor;
    dom.bottomTurnBadge.hidden = gameOver || turn !== bottomColor;

    var counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    var grid = state.game.board();
    var matW = 0;
    var matB = 0;

    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var piece = grid[r][c];
        if (!piece || piece.type === 'k') continue;
        counts[piece.color][piece.type]++;
        if (piece.color === 'w') matW += PIECE_VALUE_MAP[piece.type] || 0;
        else matB += PIECE_VALUE_MAP[piece.type] || 0;
      }
    }

    function renderCapturedFor(capturerColor, container) {
      var lostColor = capturerColor === 'w' ? 'b' : 'w';
      var html = [];
      for (var i = 0; i < PIECE_ORDER.length; i++) {
        var t = PIECE_ORDER[i];
        var missing = Math.max(0, INITIAL_COUNTS[t] - counts[lostColor][t]);
        for (var k = 0; k < missing; k++) {
          var code = lostColor + t.toUpperCase();
          html.push('<img class="captured-piece-img" src="img/chesspieces/' + code + '.svg" alt="" />');
        }
      }
      var diff = capturerColor === 'w' ? matW - matB : matB - matW;
      if (diff > 0) {
        html.push('<span class="material-adv">+' + diff + '</span>');
      }
      container.innerHTML = html.join('');
    }

    renderCapturedFor(topColor, dom.topCaptured);
    renderCapturedFor(bottomColor, dom.bottomCaptured);
    renderMatchClocks();
  }

  // --- Histórico de lances (com ícones de classificação durante Revisão!) ---
  function updateMoveHistoryUI() {
    var total = state.history.length;
    var isDemoRunning = state.playback.active && !state.playback.paused;
    dom.btnUndo.disabled = state.viewPly === 0 || isDemoRunning;
    dom.btnRedo.disabled = state.redoStack.length === 0 || isDemoRunning;
    dom.btnReviewCurrentGame.disabled = total < 2 || state.review.analyzing;

    var fullMoveNum = Math.ceil(state.viewPly / 2);
    dom.navCounter.textContent = state.viewPly === 0 ? 'Posição inicial' : 'Lance ' + fullMoveNum + ' (' + state.viewPly + '/' + total + ')';

    if (total === 0) {
      dom.moveHistory.innerHTML = '<div class="move-history__empty">Nenhum lance jogado ainda.</div>';
      if (dom.reviewMovesList) {
        dom.reviewMovesList.innerHTML = '<div class="move-history__empty">Nenhum lance carregado.</div>';
      }
      updateTransportDeck();
      updateReviewAccuracyThermometer(state.review.active ? state.review.report : null);
      return;
    }

    var repMoves = state.review.active && state.review.report ? state.review.report.moves : null;

    function badgeForPly(index) {
      if (!repMoves && (state.mode === 'bot-w' || state.mode === 'bot-b') && state.botFeedbackMode === 'none') {
        return '';
      }
      var cls = (repMoves && repMoves[index])
        ? repMoves[index].classification
        : (state.history[index] && state.history[index].classification);
      if (!cls) return '';
      if (cls === 'brilliant') {
        return '<span class="move-badge-brilliant" title="Jogada Brilhante !!">!!</span>';
      }
      if (cls === 'great') {
        return '<span class="move-badge-great" title="Grande Jogada !">!</span>';
      }
      if (cls === 'computer') {
        return '<span class="move-badge-computer" title="Jogada de Bot (impossível p/ humano)">BOT</span>';
      }
      if (cls === 'forced') {
        return '<span class="move-badge-forced" title="Jogada Forçada (única saída)">FORÇ</span>';
      }
      if (cls === 'book') {
        return '<span class="move-badge-book" title="Livro — Lance de abertura convencional">' + uiIcon('bookOpen', 10) + '</span>';
      }
      var meta = global.GameReviewer.getClassMeta(cls);
      if (!meta) return '';
      return '<span class="move-badge-mini" title="' + escapeHtml(meta.label) + '">' + meta.short + '</span>';
    }

    var branchPly = (state.timeline && state.timeline.inBranch) ? state.timeline.originPly : -1;
    var renderedBranchDivider = false;
    var rowsHtml = [];
    for (var i = 0; i < total; i += 2) {
      var moveNo = Math.floor(i / 2) + 1;
      var wMove = state.history[i];
      var bMove = state.history[i + 1];

      if (branchPly >= 0 && !renderedBranchDivider && (i >= branchPly || i + 1 >= branchPly)) {
        renderedBranchDivider = true;
        var origHint = state.timeline.origNextMoveLabel
          ? (' • Original: ' + state.timeline.origNextMoveLabel)
          : '';
        rowsHtml.push(
          '<div class="move-branch-divider" title="A partir deste ponto você está na Linha do Tempo Alternativa">' +
            '<span>Desvio • Linha Alternativa' + escapeHtml(origHint) + '</span>' +
          '</div>'
        );
      }

      var wInBranch = branchPly >= 0 && i >= branchPly;
      var bInBranch = branchPly >= 0 && (i + 1) >= branchPly;
      var wCls = 'move-cell' + (state.viewPly === i + 1 ? ' is-current' : '') + (wInBranch ? ' is-branch-move' : '');
      var bCls = 'move-cell' + (state.viewPly === i + 2 ? ' is-current' : '') + (bInBranch ? ' is-branch-move' : '');

      rowsHtml.push(
        '<div class="move-row">' +
          '<span class="move-num">' + moveNo + '.</span>' +
          '<button type="button" class="' + wCls + '" data-ply="' + (i + 1) + '">' +
            escapeHtml(wMove.sanPT) + badgeForPly(i) +
          '</button>' +
          (bMove
            ? '<button type="button" class="' + bCls + '" data-ply="' + (i + 2) + '">' +
                escapeHtml(bMove.sanPT) + badgeForPly(i + 1) +
              '</button>'
            : '<span></span>') +
        '</div>'
      );
    }

    var joinedRows = rowsHtml.join('');
    dom.moveHistory.innerHTML = joinedRows;
    var activeBtn = dom.moveHistory.querySelector('.move-cell.is-current');
    if (activeBtn) {
      scrollChildInsideContainer(dom.moveHistory, activeBtn);
    }
    if (dom.reviewMovesList) {
      dom.reviewMovesList.innerHTML = joinedRows;
      if (state.review.active && state.review.subTab === 'moves') {
        var activeRevBtn = dom.reviewMovesList.querySelector('.move-cell.is-current');
        if (activeRevBtn) {
          scrollChildInsideContainer(dom.reviewMovesList, activeRevBtn);
        }
      }
    }
    updateTransportDeck();
    updateReviewAccuracyThermometer(state.review.active ? state.review.report : null);
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
  }

  // ==========================================================================
  // CONTROLADOR UNIFICADO DE DEMO, REPLAY E LANCES (ABAIXO DO TABULEIRO)
  // ==========================================================================

  function stopSimpleReplay() {
    if (state.replayTimer) {
      clearTimeout(state.replayTimer);
      state.replayTimer = null;
      updateTransportDeck();
    }
  }

  function updateTransportDeck() {
    if (!dom.transportScrubber) return;

    var op = state.selectedOpeningId ? state.engine.getOpening(state.selectedOpeningId) : null;
    var cur = state.viewPly;
    var maxSteps = state.history.length;
    var ctxLabel = 'Posição inicial';
    var isPlayingNow = false;
    var canPlay = false;
    var canStepForward = false;

    if (state.learn.active) {
      var ln = getCurrentLearnLine();
      cur = state.learn.stepIdx;
      maxSteps = ln ? ln.steps.length : 0;
      ctxLabel = ln ? ln.name : 'Aprender';
      isPlayingNow = false;
      canPlay = false;
      canStepForward = cur < maxSteps;
    } else if (state.timeline && state.timeline.inBranch) {
      cur = state.viewPly;
      maxSteps = state.history.length;
      var extraBranchPlies = Math.max(0, state.history.length - state.timeline.originPly);
      ctxLabel = 'Linha alternativa (+' + extraBranchPlies + ')';
      isPlayingNow = !!state.replayTimer;
      canPlay = maxSteps > 0;
      canStepForward = cur < maxSteps;
    } else if (state.timeline && state.timeline.hasOriginal && !state.review.active) {
      cur = state.viewPly;
      maxSteps = state.history.length;
      ctxLabel = state.timeline.originalLabel || 'PGN importado';
      isPlayingNow = !!state.replayTimer;
      canPlay = maxSteps > 0;
      canStepForward = cur < maxSteps;
    } else if (state.review.active && state.review.report) {
      cur = state.viewPly;
      maxSteps = state.history.length;
      ctxLabel = 'Revisão (' + state.review.report.openingInfo.shortName + ')';
      isPlayingNow = !!state.review.autoPlayTimer;
      canPlay = maxSteps > 0;
      canStepForward = cur < maxSteps;
    } else if (state.playback.active) {
      cur = state.viewPly;
      maxSteps = Math.max(state.playback.targetPlies, state.history.length);
      ctxLabel = (op ? op.shortName : 'Demo') + (state.playback.paused ? ' (Pausada)' : ' (Demo)');
      isPlayingNow = !state.playback.paused;
      canPlay = true;
      canStepForward = state.playback.currentIdx < state.playback.targetPlies;
    } else if (op) {
      var activeVarLine = getActiveVariationLine();
      var activeVarInfo = getActiveVariationStepAtFen(state.game.fen());
      var bookNode = state.engine.getBookNode(op.id, state.game.fen());
      var hasNextBook = !!(
        (activeVarInfo && activeVarInfo.step) ||
        (bookNode && !bookNode.isEndOfBook && bookNode.best)
      );
      var varLen = activeVarLine && activeVarLine.steps ? activeVarLine.steps.length : (op.demoPlies || 8);
      maxSteps = activeVarInfo ? Math.max(state.history.length, varLen) : Math.max(state.history.length, op.demoPlies || 8);
      ctxLabel = activeVarLine && state.selectedVariationIdx > 0
        ? getVariationShortLabel(activeVarLine)
        : op.shortName;
      isPlayingNow = !!state.replayTimer;
      canPlay = true;
      canStepForward = state.viewPly < state.history.length || hasNextBook;
    } else {
      cur = state.viewPly;
      maxSteps = state.history.length;
      ctxLabel = maxSteps > 0 ? 'Partida atual' : 'Posição inicial';
      isPlayingNow = !!state.replayTimer;
      canPlay = maxSteps > 0;
      canStepForward = cur < maxSteps;
    }

    dom.transportContextTag.textContent = ctxLabel;
    dom.transportScrubber.max = String(maxSteps);
    dom.transportScrubber.value = String(Math.min(cur, maxSteps));
    dom.transportCounter.textContent = cur + ' / ' + maxSteps;

    dom.btnTransportStart.disabled = cur === 0 && !state.playback.active && !state.replayTimer;
    dom.btnTransportPrev.disabled = cur === 0;
    dom.btnTransportNext.disabled = !canStepForward;
    dom.btnTransportEnd.disabled = !canStepForward && cur >= maxSteps;
    dom.btnTransportPlayPause.disabled = !canPlay && !isPlayingNow;

    dom.transportPlayIcon.innerHTML = uiIcon(isPlayingNow ? 'pause' : 'play', 14);
    dom.transportPlayLabel.textContent = isPlayingNow
      ? 'Pausar'
      : (state.playback.active && state.playback.paused ? 'Seguir' : 'Reproduzir');
    dom.btnTransportPlayPause.classList.toggle('is-paused-state', isPlayingNow);
  }

  function stepDemoOrOpeningForwardOne() {
    if (state.learn.active) {
      var ln = getCurrentLearnLine();
      if (ln && state.learn.stepIdx < ln.steps.length) {
        jumpLearnToStep(state.learn.stepIdx + 1);
      }
      return;
    }

    stopSimpleReplay();
    stopReviewAutoPlay();

    // Se a demo está rodando, pausa e avança 1 passo exato
    if (state.playback.active) {
      if (!state.playback.paused) pausePlayback();
      runNextPlaybackStep(true);
      updateTransportDeck();
      return;
    }

    // Se há lances à frente no histórico, avança normalmente
    if (state.viewPly < state.history.length) {
      loadPositionAtPly(state.viewPly + 1, true);
      return;
    }

    // Se uma abertura está ativa e há próximo lance teórico (priorizando a variação da mini-aba!), avança 1 lance
    if (state.selectedOpeningId) {
      var op = state.engine.getOpening(state.selectedOpeningId);
      var varStepInfo = getActiveVariationStepAtFen(state.game.fen());
      var nextBest = (varStepInfo && varStepInfo.step) ? varStepInfo.step : null;
      if (!nextBest) {
        var node = state.engine.getBookNode(state.selectedOpeningId, state.game.fen());
        if (node && !node.isEndOfBook && node.best) nextBest = node.best;
      }
      if (op && nextBest) {
        var parts = global.ChessUtils.uciToParts(nextBest.uci);
        var mv = commitMove(parts, { isDemo: true, animate: true });
        if (mv) {
          var moveNo = Math.ceil(state.viewPly / 2);
          var lbl = state.viewPly % 2 === 1 ? moveNo + '. ' + nextBest.sanPT : moveNo + '... ' + nextBest.sanPT;
          var varLbl = (varStepInfo && varStepInfo.line && state.selectedVariationIdx > 0)
            ? getVariationShortLabel(varStepInfo.line)
            : op.name;
          setCoachCard({
            status: 'best',
            badge: op.shortName + ' (Passo ' + state.viewPly + ')',
            title: varLbl + ' — ' + lbl,
            message: nextBest.comment || nextBest.reason || 'Lance principal da variação.'
          });
        }
        updateTransportDeck();
        renderActiveOpeningBox();
      }
    }
  }

  function transportStart() {
    stopSimpleReplay();
    stopReviewAutoPlay();
    if (state.learn.active) {
      loadLearnLine(state.learn.lineIdx);
      return;
    }
    if (state.playback.active) {
      stopPlayback(false);
    }
    loadPositionAtPly(0, true);
    if (state.selectedOpeningId) {
      var op = state.engine.getOpening(state.selectedOpeningId);
      setCoachCard({
        status: 'neutral',
        badge: 'Voltou do zero',
        title: op ? op.name + ' — Posição inicial' : 'Posição inicial',
        message: 'Clique em ▶ Reproduzir para assistir à demo ou em ▶ Avançar para ir lance por lance.'
      });
    }
    updateTransportDeck();
  }

  function transportPrev() {
    stopSimpleReplay();
    stopReviewAutoPlay();
    if (state.learn.active) {
      jumpLearnToStep(Math.max(0, state.learn.stepIdx - 1));
      return;
    }
    if (state.playback.active) {
      if (!state.playback.paused) pausePlayback();
      var prevIdx = Math.max(0, state.viewPly - 1);
      state.playback.currentIdx = prevIdx;
      loadPositionAtPly(prevIdx, true);
      updateTransportDeck();
      return;
    }
    if (state.viewPly > 0) {
      loadPositionAtPly(state.viewPly - 1, true);
    }
  }

  function transportPlayPause() {
    if (state.learn.active) return;

    if (state.review.active && state.review.report) {
      toggleReviewAutoPlay();
      updateTransportDeck();
      return;
    }

    if (state.playback.active) {
      togglePausePlayback();
      updateTransportDeck();
      return;
    }

    // Se já está em replay simples da partida, pausa
    if (state.replayTimer) {
      stopSimpleReplay();
      return;
    }

    // Se tem abertura selecionada, inicia ou retoma demo da abertura
    if (state.selectedOpeningId) {
      var op = state.engine.getOpening(state.selectedOpeningId);
      var mainPly = state.engine.getMainLinePlyForFen(op.id, state.game.fen());
      if (mainPly >= 0 && mainPly < op.demoPlies) {
        startOpeningPlayback(op.id, false, mainPly);
      } else {
        startOpeningPlayback(op.id, true, 0);
      }
      updateTransportDeck();
      return;
    }

    // Caso contrário, reproduz os lances da partida atual do ponto atual (ou do zero se no fim)
    if (state.history.length > 0) {
      if (state.viewPly >= state.history.length) {
        loadPositionAtPly(0, false);
      }
      function replayStep() {
        if (state.viewPly >= state.history.length) {
          stopSimpleReplay();
          return;
        }
        loadPositionAtPly(state.viewPly + 1, true);
        state.replayTimer = setTimeout(replayStep, state.playback.speedMs);
        updateTransportDeck();
      }
      state.replayTimer = setTimeout(replayStep, 220);
      updateTransportDeck();
    }
  }

  function transportEnd() {
    stopSimpleReplay();
    stopReviewAutoPlay();
    if (state.learn.active) {
      var ln = getCurrentLearnLine();
      if (ln) jumpLearnToStep(ln.steps.length);
      return;
    }
    if (state.playback.active) {
      var opPb = state.engine.getOpening(state.playback.openingId);
      var target = state.playback.targetPlies;
      stopPlayback(false);
      if (opPb) {
        loadOpeningToExactPly(opPb, target);
      }
      return;
    }
    if (state.viewPly < state.history.length) {
      loadPositionAtPly(state.history.length, true);
      return;
    }
    if (state.selectedOpeningId) {
      var op = state.engine.getOpening(state.selectedOpeningId);
      if (op) loadOpeningToExactPly(op, op.uci.length);
    }
  }

  function loadOpeningToExactPly(op, targetPly) {
    var clamped = Math.max(0, Math.min(targetPly, op.uci.length));
    state.customStartFen = null;
    state.game = new global.Chess();
    state.history = [];
    for (var i = 0; i < clamped; i++) {
      var parts = global.ChessUtils.uciToParts(op.uci[i]);
      var mv = parts ? state.game.move(parts) : null;
      if (!mv) break;
      state.history.push({
        from: mv.from,
        to: mv.to,
        san: mv.san,
        sanPT: global.ChessUtils.formatSanPT(mv.san),
        promotion: mv.promotion || null,
        flags: mv.flags,
        piece: mv.piece,
        captured: mv.captured || null,
        color: mv.color,
        fenAfter: state.game.fen()
      });
    }
    state.viewPly = state.history.length;
    state.redoStack = [];
    state.board.position(state.game.fen(), true);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
    updateAnalysisAndArrows();

    if (clamped > 0 && op.steps && op.steps[clamped - 1]) {
      var st = op.steps[clamped - 1];
      setCoachCard({
        status: 'best',
        badge: op.shortName + ' (Lance ' + Math.ceil(clamped / 2) + ')',
        title: op.name + ' — ' + global.ChessUtils.formatSanPT(st.san),
        message: st.comment
      });
    }
  }

  function transportScrubTo(targetVal) {
    stopSimpleReplay();
    stopReviewAutoPlay();
    if (state.learn.active) {
      jumpLearnToStep(targetVal);
      return;
    }
    if (state.playback.active) {
      stopPlayback(false);
    }
    if (targetVal <= state.history.length) {
      loadPositionAtPly(targetVal, false);
    } else if (state.selectedOpeningId) {
      var op = state.engine.getOpening(state.selectedOpeningId);
      if (op) loadOpeningToExactPly(op, targetVal);
    }
  }

  function setGlobalPlaybackSpeed(ms) {
    state.playback.speedMs = ms || 680;
    var btns = document.querySelectorAll('[data-tspeed]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-active', parseInt(btns[i].getAttribute('data-tspeed'), 10) === state.playback.speedMs);
    }
    var cardBtns = document.querySelectorAll('[data-speed]');
    for (var j = 0; j < cardBtns.length; j++) {
      cardBtns[j].classList.toggle('is-active', parseInt(cardBtns[j].getAttribute('data-speed'), 10) === state.playback.speedMs);
    }
    syncMatchHudUI();
  }

  // --- Cartão do Coach ---
  function setCoachCard(opts) {
    var status = opts.status || 'neutral';
    dom.coachCard.className = 'coach-card coach-card--' + status;
    dom.coachBadge.textContent = opts.badge || 'Orientação';
    dom.coachTitle.textContent = opts.title || '';
    dom.coachMessage.textContent = opts.message || '';

    // Suporte ao modo "Ao tocar" (Notas do Coach -> 'tap'): mantém tela super limpa e revela ao clicar!
    var hideUntilTap =
      state.prefs.coachNotes === 'tap' &&
      !state.review.active &&
      status !== 'deviation' &&
      status !== 'brilliant' &&
      !!opts.message;
    dom.coachMessage.hidden = hideUntilTap;
    if (dom.btnCoachRevealNote) {
      dom.btnCoachRevealNote.hidden = !hideUntilTap;
    }

    if (opts.detectedTag) {
      dom.detectedOpeningTag.textContent = opts.detectedTag;
      dom.detectedOpeningTag.hidden = false;
    } else if (!state.review.active) {
      dom.detectedOpeningTag.hidden = true;
    }

    var showDeviationActions =
      !state.review.active &&
      status === 'deviation' &&
      !!opts.expectedMove &&
      !state.playback.active;
    dom.coachActions.hidden = !showDeviationActions;

    var bannerOpts = {
      status: status,
      badge: opts.badge || 'Orientação',
      title: opts.title || '',
      message: opts.message || '',
      showDeviationActions: showDeviationActions
    };
    if (typeof opts.bestPillText === 'string') {
      bannerOpts.bestPillText = opts.bestPillText;
    }
    syncMobileLiveBanner(bannerOpts);
  }

  // --- Painel de Melhores Lances + Setas SVG (modo Estudo normal e Partida vs IA) ---
  function updateAnalysisAndArrowsNow() {
    if (state.review.active || state.learn.active || state.course.active || state.puzzle.active || state.botSetup.open) return;
    var fen = state.game.fen();
    var isVsBotMode = state.mode === 'bot-w' || state.mode === 'bot-b';
    var recognized = state.engine.identifyPosition(fen, state.selectedOpeningId);

    if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;

    if (recognized) {
      dom.detectedOpeningTag.textContent = recognized.eco + ' • ' + recognized.name;
      dom.detectedOpeningTag.hidden = false;
    } else {
      dom.detectedOpeningTag.hidden = true;
    }

    // Modo "Nenhum" contra a IA: sem setas e sem classificação/sugestões!
    if (isVsBotMode && state.botFeedbackMode === 'none') {
      state.arrows.setSuggestions([]);
      if (state.prefs.evalBar) updateEvalBar(state.engine.evaluateStatic(fen));
      dom.suggestionsSourceTag.textContent = 'Nenhum';
      dom.suggestionsSourceTag.className = 'source-pill';
      renderRareMoveAdvanceWarning(null);
      updateMobileLiveBestPill('');
      dom.suggestionsList.innerHTML = '<div class="suggestions-empty">Modo <strong>Nenhum</strong> ativo nesta partida: sem setas e sem classificação de lances.</div>';
      return;
    }

    // Modo "Classificação do lance" contra a IA: SEM setas antes do lance! Apenas pré-aquece o cache para classificar instantaneamente após você jogar.
    if (isVsBotMode && state.botFeedbackMode === 'badge') {
      state.arrows.setSuggestions([]);
      if (!global.ChessUtils.isGameOver(state.game)) {
        state.engine.getRecommendations(fen, state.selectedOpeningId);
      }
      if (state.prefs.evalBar) updateEvalBar(state.engine.evaluateStatic(fen));
      dom.suggestionsSourceTag.textContent = 'Classificação do lance';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--theory';
      renderRareMoveAdvanceWarning(null);
      updateMobileLiveBestPill('');
      dom.suggestionsList.innerHTML = '<div class="suggestions-empty">Modo <strong>Classificação do lance</strong> ativo: faça sua jogada para ver o ícone redondo (melhor, ótimo, aceitável, brilhante ou erro) em cima da peça movida.</div>';
      return;
    }

    if (state.playback.active && !state.playback.paused) {
      state.arrows.setSuggestions([]);
      renderRareMoveAdvanceWarning(null);
      syncArrowBiasUI(false);
      if (state.prefs.evalBar) updateEvalBar(state.engine.evaluateStatic(fen));
      return;
    }

    // No Modo Trancado de abertura, exibe APENAS a seta dourada da melhor jogada do caminho guiado!
    var lockedStepNow = getLockedExpectedUserStep();
    if (lockedStepNow) {
      var lockedSugg = [{
        uci: lockedStepNow.uci,
        from: lockedStepNow.from,
        to: lockedStepNow.to,
        san: lockedStepNow.san,
        sanPT: lockedStepNow.sanPT,
        tier: 'best',
        reason: lockedStepNow.actionText + ' — ' + lockedStepNow.comment,
        source: 'theory'
      }];
      state.arrows.setEnabled(true);
      state.arrows.setSuggestions(lockedSugg);
      if (state.prefs.evalBar) updateEvalBar(state.engine.evaluateStatic(fen));
      dom.suggestionsSourceTag.textContent = 'Modo Trancado • Caminho Guiado';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--theory';
      syncArrowBiasUI(false);
      renderRareMoveAdvanceWarning(null);
      renderSuggestionCards(lockedSugg);
      return;
    }

    // MODO PARCIAL (na vez do adversário): muda o sentido das setas para mostrar os lances
    // POSSÍVEIS/REAIS, IMPRECISOS e RUINS que um oponente do seu Elo pode fazer — e como punir!
    if (isPartialOpponentViewActive()) {
      var partialRes = state.engine.getOpponentPartialMoves(fen, { userElo: state.userElo });
      syncArrowBiasUI(true);
      renderRareMoveAdvanceWarning(null);

      if (isVsBotMode && state.botFeedbackMode === 'arrows') {
        state.arrows.setEnabled(true);
        state.arrows.setSuggestions(partialRes.suggestions);
      } else if (state.prefs.arrowsMode === 'always') {
        state.arrows.setSuggestions(partialRes.suggestions);
      } else {
        state.arrows.setSuggestions([]);
      }

      if (state.prefs.evalBar) {
        var pEvalCp = (partialRes.suggestions && partialRes.suggestions.length && typeof partialRes.suggestions[0].evalCp === 'number')
          ? partialRes.suggestions[0].evalCp
          : state.engine.evaluateStatic(fen);
        updateEvalBar(pEvalCp);
      }

      if (partialRes.gameOver) {
        dom.suggestionsSourceTag.textContent = 'Partida encerrada';
        dom.suggestionsSourceTag.className = 'source-pill';
        dom.suggestionsList.innerHTML = '<div class="suggestions-empty">A partida foi encerrada. Clique em Reiniciar ou escolha outra abertura.</div>';
        return;
      }

      dom.suggestionsSourceTag.textContent = 'Parcial • Vez do Oponente (' + partialRes.eloBandLabel + ')';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--partial';
      if (!partialRes.suggestions.length) {
        dom.suggestionsList.innerHTML = '<div class="suggestions-empty">Nenhuma sugestão parcial disponível para esta posição.</div>';
        return;
      }
      renderSuggestionCards(partialRes.suggestions);
      return;
    }

    syncArrowBiasUI(false);
    var rec = getVariationAwareRecommendations(fen);

    // Contra a IA com modo "Setas", sempre exibe setas sobre o tabuleiro; no estudo normal respeita Configurações!
    if (isVsBotMode && state.botFeedbackMode === 'arrows') {
      state.arrows.setEnabled(true);
      state.arrows.setSuggestions(rec.suggestions);
    } else if (state.prefs.arrowsMode === 'always') {
      state.arrows.setSuggestions(rec.suggestions);
    } else if (state.prefs.arrowsMode === 'notes') {
      state.arrows.setSuggestions(rec.forcedMate ? [rec.suggestions[0]] : []);
    } else {
      state.arrows.setSuggestions([]);
    }

    // Atualiza barra de avaliação global em Estudo e vs IA
    if (state.prefs.evalBar) {
      var evalCp = (rec.suggestions && rec.suggestions.length && typeof rec.suggestions[0].evalCp === 'number')
        ? rec.suggestions[0].evalCp
        : state.engine.evaluateStatic(fen);
      updateEvalBar(evalCp);
    }

    var topMobileSugg = (rec.suggestions && rec.suggestions.length) ? rec.suggestions[0] : null;
    if (topMobileSugg && (topMobileSugg.sanPT || topMobileSugg.san)) {
      var pillPrefix = topMobileSugg.tier === 'book' ? 'Livro: ' : (topMobileSugg.tier === 'brilliant' ? 'Brilhante: ' : 'Melhor: ');
      updateMobileLiveBestPill(pillPrefix + (topMobileSugg.sanPT || topMobileSugg.san));
    } else {
      updateMobileLiveBestPill('');
    }

    if (rec.gameOver) {
      dom.suggestionsSourceTag.textContent = 'Partida encerrada';
      dom.suggestionsSourceTag.className = 'source-pill';
    } else if (rec.forcedMate) {
      dom.suggestionsSourceTag.textContent = 'Mate em ' + rec.forcedMate.mateIn;
      dom.suggestionsSourceTag.className = 'source-pill source-pill--theory';
    } else if (rec.inBook || rec.inTheory) {
      dom.suggestionsSourceTag.textContent = rec.outsideSelectedOpening
        ? ('Fora da linha • Livro' + (rec.eco ? ' (' + rec.eco + ')' : ''))
        : ('Livro de Aberturas' + (rec.eco ? ' • ' + rec.eco : ''));
      dom.suggestionsSourceTag.className = 'source-pill source-pill--book';
    } else if (rec.suggestions && rec.suggestions[0] && rec.suggestions[0].isForced) {
      dom.suggestionsSourceTag.textContent = 'Jogada Forçada • Única Saída';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--forced';
    } else if (rec.reachedEndOfBook) {
      var eloRefEnd = (rec.suggestions && rec.suggestions[0] && rec.suggestions[0].eloBandLabel) || (state.userElo + ' Elo');
      dom.suggestionsSourceTag.textContent = 'Fim da linha • Base ' + eloRefEnd;
      dom.suggestionsSourceTag.className = 'source-pill source-pill--engine';
    } else {
      var eloRef = (rec.suggestions && rec.suggestions[0] && rec.suggestions[0].eloBandLabel) || (state.userElo + ' Elo');
      dom.suggestionsSourceTag.textContent = state.selectedOpeningId
        ? 'Fora da teoria • Base ' + eloRef
        : 'Humana Forte • Base ' + eloRef;
      dom.suggestionsSourceTag.className = 'source-pill source-pill--engine';
    }

    if (rec.gameOver) {
      renderRareMoveAdvanceWarning(null);
      dom.suggestionsList.innerHTML = '<div class="suggestions-empty">A partida foi encerrada. Clique em Reiniciar ou escolha outra abertura.</div>';
      return;
    }

    if (!rec.suggestions.length) {
      renderRareMoveAdvanceWarning(null);
      dom.suggestionsList.innerHTML = '<div class="suggestions-empty">Nenhuma sugestão disponível para esta posição.</div>';
      return;
    }

    renderRareMoveAdvanceWarning(rec.advanceWarning || null);
    renderSuggestionCards(rec.suggestions);
  }

  function scheduleAnalysisAndArrows(delayMs) {
    if (state.review.active || state.learn.active || state.course.active || state.puzzle.active || state.botSetup.open) return;
    if (state.playback.active && !state.playback.paused) {
      state.arrows.setSuggestions([]);
      return;
    }

    var isVsBotMode = state.mode === 'bot-w' || state.mode === 'bot-b';
    if (isVsBotMode && state.botFeedbackMode === 'none') {
      cancelPendingAnalysis();
      updateAnalysisAndArrowsNow();
      return;
    }

    var fen = state.game.fen();
    // Caminho instantâneo (0ms): se a posição está no livro de aberturas (selecionado ou global) ou no cache do motor!
    var bookNode = state.selectedOpeningId ? state.engine.getBookNode(state.selectedOpeningId, fen) : null;
    var hasInstantBook = !!(bookNode && !bookNode.isEndOfBook && bookNode.best) ||
      (!state.selectedOpeningId && typeof state.engine.isBookPosition === 'function' && state.engine.isBookPosition(fen));
    var hasInstantCache = !!(state.engine._getCachedAnalysis && state.engine._getCachedAnalysis(fen) && state.engine._getCachedAnalysis(fen).refined);

    cancelPendingAnalysis();
    if (hasInstantBook || hasInstantCache || global.ChessUtils.isGameOver(state.game)) {
      updateAnalysisAndArrowsNow();
      return;
    }

    // Caminho assíncrono (não trava o arrastar/soltar nem animações!)
    var targetFen = fen;
    dom.suggestionsSourceTag.textContent = isVsBotMode && state.botFeedbackMode === 'badge'
      ? 'Classificação do lance'
      : 'Analisando...';
    dom.suggestionsSourceTag.className = 'source-pill source-pill--engine';

    scheduleAfterPaint(function () {
      if (state.review.active || state.learn.active || state.course.active || state.puzzle.active || state.botSetup.open) return;
      if (state.game.fen() !== targetFen) return;
      updateAnalysisAndArrowsNow();
    }, typeof delayMs === 'number' ? delayMs : 20);
  }

  // Mantém alias compatível em todos os pontos de chamada
  function updateAnalysisAndArrows() {
    scheduleAnalysisAndArrows(20);
  }

  function getActiveUserSideColor() {
    if (state.mode === 'bot-w') return 'w';
    if (state.mode === 'bot-b') return 'b';
    return state.userSide || (state.orientation === 'black' ? 'b' : 'w');
  }

  function isPartialOpponentViewActive() {
    if (state.prefs.arrowBias !== 'partial') return false;
    if (state.review.active || state.learn.active || state.course.active || state.puzzle.active || state.botSetup.open) return false;
    if (!state.game || global.ChessUtils.isGameOver(state.game)) return false;
    return state.game.turn() !== getActiveUserSideColor();
  }

  function syncArrowBiasUI(showingPartialNow) {
    var isPartialPref = state.prefs.arrowBias === 'partial';
    if (dom.btnBiasImpartial) {
      dom.btnBiasImpartial.classList.toggle('is-active', !isPartialPref);
      dom.btnBiasImpartial.setAttribute('aria-pressed', String(!isPartialPref));
    }
    if (dom.btnBiasPartial) {
      dom.btnBiasPartial.classList.toggle('is-active', isPartialPref);
      dom.btnBiasPartial.setAttribute('aria-pressed', String(isPartialPref));
    }
    if (dom.arrowBiasHint) {
      if (!isPartialPref) {
        dom.arrowBiasHint.textContent = 'Imparcial: melhores jogadas para os dois lados.';
      } else if (showingPartialNow) {
        dom.arrowBiasHint.textContent = 'Parcial ativo agora: mostra lances reais, imprecisos e ruins do oponente.';
      } else {
        dom.arrowBiasHint.textContent = 'Parcial: muda automaticamente quando for a vez do oponente.';
      }
    }
    if (dom.arrowLegendStandard) dom.arrowLegendStandard.hidden = !!showingPartialNow;
    if (dom.arrowLegendPartial) dom.arrowLegendPartial.hidden = !showingPartialNow;
    syncMatchHudUI();
  }

  function setArrowBiasMode(mode) {
    var next = mode === 'partial' ? 'partial' : 'impartial';
    if (state.prefs.arrowBias === next) return;
    state.prefs.arrowBias = next;
    savePrefs();
    syncArrowBiasUI(isPartialOpponentViewActive());
    showToast(
      next === 'partial'
        ? 'Modo Parcial ativado: na vez do adversário mostra lances reais, imprecisos e ruins + punição.'
        : 'Modo Imparcial ativado: mostra sempre as melhores jogadas para os dois lados.'
    );
    if (!state.review.active && !state.learn.active && !state.course.active && !state.puzzle.active) {
      updateAnalysisAndArrowsNow();
    }
  }

  function renderRareMoveAdvanceWarning(warn) {
    if (!dom.rareMoveWarningBanner) return;
    if (!warn || !warn.primaryRare) {
      dom.rareMoveWarningBanner.hidden = true;
      dom.rareMoveWarningBanner.innerHTML = '';
      return;
    }

    var botMv = warn.primaryRare;
    var humanMv = warn.humanAlt;
    var eloLblW = warn.eloBandLabel || (botMv.eloBandLabel) || (state.userElo + ' Elo');
    var eyebrowText = botMv.rarityLevel === 'extreme'
      ? ('Aviso • Jogada de Motor (Quase impossível no nível ' + eloLblW + ')')
      : ('Aviso • Jogada de Motor (Muito rara no nível ' + eloLblW + ')');

    var altPillHtml = '';
    if (humanMv && humanMv.uci !== botMv.uci) {
      altPillHtml =
        '<div class="rare-move-banner__alt">' +
          '<span class="rare-move-banner__alt-lbl">' + uiIcon('users', 12) + ' Prioridade #1 (Humana forte):</span>' +
          '<button type="button" class="rare-move-banner__alt-btn" data-uci="' + escapeHtml(humanMv.uci) + '" title="Clique para jogar a melhor jogada humana forte ou passe o mouse para destacar a seta dourada">' +
            '<strong>' + escapeHtml(humanMv.sanPT) + '</strong>' +
            '<span>' + escapeHtml(humanMv.from + ' → ' + humanMv.to) + '</span>' +
          '</button>' +
        '</div>';
    }

    dom.rareMoveWarningBanner.hidden = false;
    dom.rareMoveWarningBanner.innerHTML =
      '<div class="rare-move-banner__top">' +
        '<span class="rare-move-banner__eyebrow">' + uiIcon('cpu', 12) + ' ' + escapeHtml(eyebrowText) + '</span>' +
        '<button type="button" class="rare-move-banner__rare-pill" data-uci="' + escapeHtml(botMv.uci) + '" title="Seta roxa tracejada no tabuleiro (referência exclusiva de Bot)">' +
          'Bot: ' + escapeHtml(botMv.sanPT) + ' (' + escapeHtml(botMv.from + '→' + botMv.to) + ')' +
        '</button>' +
      '</div>' +
      '<p class="rare-move-banner__desc">' + escapeHtml(warn.detail) + '</p>' +
      altPillHtml;
  }

  function getLiveCapsRecordsForSide(sideColor, maxPlyExclusive) {
    var records = [];
    var limit = typeof maxPlyExclusive === 'number'
      ? Math.max(0, Math.min(maxPlyExclusive, state.history.length))
      : Math.min(state.viewPly, state.history.length);
    var hasCaps = !!(global.GameReviewer && typeof global.GameReviewer.computeMoveAccuracy === 'function');

    for (var i = 0; i < limit; i++) {
      var rec = state.history[i];
      if (!rec || rec.color !== sideColor) continue;
      var isBookRec = rec.classification === 'book' || !!rec._isBook;
      var isForcedRec = rec.classification === 'forced' || !!rec._isForced;
      var moveAcc = null;
      if (typeof rec.moveAccuracy === 'number') {
        moveAcc = rec.moveAccuracy;
      } else {
        var loss = typeof rec.cpLoss === 'number' ? rec.cpLoss : cpLossFallbackFromClass(rec.classification);
        if (loss === null) continue;
        moveAcc = hasCaps
          ? global.GameReviewer.computeMoveAccuracy(0, -Math.max(0, Math.min(650, loss)), {
              isBook: isBookRec,
              isForced: isForcedRec
            }).accuracy
          : Math.max(0, Math.min(100, 100 - loss * 0.25));
      }
      records.push({
        accuracy: moveAcc,
        winBefore: typeof rec.winBefore === 'number' ? rec.winBefore : 50,
        isBook: isBookRec,
        isForced: isForcedRec
      });
    }
    return records;
  }

  function projectSuggestionAccuracyImpact(s, list) {
    if (!s || !global.GameReviewer || typeof global.GameReviewer.computeCaps2Accuracy !== 'function') {
      return null;
    }

    // Na Revisão de Partida, usa os valores exatos pré-calculados da partida se fornecidos
    if (typeof s.reviewAccDelta === 'number') {
      return {
        moveAcc: typeof s.moveAccuracy === 'number' ? s.moveAccuracy : 100,
        beforeAcc: typeof s.reviewAccBefore === 'number' ? s.reviewAccBefore : null,
        afterAcc: typeof s.reviewAccAfter === 'number' ? s.reviewAccAfter : null,
        delta: s.reviewAccDelta,
        hasHistory: typeof s.reviewAccBefore === 'number',
        isReviewGain: !!s.isReviewGain
      };
    }

    var sideColor = state.game ? state.game.turn() : 'w';
    var baseRecs = getLiveCapsRecordsForSide(sideColor);
    var isBook = s.tier === 'book' || !!s.isBook || s.source === 'book';
    var isForced = s.tier === 'forced' || !!s.isForced;

    var moveAcc;
    if (typeof s.moveAccuracy === 'number') {
      moveAcc = s.moveAccuracy;
    } else if (isBook || isForced || s.tier === 'brilliant' || s.tier === 'best' || s.tier === 'great') {
      moveAcc = 100;
    } else if (typeof s.scoreForMover === 'number') {
      var refBest = typeof s.bestScoreMover === 'number'
        ? s.bestScoreMover
        : (list && list[0] && typeof list[0].scoreForMover === 'number' ? list[0].scoreForMover : s.scoreForMover);
      moveAcc = global.GameReviewer.computeMoveAccuracy(refBest, s.scoreForMover, {
        isTopEngine: s.scoreForMover >= refBest - 5
      }).accuracy;
    } else {
      var fallbackLoss = typeof s.diffCp === 'number' ? s.diffCp : (cpLossFallbackFromClass(s.tier) || 0);
      moveAcc = global.GameReviewer.computeMoveAccuracy(0, -Math.max(0, fallbackLoss), {}).accuracy;
    }

    var winBef = typeof s.winBefore === 'number' ? s.winBefore : 50;
    var beforeAcc = baseRecs.length ? global.GameReviewer.computeCaps2Accuracy(baseRecs) : null;
    var nextRecs = baseRecs.concat([{
      accuracy: moveAcc,
      winBefore: winBef,
      isBook: isBook,
      isForced: isForced
    }]);
    var afterAcc = global.GameReviewer.computeCaps2Accuracy(nextRecs);
    var delta = beforeAcc !== null
      ? Number((afterAcc - beforeAcc).toFixed(1))
      : Number((moveAcc - 100).toFixed(1));

    return {
      moveAcc: Number(moveAcc.toFixed(1)),
      beforeAcc: beforeAcc,
      afterAcc: afterAcc,
      delta: delta,
      hasHistory: beforeAcc !== null,
      isReviewGain: false
    };
  }

  function buildAccImpactStripHtml(impact, isOpponentView) {
    if (!impact) return '';
    var d = impact.delta;
    var toneCls = d > 0.05 ? 'is-gain' : (d < -0.05 ? 'is-loss' : 'is-flat');
    var sign = d > 0.05 ? '+' : (d < -0.05 ? '' : '+');
    var deltaTxt = sign + d.toFixed(1) + '%';
    var whoPrefix = isOpponentView ? 'Precisão do oponente: ' : 'Precisão: ';
    var headline;
    var detail;

    if (impact.isReviewGain) {
      headline = '+' + Math.abs(d).toFixed(1) + '% de precisão';
      detail = (impact.afterAcc !== null && impact.beforeAcc !== null)
        ? ('ficaria em ' + formatAccPct(impact.afterAcc) + ' em vez de ' + formatAccPct(impact.beforeAcc))
        : 'precisão preservada nesta jogada';
      toneCls = d > 0.05 ? 'is-gain' : 'is-flat';
    } else if (impact.hasHistory) {
      headline = whoPrefix + deltaTxt;
      if (Math.abs(d) <= 0.05) {
        detail = 'mantém ' + formatAccPct(impact.afterAcc) + ' • lance ' + formatAccPct(impact.moveAcc);
      } else {
        detail = formatAccPct(impact.beforeAcc) + ' → ' + formatAccPct(impact.afterAcc) + ' • lance ' + formatAccPct(impact.moveAcc);
      }
    } else {
      headline = whoPrefix + formatAccPct(impact.moveAcc) + ' (' + deltaTxt + ')';
      detail = impact.moveAcc >= 99.9
        ? 'inicia a partida com precisão máxima'
        : 'perde ' + (100 - impact.moveAcc).toFixed(1) + '% já neste lance';
    }

    return (
      '<div class="acc-impact-strip ' + toneCls + '">' +
        '<span class="acc-impact-strip__delta">' + escapeHtml(headline) + '</span>' +
        '<span class="acc-impact-strip__detail">' + escapeHtml(detail) + '</span>' +
      '</div>'
    );
  }

  function renderSuggestionCards(list) {
    var tierLabel = {
      book: 'Lance de Livro',
      best: 'Melhor humana',
      great: 'Grande Jogada !',
      good: 'Jogada ótima',
      acceptable: 'Aceitável',
      brilliant: 'Brilhante !!',
      forced: 'Forçada • Única saída',
      bot: 'Jogada de Motor',
      opp_likely: 'Possível / Real',
      opp_inaccuracy: 'Impreciso',
      opp_bad: 'Ruim (Erro)'
    };

    var renderedBotDivider = false;
    var renderedBookVarDivider = false;
    var hasPrimaryBookInList = list.some(function (x) {
      return (x.tier === 'book' || !!x.isBook || x.source === 'book') && x.bookRole === 'main';
    });
    var cards = list.map(function (s, sIdx) {
      var evalPill = typeof s.evalCp === 'number'
        ? '<span class="eval-chip">' + escapeHtml(global.GameReviewer.formatEvalLabel(s.evalCp)) + '</span>'
        : '';
      var isPartialOpp = !!s.isOpponentPartial || s.tier === 'opp_likely' || s.tier === 'opp_inaccuracy' || s.tier === 'opp_bad';
      var isBot = !isPartialOpp && (s.tier === 'bot' || !!s.isBotMove || !!(s.isRareForHumans || s.isComputerOnly));
      var isForced = s.tier === 'forced' || !!s.isForced;
      var isBook = !isPartialOpp && !isBot && !isForced && (s.tier === 'book' || !!s.isBook || s.source === 'book');
      var isBookMain = isBook && s.bookRole === 'main';
      var isBookVar = isBook && !isBookMain;
      var isBrilliant = !isPartialOpp && !isBot && !isForced && !isBook && (s.tier === 'brilliant' || !!s.isBrilliant);
      var isGreat = !isPartialOpp && !isBot && !isForced && !isBook && !isBrilliant && (s.tier === 'great' || !!s.isGreat);

      var dividerHtml = '';
      if (isBookVar && hasPrimaryBookInList && !renderedBookVarDivider && sIdx > 0) {
        renderedBookVarDivider = true;
        dividerHtml =
          '<div class="suggestions-book-divider" aria-hidden="true">' +
            uiIcon('bookOpen', 11) + ' <span>Outras variações de livro (também Livro)</span>' +
          '</div>';
      } else if (isBot && !renderedBotDivider && sIdx > 0) {
        renderedBotDivider = true;
        var divElo = s.eloBandLabel || (state.userElo + ' Elo');
        dividerHtml =
          '<div class="suggestions-motor-divider" aria-hidden="true">' +
            uiIcon('cpu', 11) + ' <span>Referência de Motor (não priorizada • rara em ' + escapeHtml(divElo) + ')</span>' +
          '</div>';
      }

      var bookVarShort = s.lineShortLabel || (s.variationName ? String(s.variationName).replace(/\s*\([^)]{14,}\)\s*$/g, '').trim() : '');
      var bookTag = '';
      if (isBookMain) {
        var mainTagText = s.isMainLine === false && bookVarShort
          ? ('Livro • ' + bookVarShort)
          : 'Livro • Linha Principal';
        bookTag =
          '<span class="book-tag book-tag--main">' +
            uiIcon('bookOpen', 11) + ' ' + escapeHtml(mainTagText) +
          '</span>';
      } else if (isBookVar) {
        var varTagText = s.isMainLine
          ? 'Livro • Linha Principal'
          : (bookVarShort ? ('Livro • ' + bookVarShort) : 'Livro • Variante');
        bookTag =
          '<span class="book-tag book-tag--var">' +
            uiIcon('bookOpen', 11) + ' ' + escapeHtml(varTagText) +
          '</span>';
      }
      var brilliantTag = isBrilliant
        ? '<span class="brilliant-tag">!! Brilhante Humana</span>'
        : '';
      var greatTag = isGreat
        ? '<span class="great-tag">! Grande Jogada</span>'
        : '';
      var botTagElo = s.eloBandLabel || (state.userElo + ' Elo');
      var compTag = isBot
        ? '<span class="computer-tag computer-tag--bot">' +
            uiIcon('cpu', 11) + ' ' +
            (s.rarityLevel === 'extreme' ? ('Motor • Quase impossível (' + escapeHtml(botTagElo) + ')') : ('Motor • Rara p/ ' + escapeHtml(botTagElo))) +
          '</span>'
        : '';
      var forcedTag = isForced
        ? '<span class="forced-tag">' +
            uiIcon('shield', 11) + ' Sem escape • Obrigatória' +
          '</span>'
        : '';
      var oppPartialTag = '';
      if (isPartialOpp && !isForced) {
        if (s.tier === 'opp_bad') {
          oppPartialTag = '<span class="opp-tag opp-tag--bad">' + uiIcon('alert', 11) + ' Erro do Oponente</span>';
        } else if (s.tier === 'opp_inaccuracy') {
          oppPartialTag = '<span class="opp-tag opp-tag--inaccuracy">' + uiIcon('alert', 11) + ' Imprecisão Comum</span>';
        } else {
          oppPartialTag = '<span class="opp-tag opp-tag--likely">' + uiIcon('users', 11) + ' Provável no seu Elo</span>';
        }
      }
      var humanTag = '';
      if (!isBook && !isBrilliant && !isGreat && !isBot && !isForced && !isPartialOpp && s.isHumanAlternative) {
        humanTag =
          '<span class="human-alt-tag">' +
            uiIcon('users', 11) + ' Prioridade Humana Forte' +
          '</span>';
      } else if (!isBook && !isBrilliant && !isGreat && !isBot && !isForced && !isPartialOpp && s.isMostHuman && s.source !== 'theory' && s.source !== 'book') {
        humanTag =
          '<span class="human-common-tag">' +
            uiIcon('users', 11) + ' Humana Forte' +
          '</span>';
      }

      var accImpactObj = projectSuggestionAccuracyImpact(s, list);
      var accImpactHtml = buildAccImpactStripHtml(accImpactObj, isPartialOpp);

      var forecastHtml = (s.humanForecastSanPT && s.humanForecastSanPT.length >= 2)
        ? '<div class="human-forecast-strip">' +
            '<span class="human-forecast-strip__lbl">' + uiIcon('compass', 11) + ' Previsão humana forte:</span>' +
            '<code class="human-forecast-strip__line">' + escapeHtml(s.humanForecastSanPT.join(' → ')) + '</code>' +
          '</div>'
        : '';

      var punishHtml = (isPartialOpp && s.punishSanPT)
        ? '<div class="opp-punish-strip opp-punish-strip--' + escapeHtml(s.oppCategory || 'likely') + '">' +
            '<span class="opp-punish-strip__lbl">' + uiIcon('target', 11) + ' ' +
              (s.punishIsMate ? 'Mate imediato:' : (s.tier === 'opp_likely' ? 'Sua melhor resposta:' : 'Como punir:')) +
            '</span>' +
            '<code class="opp-punish-strip__move">' + escapeHtml(s.punishSanPT) + (s.punishCoords ? ' (' + escapeHtml(s.punishCoords) + ')' : '') + '</code>' +
          '</div>'
        : '';

      var cardTierCls = isBot ? 'bot' : (isForced ? 'forced' : (isBook ? 'book' : (isBrilliant ? 'brilliant' : (isGreat ? 'great' : s.tier))));
      var cardExtraCls = isBot
        ? ' suggestion-card--bot'
        : (isForced
            ? ' suggestion-card--forced'
            : (isBookMain
                ? ' suggestion-card--book suggestion-card--book-main'
                : (isBookVar
                    ? ' suggestion-card--book suggestion-card--book-var'
                    : (isBrilliant
                        ? ' suggestion-card--brilliant'
                        : (isGreat
                            ? ' suggestion-card--great'
                            : (isPartialOpp
                                ? (' suggestion-card--' + s.tier.replace('_', '-'))
                                : (s.isHumanAlternative ? ' suggestion-card--human-alt' : '')))))));
      var shownTierLbl = isBook
        ? ''
        : ((s.tier === 'best' && s.source === 'theory')
            ? 'Melhor (Teoria)'
            : (tierLabel[cardTierCls] || 'Sugestão'));
      var iconGlyph = isBook
        ? uiIcon('bookOpen', 14)
        : (isBrilliant ? '!!' : (isGreat ? '!' : '↗'));

      return (
        dividerHtml +
        '<button type="button" class="suggestion-card suggestion-card--' + cardTierCls + cardExtraCls + '" data-uci="' + escapeHtml(s.uci) + '">' +
          '<span class="suggestion-card__arrow-icon" aria-hidden="true">' + iconGlyph + '</span>' +
          '<div class="suggestion-card__body">' +
            '<div class="suggestion-card__head">' +
              '<span class="suggestion-card__san">' + escapeHtml(s.sanPT) + '</span>' +
              '<span class="suggestion-card__coords">' + escapeHtml(s.from + ' → ' + s.to) + '</span>' +
              evalPill +
              bookTag +
              brilliantTag +
              greatTag +
              forcedTag +
              oppPartialTag +
              compTag +
              humanTag +
              (shownTierLbl ? '<span class="suggestion-card__tier">' + shownTierLbl + '</span>' : '') +
            '</div>' +
            '<p class="suggestion-card__reason">' + escapeHtml(s.reason) + '</p>' +
            accImpactHtml +
            forecastHtml +
            punishHtml +
          '</div>' +
        '</button>'
      );
    });

    dom.suggestionsList.innerHTML = cards.join('');
  }

  // --- Execução de lance ---
  function playMoveSound(moveObj, isDeviation, isBrilliant) {
    if (global.ChessUtils.isGameOver(state.game)) {
      SoundFX.gameOver();
    } else if (isBrilliant) {
      SoundFX.brilliant();
    } else if (isDeviation) {
      SoundFX.error();
    } else if (global.ChessUtils.isCheck(state.game)) {
      SoundFX.check();
    } else if (moveObj.flags && (moveObj.flags.indexOf('k') !== -1 || moveObj.flags.indexOf('q') !== -1)) {
      SoundFX.castle();
    } else if (moveObj.captured) {
      SoundFX.capture();
    } else {
      SoundFX.move();
    }
  }

  function checkGameOverBanner() {
    if (!global.ChessUtils.isGameOver(state.game)) {
      hideGameOverOverlay();
      return false;
    }
    stopMatchClock(false);
    var winnerColor = state.game.turn() === 'w' ? 'b' : 'w';
    var winner = winnerColor === 'w' ? 'Brancas' : 'Pretas';
    var isBotMode = state.mode === 'bot-w' || state.mode === 'bot-b';
    var userColor = getActiveUserSideColor();
    var userWon = winnerColor === userColor;
    var activeBot = isBotMode ? getSelectedBotProfile() : null;

    if (global.ChessUtils.isCheckmate(state.game)) {
      var titleText = isBotMode
        ? (userWon ? 'Você venceu ' + activeBot.shortName + '!' : activeBot.shortName + ' deu xeque-mate')
        : ('Vitória das ' + winner + ' por xeque-mate!');
      setCoachCard({
        status: userWon || !isBotMode ? 'best' : 'mistake',
        badge: 'Xeque-Mate!',
        title: titleText,
        message: 'Partida encerrada. Clique em "Revisar partida agora" para descobrir seus erros, jogadas brilhantes e ponto de virada.'
      });
      if (!state.review.active && !state.course.active && !state.puzzle.active && state.history.length >= 2) {
        showGameOverOverlay({
          badge: isBotMode ? (userWon ? 'Vitória por Xeque-Mate' : 'Derrota por Xeque-Mate') : 'Xeque-Mate',
          tone: userWon || !isBotMode ? 'win' : 'loss',
          title: titleText,
          sub: isBotMode
            ? (userWon ? 'Excelente precisão! Revise a partida para guardar o que funcionou.' : 'Revise a partida para ver em qual lance o jogo virou e como punir melhor.')
            : ('Vitória das ' + winner + ' em ' + Math.ceil(state.history.length / 2) + ' lances.')
        });
      }
    } else if (global.ChessUtils.isStalemate(state.game)) {
      setCoachCard({
        status: 'acceptable',
        badge: 'Empate',
        title: 'Empate por afogamento (rei afogado)',
        message: 'O lado da vez não possui lances legais, mas o rei não está em xeque.'
      });
      if (!state.review.active && !state.course.active && !state.puzzle.active && state.history.length >= 2) {
        showGameOverOverlay({
          badge: 'Empate • Afogamento',
          tone: 'draw',
          title: 'Rei afogado!',
          sub: 'Sem lances legais e sem xeque — a partida terminou empatada.'
        });
      }
    } else {
      setCoachCard({
        status: 'acceptable',
        badge: 'Empate',
        title: 'Partida empatada',
        message: 'Empate por material insuficiente, repetição tripla ou regra dos 50 lances.'
      });
      if (!state.review.active && !state.course.active && !state.puzzle.active && state.history.length >= 2) {
        showGameOverOverlay({
          badge: 'Empate',
          tone: 'draw',
          title: 'Partida empatada',
          sub: 'Material insuficiente, repetição tripla ou regra dos 50 lances.'
        });
      }
    }
    return true;
  }

  function commitMove(moveParams, options) {
    options = options || {};

    // Intercepta tentativa de correção ("Tentar acertar") durante a Revisão de Partida!
    if (state.review.active && state.review.retryEntry && !options.isDemo && !options.isLearnInternal) {
      return handleReviewRetryMove(moveParams, options);
    }

    // Intercepta desafio prático da lição ativa na aba "Aprendizado"
    if (state.course.active && !options.isDemo && !options.isLearnInternal) {
      return handleCourseLessonMove(moveParams, options);
    }

    // Intercepta tentativa do jogador no modo Puzzles Realistas
    if (state.puzzle.active && !options.isDemo && !options.isLearnInternal) {
      return handlePuzzleUserMove(moveParams, options);
    }

    // Intercepta lances do usuário quando o Modo Aprender (Chessreps) está ativo
    if (state.learn.active && !options.isLearnInternal && !options.isDemo) {
      return handleLearnModeUserMove(moveParams, options);
    }

    // Intercepta lances no Modo Trancado da Abertura/Variação (aceita exclusivamente o melhor lance do caminho!)
    if (isOpeningLockedPathActive() && !options.isDemo && !options.isLearnInternal && !options.isLockedAuto) {
      var lockedRes = handleLockedOpeningUserMove(moveParams, options);
      if (lockedRes !== 'FALLTHROUGH') {
        return lockedRes;
      }
    }

    if (!options.isDemo) {
      stopPlayback(false);
    }
    // Detecção automática de desvio da partida original (PGN importado ou Revisão) -> Linha do Tempo Alternativa!
    if (!options.isDemo && !options.isLearnInternal && !options.isLockedAuto) {
      if (state.review.active && !state.review.retryEntry) {
        var revForkPly = (state.review.showingBeforeComparison && state.viewPly > 0)
          ? (state.viewPly - 1)
          : state.viewPly;
        var origRevMove = state.history[revForkPly] || null;
        var matchesOrigRev = !!(
          origRevMove &&
          origRevMove.from === moveParams.from &&
          origRevMove.to === moveParams.to &&
          (origRevMove.promotion || null) === (moveParams.promotion || null)
        );
        if (matchesOrigRev) {
          loadPositionAtPly(revForkPly + 1, true);
          showToast('Lance igual ao PGN original.');
          return origRevMove;
        }
        enterAlternativeTimeline(revForkPly, { wasComparingBefore: !!state.review.showingBeforeComparison });
      } else if (!state.review.active && state.timeline && state.timeline.hasOriginal && !state.timeline.inBranch) {
        var origPgnMove = state.timeline.originalHistory[state.viewPly] || null;
        var matchesOrigPgn = !!(
          origPgnMove &&
          origPgnMove.from === moveParams.from &&
          origPgnMove.to === moveParams.to &&
          (origPgnMove.promotion || null) === (moveParams.promotion || null)
        );
        if (matchesOrigPgn) {
          loadPositionAtPly(state.viewPly + 1, true);
          return origPgnMove;
        }
        enterAlternativeTimeline(state.viewPly, { wasComparingBefore: false });
      }
    }
    cancelPendingAnalysis();
    clearTimeout(state.botTimer);

    if (state.viewPly < state.history.length) {
      state.history = state.history.slice(0, state.viewPly);
    }

    var fenBefore = state.game.fen();
    var moveRes = state.game.move(moveParams);
    if (!moveRes) return null;

    if (!options.preserveRedo) {
      state.redoStack = [];
    }
    clearRightMarks();
    clearSelection();

    var fenAfter = state.game.fen();
    var record = {
      from: moveRes.from,
      to: moveRes.to,
      san: moveRes.san,
      sanPT: global.ChessUtils.formatSanPT(moveRes.san),
      promotion: moveRes.promotion || null,
      flags: moveRes.flags,
      piece: moveRes.piece,
      captured: moveRes.captured || null,
      color: moveRes.color,
      fenAfter: fenAfter
    };
    state.history.push(record);
    state.viewPly = state.history.length;

    if (options.syncBoard !== false) {
      state.board.position(fenAfter, options.animate !== false);
    }

    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }

    // Toca o som do lance IMEDIATAMENTE (<1ms) para feedback tátil instantâneo ao soltar a peça!
    if (state.clock.active && !options.isDemo && !options.isLearnInternal && !options.isLockedAuto) {
      applyClockIncrementFor(moveRes.color);
    }

    playMoveSound(moveRes, false, false);

    // Finalização síncrona leve para Demo, Modo Aprender ou lance automático do Modo Trancado
    if (options.isDemo || options.isLearnInternal || options.isLockedAuto) {
      record.cpLoss = 0;
      record.moveAccuracy = 100;
      record.winBefore = 50;
      record._isBook = true;
      record.classification = 'book';
      updateMoveHistoryUI();
      if (options.isDemo || options.isLockedAuto) {
        setMoveBadgeOnBoard(moveRes.to, 'book');
      }
      updateReviewAccuracyThermometer(null);
      if (!options.isLearnInternal && !options.isLockedAuto && !(state.playback.active && !state.playback.paused)) {
        scheduleAnalysisAndArrows(40);
      }
      return moveRes;
    }

    // Resposta do Bot: anima o lance suavemente (210ms) e respeita o modo de auxílio escolhido (Setas / Classificação / Nenhum)!
    if (options.isBot) {
      state.lastDeviation = null;
      if (options.fromBook && state.botFeedbackMode !== 'none') record.classification = 'book';
      if (options.fromBook) record._isBook = true;
      if (typeof options.botCpLoss === 'number') {
        record.cpLoss = options.botCpLoss;
      } else if (options.fromBook) {
        record.cpLoss = 0;
      }
      applyMoveAccToRecord(record, null, {
        isBook: !!options.fromBook,
        evalBeforeMover: options.botEvalBefore,
        evalAfterMover: options.botEvalAfter
      });
      // Se o Bot jogou lance de livro (e não está no modo Nenhum), exibe o selo de Livro sobre a peça movida
      if (options.fromBook && state.botFeedbackMode !== 'none') {
        setMoveBadgeOnBoard(record.to, 'book');
      } else if (state.lastMoveBadge && state.lastMoveBadge.square === record.to) {
        clearMoveBadgeOnBoard();
      } else if (state.botFeedbackMode !== 'badge') {
        clearMoveBadgeOnBoard();
      }
      updateMoveHistoryUI();
      updateReviewAccuracyThermometer(null);
      if (!checkGameOverBanner()) {
        var opBot = state.engine.getOpening(state.selectedOpeningId);
        var bot = getSelectedBotProfile();
        var botEloTag = formatBotEloLabel(bot);
        var botTitleName = bot.title + ' ' + bot.name + ' (' + botEloTag + ')';
        var botNote;
        if (state.botFeedbackMode === 'none') {
          botNote = botTitleName + ' jogou ' + record.sanPT + '. Sua vez de jogar.';
        } else if (state.botFeedbackMode === 'badge') {
          botNote = options.fromBook && opBot
            ? botTitleName + ' jogou ' + record.sanPT + ' (lance de livro da ' + opBot.shortName + '). Faça seu lance para ver o selo de classificação.'
            : botTitleName + ' jogou ' + record.sanPT + '. Faça seu lance para ver o ícone de classificação sobre a peça movida.';
        } else {
          botNote = options.fromBook && opBot
            ? botTitleName + ' jogou ' + record.sanPT + ', um lance de abertura convencional (' + opBot.shortName + '). Sua vez!'
            : botTitleName + ' respondeu com ' + record.sanPT + '. Observe as setas (Marrom = Livro, Dourado = Melhor, Azul = Ótima, Verde = Aceitável).';
        }
        setCoachCard({
          status: state.botFeedbackMode === 'none' ? 'neutral' : (options.fromBook ? 'book' : 'offbook'),
          badge: options.fromBook && state.botFeedbackMode !== 'none' ? ('Livro • ' + (opBot ? opBot.eco : 'Abertura')) : bot.shortName + ' (' + botEloTag + ')',
          title: options.fromBook && state.botFeedbackMode !== 'none' ? (record.sanPT + ' é um lance de livro') : (bot.name + ' jogou ' + record.sanPT),
          message: botNote
        });
      }
      scheduleAnalysisAndArrows(options.animate !== false ? 230 : 30);
      return moveRes;
    }

    // Lance do USUÁRIO: retorna imediatamente para o navegador pintar a peça solta a 60fps (ZERO travamento!),
    // e avalia + desenha setas / ícone redondo / aciona o Bot no próximo frame!
    var openedIdAtMove = state.selectedOpeningId;
    var plyAtMove = state.viewPly;
    var isVsBotNow = state.mode === 'bot-w' || state.mode === 'bot-b';
    var feedbackModeAtMove = isVsBotNow ? state.botFeedbackMode : 'arrows';
    var isGameOverNow = checkGameOverBanner();

    clearMoveBadgeOnBoard();

    if (isGameOverNow) {
      scheduleAnalysisAndArrows(20);
      return moveRes;
    }

    // Limpa setas antigas imediatamente ao soltar a peça para evitar poluição visual
    state.arrows.setSuggestions([]);

    // Aguarda a animação da peça terminar (snapSpeed 40ms no arrasto / moveSpeed 190ms no clique)
    // para que o movimento visual rode a 60fps perfeitos antes de qualquer cálculo do motor!
    var postMoveDelay = options.syncBoard === false ? 55 : (options.animate !== false ? 200 : 18);

    scheduleAfterPaint(function () {
      if (state.game.fen() !== fenAfter || state.review.active || state.learn.active || state.course.active || state.puzzle.active) return;

      // Modo "Nenhum" contra a IA: sem setas nem selo sobre a peça, mas ainda calcula a precisão CAPS2 ao vivo no termômetro!
      if (isVsBotNow && feedbackModeAtMove === 'none') {
        try {
          var silentEval = getVariationAwareEvaluation(openedIdAtMove, fenBefore, moveRes);
          if (silentEval) {
            if (typeof silentEval.cpLoss === 'number') record.cpLoss = silentEval.cpLoss;
            if (silentEval.classification === 'book') record._isBook = true;
            if (silentEval.classification === 'forced') record._isForced = true;
            applyMoveAccToRecord(record, silentEval, {
              isBook: silentEval.classification === 'book',
              isForced: silentEval.classification === 'forced'
            });
          }
        } catch (e) { /* ignore */ }
        updateReviewAccuracyThermometer(null);
        var botNone = getSelectedBotProfile();
        setCoachCard({
          status: 'neutral',
          badge: 'Você × ' + botNone.shortName,
          title: 'Você jogou ' + record.sanPT,
          message: isBotTurn() ? botNone.name + ' está pensando...' : 'Sua vez.'
        });
        if (isBotTurn() && !global.ChessUtils.isGameOver(state.game)) {
          dom.suggestionsSourceTag.textContent = botNone.shortName + ' pensando...';
          dom.suggestionsSourceTag.className = 'source-pill source-pill--engine';
          scheduleBotMove(260);
        }
        return;
      }

      var recsBeforeMove = getLiveCapsRecordsForSide(record.color, plyAtMove - 1);
      var overallAccBeforePlay = (recsBeforeMove.length && global.GameReviewer && typeof global.GameReviewer.computeCaps2Accuracy === 'function')
        ? global.GameReviewer.computeCaps2Accuracy(recsBeforeMove)
        : null;

      var feedback = getVariationAwareEvaluation(openedIdAtMove, fenBefore, moveRes);
      record.classification = feedback.classification || null;
      if (typeof feedback.cpLoss === 'number') {
        record.cpLoss = feedback.cpLoss;
      }
      applyMoveAccToRecord(record, feedback, {
        isBook: feedback.classification === 'book',
        isForced: feedback.classification === 'forced'
      });

      var accDeltaNote = '';
      if (typeof record.moveAccuracy === 'number' && global.GameReviewer && typeof global.GameReviewer.computeCaps2Accuracy === 'function') {
        var recsAfterMove = getLiveCapsRecordsForSide(record.color, plyAtMove);
        var overallAccAfterPlay = recsAfterMove.length ? global.GameReviewer.computeCaps2Accuracy(recsAfterMove) : record.moveAccuracy;
        if (overallAccBeforePlay !== null) {
          var playDelta = Number((overallAccAfterPlay - overallAccBeforePlay).toFixed(1));
          var playSign = playDelta >= 0 ? '+' : '';
          accDeltaNote = ' Precisão: ' + playSign + playDelta.toFixed(1) + '% (' +
            formatAccPct(overallAccBeforePlay) + ' → ' + formatAccPct(overallAccAfterPlay) +
            ' • lance ' + formatAccPct(record.moveAccuracy) + ').';
        } else {
          var firstDelta = Number((record.moveAccuracy - 100).toFixed(1));
          var firstSign = firstDelta >= 0 ? '+' : '';
          accDeltaNote = ' Precisão do lance: ' + formatAccPct(record.moveAccuracy) +
            ' (' + firstSign + firstDelta.toFixed(1) + '%).';
        }
      }

      var isDeviation = feedback.status === 'deviation';
      var isOpeningDeviation = !!feedback.isOpeningDeviation;
      var isBrilliant = !!feedback.isBrilliant;

      state.lastDeviation = isDeviation
        ? { fenBefore: fenBefore, expectedMove: feedback.expectedMove, plyBeforeDeviation: plyAtMove - 1 }
        : null;

      // Se no Modo Aberto o jogador entrou em outra variação nomeada da mesma abertura (ex.: jogou 3.e5 Variante do Avanço na Caro-Kann),
      // sincroniza a mini-aba ativa automaticamente para destacar os próximos lances dessa variação!
      if (state.selectedOpeningId && state.openingPracticeMode !== 'locked' && state.mode === 'study') {
        var curVarAfter = getActiveVariationStepAtFen(fenAfter);
        if (!curVarAfter) {
          var opLinesSync = getOpeningVariationLines(state.selectedOpeningId);
          var fenAfterKey = global.ChessUtils.normalizeFen(fenAfter);
          for (var sv = 0; sv < opLinesSync.length; sv++) {
            if (sv === state.selectedVariationIdx) continue;
            var candSteps = opLinesSync[sv].steps || [];
            var matchedCand = false;
            for (var cs = 0; cs < candSteps.length; cs++) {
              if (
                global.ChessUtils.normalizeFen(candSteps[cs].fenBefore) === fenAfterKey ||
                global.ChessUtils.normalizeFen(candSteps[cs].fenAfter) === fenAfterKey
              ) {
                matchedCand = true;
                break;
              }
            }
            if (matchedCand) {
              state.selectedVariationIdx = sv;
              break;
            }
          }
        }
      }

      updateMoveHistoryUI();
      refreshBoardSquareStates();
      updateReviewAccuracyThermometer(null);
      if (state.selectedOpeningId && state.activeLeftTab === 'openings') {
        renderActiveOpeningBox();
      }

      // Exibe o ícone redondo estilo Chess.com sobre a peça movida (em Estudo/Aberturas sempre, e contra a IA no modo Classificação do lance!)
      if (!isVsBotNow || feedbackModeAtMove === 'badge' || feedback.classification === 'book') {
        var badgeCls = feedback.classification || (isBrilliant ? 'brilliant' : (isDeviation ? 'mistake' : 'best'));
        if (!isVsBotNow || feedbackModeAtMove === 'badge' || (feedbackModeAtMove === 'arrows' && badgeCls === 'book')) {
          setMoveBadgeOnBoard(record.to, badgeCls);
        }
      }

      // Contra o Bot no meio-jogo/final (ou modo Classificação do lance), o Bot continua jogando até o fim!
      var pauseBotForOpeningMistake =
        isBotTurn() &&
        isOpeningDeviation &&
        !!state.selectedOpeningId &&
        feedbackModeAtMove === 'arrows';

      setCoachCard({
        status: feedback.status,
        badge: feedback.badge,
        title: feedback.title,
        message: (feedback.message || '') + accDeltaNote,
        expectedMove: (state.mode === 'study' || pauseBotForOpeningMistake) ? feedback.expectedMove : null
      });

      if (isBrilliant) {
        SoundFX.brilliant();
        if (!isVsBotNow || feedbackModeAtMove === 'arrows') {
          state.arrows.setBrilliantArrow(record);
        }
      } else if (isDeviation) {
        SoundFX.error();
      }

      var shouldBotReply = isBotTurn() && !global.ChessUtils.isGameOver(state.game) && !pauseBotForOpeningMistake;
      if (shouldBotReply) {
        var botProf = getSelectedBotProfile();
        dom.suggestionsSourceTag.textContent = botProf.shortName + ' pensando...';
        dom.suggestionsSourceTag.className = 'source-pill source-pill--engine';
        scheduleBotMove(feedbackModeAtMove === 'badge' ? 360 : 240);
      } else if (!isBrilliant) {
        scheduleAnalysisAndArrows(16);
      }
    }, postMoveDelay);

    return moveRes;
  }

  function scheduleBotMove(delayMs) {
    clearTimeout(state.botTimer);
    if (!isBotTurn() || state.playback.active || state.review.active || global.ChessUtils.isGameOver(state.game)) return;

    var expectedFen = state.game.fen();
    state.botTimer = setTimeout(function () {
      if (!isBotTurn() || state.playback.active || state.review.active || global.ChessUtils.isGameOver(state.game)) return;
      if (state.game.fen() !== expectedFen) return;
      var botProfile = getSelectedBotProfile();
      var botChoice = state.engine.getBotMove(state.game.fen(), state.selectedOpeningId, botProfile);
      if (!botChoice) return;
      if (state.game.fen() !== expectedFen) return;
      commitMove(
        { from: botChoice.from, to: botChoice.to, promotion: botChoice.promotion || 'q' },
        {
          isBot: true,
          fromBook: botChoice.fromBook,
          botCpLoss: botChoice.cpLoss,
          botEvalBefore: botChoice.evalBeforeMover,
          botEvalAfter: botChoice.evalAfterMover,
          animate: true
        }
      );
    }, delayMs || 280);
  }

  // --- Promoção de peão ---
  function isPromotionMove(from, to) {
    var moves = state.game.moves({ square: from, verbose: true });
    for (var i = 0; i < moves.length; i++) {
      if (moves[i].to === to && moves[i].promotion) return true;
    }
    return false;
  }

  function openPromotionModal(from, to, viaDrag) {
    state.pendingPromotion = { from: from, to: to, viaDrag: !!viaDrag };
    var color = state.game.turn();
    var choices = [
      { code: 'q', label: 'Dama' },
      { code: 'r', label: 'Torre' },
      { code: 'b', label: 'Bispo' },
      { code: 'n', label: 'Cavalo' }
    ];

    dom.promotionChoices.innerHTML = choices.map(function (c) {
      var imgCode = color + c.code.toUpperCase();
      return (
        '<button type="button" class="promo-piece-btn" data-promo="' + c.code + '" title="' + c.label + '">' +
          '<img src="img/chesspieces/' + imgCode + '.svg" alt="' + c.label + '" />' +
        '</button>'
      );
    }).join('');

    dom.promotionModal.hidden = false;
  }

  function closePromotionModal(restoreBoard) {
    dom.promotionModal.hidden = true;
    state.pendingPromotion = null;
    if (restoreBoard) {
      state.board.position(state.game.fen(), false);
    }
  }

  // --- Callbacks do chessboard.js + clique-para-mover ---
  function onDragStart(source, piece) {
    if (state.activeLeftTab === 'scan' && state.scan.brush !== 'play') {
      return false;
    }
    if (state.playback.active) {
      stopPlayback(true);
    }
    if (!dom.promotionModal.hidden) return false;

    var pieceColor = piece.charAt(0);
    if (!canUserMoveColor(pieceColor)) return false;

    // No Modo Trancado, impede arrastar peças fora do caminho e orienta exatamente qual peça mexer
    var lockedDragStep = getLockedExpectedUserStep();
    if (lockedDragStep && source !== lockedDragStep.from) {
      SoundFX.error();
      notifyLockedPieceHint(lockedDragStep);
      return false;
    }

    // Pausa cálculos em segundo plano durante o arrasto para 60fps constantes!
    cancelPendingAnalysis();
    clearRightMarks();
    state.wasSelectedBeforeDrag = state.selectedSquare === source;
    state.touchDragSource = source;
    selectSquare(source, true);
    return true;
  }

  function armSuppressClick(sq, ms) {
    state.suppressNextClickOn = sq;
    clearTimeout(state.suppressClickTimer);
    state.suppressClickTimer = setTimeout(function () {
      state.suppressNextClickOn = null;
    }, ms || 480);
  }

  function onDrop(source, target) {
    armSuppressClick(source, 480);
    setTimeout(function () {
      if (state.touchDragSource === source) state.touchDragSource = null;
    }, 60);

    if (target === source || target === 'offboard') {
      if (state.wasSelectedBeforeDrag) {
        clearSelection();
      } else {
        // Garante que no toquezinho rápido no Android a peça continue selecionada mostrando todos os destinos legais!
        state.selectedSquare = source;
        setTimeout(function () {
          if (state.selectedSquare === source) {
            selectSquare(source, false);
          }
        }, 16);
      }
      if (!state.review.active && !state.learn.active) {
        scheduleAnalysisAndArrows(60);
      }
      return 'snapback';
    }

    if (isPromotionMove(source, target)) {
      clearSelection();
      openPromotionModal(source, target, true);
      return;
    }

    var res = commitMove({ from: source, to: target }, { syncBoard: false });
    if (!res) {
      clearSelection();
      if (!state.review.active && !state.learn.active) {
        scheduleAnalysisAndArrows(60);
      }
      return 'snapback';
    }
  }

  function onSnapEnd() {
    if (!state.pendingPromotion) {
      var keepSelected = state.selectedSquare;
      state.board.position(state.game.fen(), false);
      refreshBoardSquareStates();
      if (keepSelected) {
        var keepPiece = state.game.get(keepSelected);
        if (keepPiece && canUserMoveColor(keepPiece.color)) {
          selectSquare(keepSelected, false);
        } else {
          clearSelection();
        }
      }
    }
  }

  function handleSquareClick(sq) {
    if (!sq) return;
    clearRightMarks();

    if (state.activeLeftTab === 'scan' && state.scan.brush !== 'play') {
      applyScanBrushToSquare(sq);
      return;
    }

    if (state.suppressNextClickOn === sq) {
      state.suppressNextClickOn = null;
      return;
    }

    if (!dom.promotionModal.hidden) return;

    if (state.playback.active) {
      stopPlayback(true);
    }

    if (state.botSetup.open || global.ChessUtils.isGameOver(state.game) || isBotTurn()) return;

    var lockedClickStep = getLockedExpectedUserStep();

    if (state.selectedSquare) {
      if (state.selectedSquare === sq) {
        clearSelection();
        return;
      }

      if (lockedClickStep && state.selectedSquare === lockedClickStep.from && sq !== lockedClickStep.to) {
        SoundFX.error();
        notifyLockedPieceHint(lockedClickStep);
        return;
      }

      var legalMoves = state.game.moves({ square: state.selectedSquare, verbose: true });
      var matching = null;
      for (var i = 0; i < legalMoves.length; i++) {
        if (legalMoves[i].to === sq) {
          matching = legalMoves[i];
          break;
        }
      }

      if (matching) {
        var origin = state.selectedSquare;
        clearSelection();
        if (matching.promotion) {
          openPromotionModal(origin, sq, false);
        } else {
          commitMove({ from: origin, to: sq }, { animate: true });
        }
        return;
      }

      var clickedPiece = state.game.get(sq);
      if (clickedPiece && canUserMoveColor(clickedPiece.color)) {
        if (lockedClickStep && sq !== lockedClickStep.from) {
          SoundFX.error();
          notifyLockedPieceHint(lockedClickStep);
          selectSquare(lockedClickStep.from);
          return;
        }
        selectSquare(sq, true);
        return;
      }

      clearSelection();
      return;
    }

    var pieceObj = state.game.get(sq);
    if (pieceObj && canUserMoveColor(pieceObj.color)) {
      if (lockedClickStep && sq !== lockedClickStep.from) {
        SoundFX.error();
        notifyLockedPieceHint(lockedClickStep);
        selectSquare(lockedClickStep.from, true);
        return;
      }
      selectSquare(sq, true);
    }
  }

  // ==========================================================================
  // BIBLIOTECA DE ABERTURAS + DEMO COM PAUSAR / RETOMAR / AVANÇAR / VELOCIDADE
  // ==========================================================================

  function renderOpeningsList() {
    var all = state.engine.getAllOpenings();
    var q = state.searchQuery.trim().toLowerCase();

    var filtered = all.filter(function (op) {
      if (state.filterSide !== 'all' && op.side !== state.filterSide) return false;
      if (q) {
        var cmText = op.cardMatchup ? (' ' + op.cardMatchup.shortTargets + ' ' + op.cardMatchup.fullTargets) : '';
        var hay = (op.name + ' ' + op.shortName + ' ' + op.eco + ' ' + op.style + cmText).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    dom.openingsCount.textContent = String(filtered.length);

    if (!filtered.length) {
      dom.openingsList.innerHTML = '<div class="suggestions-empty">Nenhuma abertura encontrada.</div>';
      return;
    }

    dom.openingsList.innerHTML = filtered.map(function (op) {
      var isActive = op.id === state.selectedOpeningId;
      var thumbHtml = op.coverImg
        ? '<img class="opening-btn__thumb" src="' + escapeHtml(op.coverImg) + '" alt="" loading="lazy" />'
        : '';
      var cm = op.cardMatchup || null;
      var cmCls = cm ? (cm.type === 'good' ? 'is-good' : 'is-bad') : '';
      var cmHtml = cm
        ? '<span class="opening-btn__matchup ' + cmCls + '" title="' + escapeHtml(cm.label + ': ' + cm.fullTargets + (cm.note ? ' — ' + cm.note : '')) + '">' +
            '<span class="opening-btn__matchup-tag">' + escapeHtml(cm.label) + ':</span> ' +
            '<span class="opening-btn__matchup-val">' + escapeHtml(cm.shortTargets) + '</span>' +
          '</span>'
        : '';
      return (
        '<button type="button" class="opening-btn' + (isActive ? ' is-active' : '') + '" data-opening-id="' + op.id + '">' +
          '<span class="opening-btn__left">' +
            thumbHtml +
            '<span class="opening-btn__text">' +
              '<span class="opening-btn__title-row">' +
                '<span class="side-dot side-dot--' + op.side + '" title="' + (op.side === 'w' ? 'Abertura de Brancas' : 'Defesa de Pretas') + '"></span>' +
                '<span class="opening-btn__name">' + escapeHtml(op.shortName) + '</span>' +
              '</span>' +
              cmHtml +
            '</span>' +
          '</span>' +
          '<span class="opening-btn__meta">' +
            '<span class="eco-tag">' + escapeHtml(op.eco) + '</span>' +
          '</span>' +
        '</button>'
      );
    }).join('');
  }

  function syncPlaybackButtonsUI() {
    var pb = state.playback;
    var primaryBtn = document.getElementById('btnDemoPrimary');
    if (primaryBtn) {
      if (pb.active && pb.openingId === state.selectedOpeningId) {
        primaryBtn.textContent = pb.paused ? 'Seguir' : 'Pausar';
      } else {
        primaryBtn.textContent = 'Demo';
      }
    }
    updateTransportDeck();
  }

  function renderStudyBasisCard(op) {
    if (!dom.studyBasisCard) return;
    if (!op || !op.studyBasis) {
      dom.studyBasisCard.hidden = true;
      if (dom.studyBasisEmpty) dom.studyBasisEmpty.hidden = false;
      return;
    }
    if (dom.studyBasisEmpty) dom.studyBasisEmpty.hidden = true;

    var sb = op.studyBasis;
    var wdl = sb.winDrawLoss || { w: 38, d: 44, b: 18 };
    var gamesHtml = (sb.championshipGames || []).map(function (g) {
      return '<li>' + escapeHtml(g) + '</li>';
    }).join('');
    var gmsHtml = (sb.notablePlayers || []).map(function (p) {
      return '<span class="gm-chip">' + escapeHtml(p) + '</span>';
    }).join('');

    dom.studyBasisCard.hidden = false;
    dom.studyBasisCard.innerHTML =
      '<div class="panel__header panel__header--compact">' +
        '<h2 class="panel__title">Base Real &amp; Mundiais</h2>' +
        '<span class="eco-tag">' + escapeHtml(op.eco) + '</span>' +
      '</div>' +
      '<div class="study-basis__freq">' + escapeHtml(sb.masterFreq) + '</div>' +
      '<div class="wdl-bar" title="Tendência real em partidas Masters (Brancas / Empate / Pretas)">' +
        '<span class="wdl-bar__w" style="width:' + wdl.w + '%">' + wdl.w + '%</span>' +
        '<span class="wdl-bar__d" style="width:' + wdl.d + '%">' + wdl.d + '%</span>' +
        '<span class="wdl-bar__b" style="width:' + wdl.b + '%">' + wdl.b + '%</span>' +
      '</div>' +
      '<p class="study-basis__why">' + escapeHtml(sb.whyItsReal) + '</p>' +
      (gamesHtml
        ? '<div><strong style="font-size:11.5px;color:#fff;">Usada em Campeonatos Mundiais:</strong><ul class="study-basis__list">' + gamesHtml + '</ul></div>'
        : '') +
      (gmsHtml ? '<div class="study-basis__players">' + gmsHtml + '</div>' : '') +
      (sb.mainPlans
        ? '<div class="study-basis__plans">' +
            '<div class="plan-box"><strong>Plano das Brancas:</strong> ' + escapeHtml(sb.mainPlans.w) + '</div>' +
            '<div class="plan-box"><strong>Plano das Pretas:</strong> ' + escapeHtml(sb.mainPlans.b) + '</div>' +
          '</div>'
        : '');
  }

  // ==========================================================================
  // RESPOSTAS DO OPONENTE & WINRATE REAL (O QUE JOGAR CONTRA / COMO RESPONDER)
  // ==========================================================================

  function renderMatchupsPanel(op) {
    var matchup = (op && global.OPENING_MATCHUPS) ? global.OPENING_MATCHUPS[op.id] : null;
    if (!op || !matchup || !Array.isArray(matchup.weapons) || !matchup.weapons.length) {
      if (dom.matchupQuickStrip) dom.matchupQuickStrip.hidden = true;
      if (dom.matchupsCountBadge) dom.matchupsCountBadge.hidden = true;
      if (dom.matchupsEmpty) dom.matchupsEmpty.hidden = false;
      if (dom.matchupsPanelContent) dom.matchupsPanelContent.hidden = true;
      return;
    }

    var weapons = matchup.weapons;
    var bestWeapon = weapons[0];
    for (var i = 0; i < weapons.length; i++) {
      if (weapons[i].isBestAgainst) {
        bestWeapon = weapons[i];
        break;
      }
    }

    var oppSidePt = matchup.opponentSide === 'w' ? 'Brancas' : 'Pretas';
    var bestOppWinPct = matchup.opponentSide === 'w' ? bestWeapon.wdl.w : bestWeapon.wdl.b;

    if (dom.matchupsCountBadge) {
      dom.matchupsCountBadge.textContent = String(weapons.length);
      dom.matchupsCountBadge.hidden = false;
    }

    if (dom.matchupQuickStrip && dom.matchupQuickText && dom.matchupQuickCta) {
      dom.matchupQuickStrip.hidden = state.review.active;
      dom.matchupQuickText.innerHTML =
        'Melhor das ' + oppSidePt + ' contra ' + escapeHtml(op.shortName) + ': ' +
        '<strong>' + escapeHtml(bestWeapon.name) + '</strong> (' + bestOppWinPct + '% vit.)';
      dom.matchupQuickCta.textContent = 'Ver ' + weapons.length + ' →';
    }

    if (dom.matchupsEmpty) dom.matchupsEmpty.hidden = true;
    if (!dom.matchupsPanelContent) return;

    var cardsHtml = weapons.map(function (wp) {
      return (
        '<article class="weapon-card' + (wp.isBestAgainst ? ' weapon-card--best' : '') + '">' +
          '<div class="weapon-card__head">' +
            '<div class="weapon-card__title-wrap">' +
              '<span class="weapon-card__name">' + escapeHtml(wp.name) + '</span>' +
              (wp.badge ? '<span class="weapon-card__badge">' + escapeHtml(wp.badge) + '</span>' : '') +
            '</div>' +
            '<div class="weapon-card__pills">' +
              '<span class="weapon-freq-pill" title="Frequência em partidas Masters">' + wp.freqPct + '%</span>' +
              '<span class="weapon-eval-pill" title="Avaliação aproximada de motor">' + escapeHtml(wp.evalTag) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="weapon-card__moves">' + escapeHtml(wp.movesSan) + '</div>' +
          '<div class="weapon-wdl-row">' +
            '<div class="weapon-wdl-bar" title="Winrate real (Brancas ' + wp.wdl.w + '% / Empate ' + wp.wdl.d + '% / Pretas ' + wp.wdl.b + '%)">' +
              '<span class="weapon-wdl-bar__w" style="width:' + wp.wdl.w + '%">' + wp.wdl.w + '%</span>' +
              '<span class="weapon-wdl-bar__d" style="width:' + wp.wdl.d + '%">' + wp.wdl.d + '%</span>' +
              '<span class="weapon-wdl-bar__b" style="width:' + wp.wdl.b + '%">' + wp.wdl.b + '%</span>' +
            '</div>' +
          '</div>' +
          '<div class="weapon-card__notes">' +
            '<div><strong>Ideia das ' + oppSidePt + ':</strong> ' + escapeHtml(wp.opponentIdea) + '</div>' +
            '<div class="weapon-card__counter"><strong>Sua resposta:</strong> ' + escapeHtml(wp.yourCounter) + '</div>' +
          '</div>' +
          '<div class="weapon-card__actions">' +
            '<button type="button" class="btn btn--secondary btn--xs" data-weapon-load="' + escapeHtml(wp.id) + '">Ver no tabuleiro</button>' +
            '<button type="button" class="btn btn--primary btn--xs" data-weapon-bot="' + escapeHtml(wp.id) + '">Treinar vs IA</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    dom.matchupsPanelContent.hidden = false;
    dom.matchupsPanelContent.innerHTML =
      '<div class="matchups-summary-card">' +
        '<h3 class="matchups-summary-card__title">' + escapeHtml(matchup.headline) + '</h3>' +
        '<p class="matchups-summary-card__text">' + escapeHtml(matchup.bestCounterSummary) + '</p>' +
      '</div>' +
      '<div class="matchups-legend">' +
        '<span class="wdl-legend-inline">Barra W/D/L: <i class="wdl-dot wdl-dot--w"></i> Brancas <i class="wdl-dot wdl-dot--d"></i> Empate <i class="wdl-dot wdl-dot--b"></i> Pretas</span>' +
        '<span>' + weapons.length + ' respostas</span>' +
      '</div>' +
      '<div class="matchups-list">' + cardsHtml + '</div>';
  }

  function loadOpponentWeapon(openingId, weaponId, playVsBot) {
    var op = state.engine.getOpening(openingId);
    var matchup = global.OPENING_MATCHUPS && global.OPENING_MATCHUPS[openingId];
    if (!op || !matchup) return;

    var wp = null;
    for (var i = 0; i < matchup.weapons.length; i++) {
      if (matchup.weapons[i].id === weaponId) {
        wp = matchup.weapons[i];
        break;
      }
    }
    if (!wp) return;

    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    closeMobileSheets();
    clearMoveBadgeOnBoard();
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.botTimer);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;

    // No treino vs IA, carrega até a posição chave onde o oponente acaba de definir a variante para você responder!
    var targetPlies = playVsBot
      ? Math.min(wp.uci.length, op.side === 'b' ? 5 : 6)
      : wp.uci.length;

    state.customStartFen = null;
    state.game = new global.Chess();
    state.history = [];
    for (var p = 0; p < targetPlies; p++) {
      var parts = global.ChessUtils.uciToParts(wp.uci[p]);
      var mv = parts ? state.game.move(parts) : null;
      if (!mv) break;
      state.history.push({
        from: mv.from,
        to: mv.to,
        san: mv.san,
        sanPT: global.ChessUtils.formatSanPT(mv.san),
        promotion: mv.promotion || null,
        flags: mv.flags,
        piece: mv.piece,
        captured: mv.captured || null,
        color: mv.color,
        fenAfter: state.game.fen()
      });
    }
    state.viewPly = state.history.length;
    state.redoStack = [];
    state.lastDeviation = null;
    state.userSide = op.side;
    setOrientation(op.side === 'b' ? 'black' : 'white');
    state.board.position(state.game.fen(), true);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }

    if (playVsBot) {
      setGameMode('bot-auto', { silentCoach: true });
      setRightTab('analysis');
      setCoachCard({
        status: 'good',
        badge: 'Treino vs ' + getSelectedBotProfile().shortName,
        title: 'Enfrentando ' + wp.name + ' (' + wp.evalTag + ')',
        message: 'Sua resposta recomendada: ' + wp.yourCounter
      });
    } else {
      setRightTab('analysis');
      setCoachCard({
        status: wp.isBestAgainst ? 'best' : 'good',
        badge: wp.eco + ' • ' + wp.freqPct + '% jogos • W ' + wp.wdl.w + '% / E ' + wp.wdl.d + '% / P ' + wp.wdl.b + '%',
        title: wp.name,
        message: wp.opponentIdea + ' Plano recomendado: ' + wp.yourCounter
      });
      updateAnalysisAndArrows();
    }
  }

  // ==========================================================================
  // MINI-ABAS DE VARIAÇÕES + MODO ABERTO (LIVRE COM SETAS) / MODO TRANCADO
  // ==========================================================================

  function getOpeningVariationLines(openingId) {
    if (!openingId || !state.engine) return [];
    return state.engine.getTrainableLines(openingId) || [];
  }

  function getActiveVariationLine() {
    if (!state.selectedOpeningId) return null;
    var lines = getOpeningVariationLines(state.selectedOpeningId);
    if (!lines.length) return null;
    var idx = state.selectedVariationIdx || 0;
    if (idx < 0 || idx >= lines.length) idx = 0;
    return lines[idx];
  }

  function getVariationShortLabel(line) {
    if (!line || !line.name) return 'Linha Principal';
    var clean = String(line.name).replace(/^#\d+\s*/, '').trim();
    if (/^Linha Principal/i.test(clean)) return 'Linha Principal';
    clean = clean.replace(/\s*\([^)]{14,}\)\s*$/g, '').trim();
    if (clean.length > 26) {
      clean = clean.slice(0, 24).trim() + '…';
    }
    return clean;
  }

  function getActiveVariationStepAtFen(fen) {
    var line = getActiveVariationLine();
    if (!line || !Array.isArray(line.steps) || !line.steps.length) return null;
    var key = global.ChessUtils.normalizeFen(fen);
    for (var i = 0; i < line.steps.length; i++) {
      if (global.ChessUtils.normalizeFen(line.steps[i].fenBefore) === key) {
        return { line: line, stepIdx: i, step: line.steps[i], isEnd: false };
      }
    }
    var lastStep = line.steps[line.steps.length - 1];
    if (lastStep && global.ChessUtils.normalizeFen(lastStep.fenAfter) === key) {
      return { line: line, stepIdx: line.steps.length, step: null, isEnd: true };
    }
    return null;
  }

  function isOpeningLockedPathActive() {
    if (!state.selectedOpeningId || state.openingPracticeMode !== 'locked') return false;
    if (state.mode !== 'study') return false;
    if (state.review.active || state.learn.active || state.course.active || state.puzzle.active || state.botSetup.open || state.playback.active) {
      return false;
    }
    var info = getActiveVariationStepAtFen(state.game.fen());
    return !!(info && info.step && !info.isEnd);
  }

  function getLockedExpectedUserStep() {
    if (!isOpeningLockedPathActive()) return null;
    var op = state.engine.getOpening(state.selectedOpeningId);
    var info = getActiveVariationStepAtFen(state.game.fen());
    if (!op || !info || !info.step) return null;
    if (info.step.color !== op.side || info.step.color !== state.game.turn()) return null;
    return info.step;
  }

  function getVariationAwareRecommendations(fen) {
    var rec = state.engine.getRecommendations(fen, state.selectedOpeningId);
    if (!state.selectedOpeningId || rec.gameOver) return rec;
    var varInfo = getActiveVariationStepAtFen(fen);
    if (!varInfo || !varInfo.step) return rec;

    var op = state.engine.getOpening(state.selectedOpeningId);
    var st = varInfo.step;
    var isMainLineSelected = (state.selectedVariationIdx || 0) === 0;
    var activeShortLbl = getVariationShortLabel(varInfo.line);
    var primary = {
      uci: st.uci,
      from: st.from,
      to: st.to,
      san: st.san,
      sanPT: st.sanPT,
      tier: 'book',
      isBook: true,
      bookRole: 'main',
      isSelectedLine: true,
      isMainLine: isMainLineSelected,
      lineShortLabel: activeShortLbl,
      variationIdx: state.selectedVariationIdx || 0,
      moveAccuracy: 100,
      winBefore: 50,
      winAfter: 50,
      epLoss: 0,
      openingName: op ? op.name : '',
      eco: op ? op.eco : '',
      variationName: varInfo.line.name,
      championRef: varInfo.line.championRef || '',
      isRareForHumans: false,
      isMostHuman: true,
      reason: st.comment || 'Um lance de abertura convencional da variação selecionada.',
      source: 'book'
    };
    var merged = [primary];
    var seen = {};
    seen[st.uci] = true;

    // 1. Inclui todas as variações nomeadas (ou a Linha Principal) desta abertura que ramificam exatamente desta posição!
    var allLines = getOpeningVariationLines(state.selectedOpeningId);
    var fenKey = global.ChessUtils.normalizeFen(fen);
    for (var li = 0; li < allLines.length && merged.length < 4; li++) {
      if (li === (state.selectedVariationIdx || 0)) continue;
      var ln = allLines[li];
      if (!ln || !Array.isArray(ln.steps)) continue;
      for (var si = 0; si < ln.steps.length; si++) {
        var lSt = ln.steps[si];
        if (global.ChessUtils.normalizeFen(lSt.fenBefore) !== fenKey) continue;
        if (seen[lSt.uci]) break;
        seen[lSt.uci] = true;
        var lShort = getVariationShortLabel(ln);
        merged.push({
          uci: lSt.uci,
          from: lSt.from,
          to: lSt.to,
          san: lSt.san,
          sanPT: lSt.sanPT,
          tier: 'book',
          isBook: true,
          bookRole: 'alt',
          isNamedVariation: true,
          isMainLine: li === 0,
          variationIdx: li,
          lineShortLabel: lShort,
          variationName: ln.name,
          championRef: ln.championRef || '',
          openingName: op ? op.name : '',
          eco: op ? op.eco : '',
          moveAccuracy: 100,
          winBefore: 50,
          winAfter: 50,
          epLoss: 0,
          isRareForHumans: false,
          reason: lSt.comment || ('Inicia a variação ' + lShort + ' (' + (op ? op.shortName : 'Livro') + ').'),
          source: 'book'
        });
        break;
      }
    }

    // 2. Completa com outras alternativas teóricas do nó de livro (até 4 opções no máximo)
    var existing = Array.isArray(rec.suggestions) ? rec.suggestions : [];
    for (var i = 0; i < existing.length && merged.length < 4; i++) {
      var item = existing[i];
      if (!item || seen[item.uci]) continue;
      seen[item.uci] = true;
      var itemIsBook = item.tier === 'book' || item.isBook || item.source === 'book' || item.source === 'theory';
      merged.push(Object.assign({}, item, itemIsBook
        ? {
            tier: 'book',
            isBook: true,
            bookRole: 'alt',
            isMainLine: false,
            lineShortLabel: item.variationName ? String(item.variationName).replace(/\s*\([^)]{14,}\)\s*$/g, '').trim() : '',
            source: 'book',
            moveAccuracy: 100,
            winBefore: 50,
            winAfter: 50,
            epLoss: 0
          }
        : { tier: item.tier === 'best' ? 'good' : item.tier }
      ));
    }

    var mergedMeta = state.engine && typeof state.engine.buildHumanWarningMeta === 'function'
      ? state.engine.buildHumanWarningMeta(merged)
      : { advanceWarning: null, humanAlternative: primary };

    return Object.assign({}, rec, {
      inTheory: true,
      inBook: true,
      outsideSelectedOpening: false,
      eco: op ? op.eco : (rec.eco || ''),
      openingName: op ? op.name : (rec.openingName || ''),
      reachedEndOfBook: false,
      variationName: varInfo.line.name,
      suggestions: merged,
      advanceWarning: mergedMeta.advanceWarning,
      humanAlternative: mergedMeta.humanAlternative
    });
  }

  function getVariationAwareEvaluation(openingId, fenBefore, playedMove) {
    var playedUci = global.ChessUtils.moveToUci(playedMove);
    var playedSanPT = global.ChessUtils.formatSanPT(playedMove.san);

    if (openingId && openingId === state.selectedOpeningId) {
      var varInfo = getActiveVariationStepAtFen(fenBefore);
      if (varInfo && varInfo.step) {
        var op = state.engine.getOpening(openingId);
        var st = varInfo.step;
        var shortVar = getVariationShortLabel(varInfo.line);
        var isLastVarStep = varInfo.stepIdx >= (varInfo.line.steps.length - 1);
        if (st.uci === playedUci) {
          var lastVarNote = isLastVarStep
            ? ' Este é o último lance de livro desta linha — a partir daqui começa a batalha independente no meio-jogo.'
            : '';
          return {
            status: 'book',
            classification: 'book',
            isBook: true,
            isLastBookMove: isLastVarStep,
            cpLoss: 0,
            moveAccuracy: 100,
            winBefore: 50,
            epLoss: 0,
            badge: 'Livro' + (op && op.eco ? ' • ' + op.eco : '') + ' • ' + shortVar,
            title: playedSanPT + ' é um lance de livro',
            message: 'Um lance de abertura convencional (' + shortVar + '). ' + (st.comment || 'Lance teórico estabelecido desta variação.') + lastVarNote,
            expectedMove: null,
            inTheory: true
          };
        }

        var baseEval = state.engine.evaluatePlayedMove(openingId, fenBefore, playedMove);
        if (state.selectedVariationIdx > 0 && baseEval) {
          var varHint = ' Na variação "' + shortVar + '", o lance de livro da linha é ' + st.sanPT + ' (' + st.from + '→' + st.to + ').';
          if (baseEval.message && baseEval.message.indexOf(st.sanPT) === -1) {
            baseEval = Object.assign({}, baseEval, {
              message: baseEval.message + varHint,
              expectedMove: baseEval.expectedMove || {
                uci: st.uci,
                from: st.from,
                to: st.to,
                san: st.san,
                sanPT: st.sanPT,
                tier: 'book',
                isBook: true,
                reason: st.comment
              }
            });
          }
        }
        return baseEval;
      }
    }

    return state.engine.evaluatePlayedMove(openingId, fenBefore, playedMove);
  }

  function notifyLockedPieceHint(step) {
    if (!step) return;
    var line = getActiveVariationLine();
    var shortVar = getVariationShortLabel(line);
    state.arrows.setEnabled(true);
    state.arrows.setCorrectionArrow({ from: step.from, to: step.to, uci: step.uci });
    setCoachCard({
      status: 'best',
      badge: 'Modo Trancado • ' + shortVar,
      title: 'Siga o caminho: ' + step.actionText,
      message: 'Apenas o melhor lance desta variação está liberado. Mexa a peça destacada em ' + step.from + ' para ' + step.to + ' (' + step.sanPT + '). ' + (step.comment || '')
    });
  }

  function syncOpeningLockedGuidance() {
    clearTimeout(state.openingLockedTimer);
    if (!state.selectedOpeningId || state.openingPracticeMode !== 'locked') return;
    if (state.review.active || state.learn.active || state.course.active || state.puzzle.active || state.botSetup.open) return;

    var op = state.engine.getOpening(state.selectedOpeningId);
    var line = getActiveVariationLine();
    if (!op || !line || !line.steps.length) return;

    var info = getActiveVariationStepAtFen(state.game.fen());
    if (!info) {
      state.game = new global.Chess();
      state.history = [];
      state.viewPly = 0;
      state.redoStack = [];
      state.lastDeviation = null;
      state.board.position('start', false);
      updatePlayerStrips();
      updateMoveHistoryUI();
      info = getActiveVariationStepAtFen(state.game.fen());
    }
    if (!info) return;

    var shortVar = getVariationShortLabel(line);

    if (info.isEnd) {
      markLineCompleted(op.id, line.id);
      SoundFX.brilliant();
      launchConfetti();
      clearSelection();
      refreshBoardSquareStates();
      renderActiveOpeningBox();
      setCoachCard({
        status: 'best',
        badge: 'Variação Estabelecida',
        title: shortVar + ' concluída com sucesso!',
        message: 'Você executou todos os melhores lances para montar esta variação. Alterne para "Aberto" para continuar jogando livremente desta posição, clique em "Jogar vs IA" ou escolha outra mini-aba de variação.'
      });
      updateAnalysisAndArrows();
      return;
    }

    var st = info.step;
    if (st.color !== op.side) {
      clearSelection();
      refreshBoardSquareStates();
      state.arrows.setSuggestions([]);
      renderActiveOpeningBox();
      setCoachCard({
        status: 'neutral',
        badge: 'Modo Trancado • ' + shortVar,
        title: 'Preparando resposta teórica (' + st.sanPT + ')...',
        message: st.comment || 'O adversário executa o lance teórico para você montar sua resposta.'
      });

      var expectedOpeningId = op.id;
      var expectedVarIdx = state.selectedVariationIdx;
      var expectedFen = state.game.fen();
      state.openingLockedTimer = setTimeout(function () {
        if (state.openingPracticeMode !== 'locked' || state.selectedOpeningId !== expectedOpeningId || state.selectedVariationIdx !== expectedVarIdx) return;
        if (state.game.fen() !== expectedFen) return;
        commitMove(
          { from: st.from, to: st.to, promotion: st.promotion },
          { isLockedAuto: true, animate: true }
        );
        syncOpeningLockedGuidance();
      }, state.viewPly === 0 ? 320 : 440);
      return;
    }

    refreshBoardSquareStates();
    renderActiveOpeningBox();
    updateAnalysisAndArrowsNow();

    var userTotal = 0;
    var userNum = 0;
    for (var k = 0; k < line.steps.length; k++) {
      if (line.steps[k].color === op.side) {
        userTotal++;
        if (k <= info.stepIdx) userNum++;
      }
    }
    var prevStep = info.stepIdx > 0 ? line.steps[info.stepIdx - 1] : null;
    setCoachCard({
      status: 'best',
      badge: 'Trancado • Lance ' + userNum + '/' + userTotal + ' (' + shortVar + ')',
      title: st.actionText,
      message: (prevStep ? 'Adversário jogou ' + prevStep.sanPT + '. ' : '') + (st.comment || 'Siga a casa destacada em dourado para montar a abertura.')
    });
  }

  function handleLockedOpeningUserMove(moveParams, options) {
    var op = state.engine.getOpening(state.selectedOpeningId);
    var info = getActiveVariationStepAtFen(state.game.fen());
    if (!op || !info || info.isEnd || !info.step) {
      return 'FALLTHROUGH';
    }
    var expected = info.step;
    if (expected.color !== op.side) return null;

    var testSim = new global.Chess(state.game.fen());
    var testMove = testSim.move(moveParams);
    if (!testMove) return null;

    var playedUci = global.ChessUtils.moveToUci(testMove);
    var playedSanPT = global.ChessUtils.formatSanPT(testMove.san);

    if (playedUci !== expected.uci) {
      state.lockedWrongAttempts = (state.lockedWrongAttempts || 0) + 1;
      updateReviewAccuracyThermometer(null);
      SoundFX.error();
      clearSelection();
      if (options.syncBoard !== false) {
        state.board.position(state.game.fen(), false);
      }
      refreshBoardSquareStates();
      notifyLockedPieceHint(expected);
      setCoachCard({
        status: 'deviation',
        badge: 'Modo Trancado • Apenas Melhor Caminho',
        title: 'Você tentou ' + playedSanPT + ' — jogue ' + expected.sanPT + ' (' + expected.from + ' → ' + expected.to + ')',
        message: expected.actionText + ' ' + (expected.comment || '')
      });
      return null;
    }

    var committed = commitMove(moveParams, {
      isLockedAuto: true,
      syncBoard: options.syncBoard,
      animate: options.animate
    });
    if (committed && state.history.length) {
      state.history[state.history.length - 1].classification = 'book';
      updateMoveHistoryUI();
    }
    setMoveBadgeOnBoard(expected.to, 'book');
    renderActiveOpeningBox();
    var lockedLineNow = getActiveVariationLine();
    var lockedShortVar = getVariationShortLabel(lockedLineNow);
    setCoachCard({
      status: 'book',
      badge: 'Livro • ' + lockedShortVar,
      title: expected.sanPT + ' é um lance de livro',
      message: 'Um lance de abertura convencional. ' + (expected.comment || 'Lance exato da variação.')
    });

    var expectedId = op.id;
    var expectedIdx = state.selectedVariationIdx;
    state.openingLockedTimer = setTimeout(function () {
      if (state.openingPracticeMode !== 'locked' || state.selectedOpeningId !== expectedId || state.selectedVariationIdx !== expectedIdx) return;
      syncOpeningLockedGuidance();
    }, 460);

    return committed;
  }

  function selectOpeningVariation(varIdx) {
    if (!state.selectedOpeningId) return;
    var op = state.engine.getOpening(state.selectedOpeningId);
    var lines = getOpeningVariationLines(state.selectedOpeningId);
    if (!op || !lines.length) return;

    var nextIdx = Math.max(0, Math.min(varIdx || 0, lines.length - 1));
    state.selectedVariationIdx = nextIdx;

    clearTimeout(state.openingLockedTimer);
    clearTimeout(state.botTimer);
    stopPlayback(false);
    cancelPendingAnalysis();
    clearMoveBadgeOnBoard();
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;

    state.customStartFen = null;
    state.game = new global.Chess();
    state.history = [];
    state.viewPly = 0;
    state.redoStack = [];
    state.lastDeviation = null;
    state.board.position('start', true);
    applyAutoOrientation(op);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
    renderActiveOpeningBox();

    var line = lines[nextIdx];
    var shortVar = getVariationShortLabel(line);

    if (state.openingPracticeMode === 'locked' && state.mode === 'study') {
      syncOpeningLockedGuidance();
      return;
    }

    var firstStep = line.steps && line.steps[0];
    var hintStr = firstStep ? ' Próximo lance: ' + firstStep.sanPT + ' (' + firstStep.from + ' → ' + firstStep.to + ').' : '';
    setCoachCard({
      status: 'book',
      badge: 'Livro • ' + op.eco + ' • ' + shortVar,
      title: shortVar + ' selecionada (Modo Aberto)',
      message: 'Você pode jogar livremente com setas de Livro e classificação estilo Chess.com.' + hintStr + ' Quer seguir apenas o caminho exato? Selecione "Trancado" à esquerda.'
    });
    updateAnalysisAndArrows();
    if (isBotTurn() && !global.ChessUtils.isGameOver(state.game)) {
      scheduleBotMove(380);
    }
  }

  function setOpeningPracticeMode(mode) {
    var nextMode = mode === 'locked' ? 'locked' : 'open';
    if (!state.selectedOpeningId) {
      state.openingPracticeMode = nextMode;
      return;
    }

    clearTimeout(state.openingLockedTimer);
    clearTimeout(state.botTimer);
    stopPlayback(false);
    cancelPendingAnalysis();
    clearMoveBadgeOnBoard();
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;

    state.openingPracticeMode = nextMode;
    var op = state.engine.getOpening(state.selectedOpeningId);
    var line = getActiveVariationLine();
    var shortVar = getVariationShortLabel(line);

    if (nextMode === 'locked') {
      if (state.mode !== 'study') {
        state.mode = 'study';
        syncModeButtonsUI();
      }
      applyAutoOrientation(op);
      renderActiveOpeningBox();
      syncOpeningLockedGuidance();
      return;
    }

    refreshBoardSquareStates();
    renderActiveOpeningBox();
    setCoachCard({
      status: 'book',
      badge: 'Modo Aberto • ' + shortVar,
      title: 'Jogo aberto com lances de Livro e setas ativo',
      message: 'Todas as peças estão livres para explorar. As setas (Marrom = Livro, Dourado = Melhor, Azul = Ótima, Verde = Aceitável) e os critérios de descrição estilo Chess.com estão ativos em tempo real.'
    });
    updateAnalysisAndArrows();
  }

  function renderActiveOpeningBox() {
    var op = state.engine.getOpening(state.selectedOpeningId);
    renderStudyBasisCard(op);
    renderMatchupsPanel(op);
    updateSettingsCourseMeta();
    if (!op) {
      dom.activeOpeningBox.innerHTML =
        '<div class="active-opening-box__empty">' +
          '<strong>Nenhuma abertura selecionada</strong>' +
          '<p>Escolha uma abertura acima para ver as mini-abas de variações, alternar entre modo Aberto ou Trancado, ou jogar vs IA.</p>' +
        '</div>';
      return;
    }

    var lines = getOpeningVariationLines(op.id);
    if (state.selectedVariationIdx >= lines.length) state.selectedVariationIdx = 0;
    var activeLine = lines[state.selectedVariationIdx] || null;
    var sideText = op.side === 'w' ? 'Brancas' : 'Pretas';
    var oppSideShort = op.side === 'b' ? 'Brancas' : 'Pretas';
    var pb = state.playback;
    var demoBtnLabel = (pb.active && pb.openingId === op.id)
      ? (pb.paused ? 'Seguir' : 'Pausar')
      : 'Demo';
    var isLocked = state.openingPracticeMode === 'locked';

    var varTabsHtml = '';
    if (lines.length) {
      varTabsHtml =
        '<div class="opening-var-section">' +
          '<div class="opening-var-section__head">' +
            '<span>Linha Principal e Variações</span>' +
            '<span class="opening-var-count">' + lines.length + ' linhas</span>' +
          '</div>' +
          '<div class="opening-var-tabs" role="tablist" aria-label="Variações de ' + escapeHtml(op.name) + '">' +
            lines.map(function (ln, idx) {
              var active = idx === state.selectedVariationIdx;
              var done = isLineCompleted(op.id, ln.id);
              var isMainTab = idx === 0;
              return (
                '<button type="button" class="opening-var-tab' + (isMainTab ? ' is-mainline' : '') + (active ? ' is-active' : '') + (done ? ' is-done' : '') + '" ' +
                  'data-var-idx="' + idx + '" role="tab" aria-selected="' + active + '" title="' + escapeHtml(ln.name) + '">' +
                  (done
                    ? '<span class="opening-var-tab__check">' + uiIcon('check', 11) + '</span>'
                    : (isMainTab ? '<span class="opening-var-tab__star">' + uiIcon('bookOpen', 11) + '</span>' : '')) +
                  '<span>' + escapeHtml(getVariationShortLabel(ln)) + '</span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
        '</div>';
    }

    var modeToggleHtml =
      '<div class="opening-mode-section">' +
        '<div class="opening-mode-toggle" role="group" aria-label="Modo de estudo da abertura">' +
          '<button type="button" class="opening-mode-btn' + (!isLocked ? ' is-active' : '') + '" data-opening-practice-mode="open">' +
            '<span class="opening-mode-btn__top">' + uiIcon('compass', 13) + ' <strong>Aberto</strong></span>' +
            '<small>Livre + setas e status</small>' +
          '</button>' +
          '<button type="button" class="opening-mode-btn' + (isLocked ? ' is-active is-locked-active' : '') + '" data-opening-practice-mode="locked">' +
            '<span class="opening-mode-btn__top">' + uiIcon('lock', 13) + ' <strong>Trancado</strong></span>' +
            '<small>Só melhor caminho</small>' +
          '</button>' +
        '</div>' +
      '</div>';

    var pathTrackerHtml = '';
    if (isLocked && activeLine && activeLine.steps && activeLine.steps.length) {
      var curInfo = getActiveVariationStepAtFen(state.game.fen());
      var curIdx = curInfo ? curInfo.stepIdx : 0;
      var isDonePath = !!(curInfo && curInfo.isEnd);
      var nextStep = curInfo && curInfo.step ? curInfo.step : null;
      var hasNextVar = state.selectedVariationIdx + 1 < lines.length;

      var pillsHtml = activeLine.steps.map(function (st, idx) {
        var cls = 'path-step-chip';
        if (idx < curIdx || isDonePath) cls += ' is-done';
        else if (idx === curIdx) cls += ' is-current';
        if (st.color === op.side) cls += ' is-user';
        var prefix = st.ply % 2 === 0 ? st.moveNumber + '.' : '';
        return '<span class="' + cls + '">' + escapeHtml(prefix + st.sanPT) + '</span>';
      }).join('');

      var instrText = isDonePath
        ? 'Variação estabelecida! Todas as peças estão no lugar.'
        : (nextStep && nextStep.color === op.side
            ? nextStep.actionText
            : 'Aguardando lance teórico do oponente...');

      pathTrackerHtml =
        '<div class="opening-path-box' + (isDonePath ? ' is-complete' : '') + '">' +
          '<div class="opening-path-box__head">' +
            '<span class="opening-path-box__label">' + (isDonePath ? uiIcon('check', 13) + ' Caminho concluído' : uiIcon('target', 13) + ' Caminho guiado') + '</span>' +
            '<span class="opening-path-box__count">' + Math.min(curIdx, activeLine.steps.length) + '/' + activeLine.steps.length + '</span>' +
          '</div>' +
          '<p class="opening-path-box__instr">' + escapeHtml(instrText) + '</p>' +
          '<div class="opening-path-chips">' + pillsHtml + '</div>' +
          (isDonePath
            ? '<div class="opening-path-done-actions">' +
                '<button type="button" class="btn btn--secondary btn--xs" data-opening-practice-mode="open">Continuar Aberto</button>' +
                (hasNextVar
                  ? '<button type="button" class="btn btn--primary btn--xs" data-var-idx="' + (state.selectedVariationIdx + 1) + '">Próxima variação →</button>'
                  : '<button type="button" class="btn btn--primary btn--xs" data-var-idx="' + state.selectedVariationIdx + '">Repetir caminho</button>') +
              '</div>'
            : '') +
        '</div>';
    } else if (!isLocked && activeLine && activeLine.steps && activeLine.steps.length) {
      // No Modo Aberto: exibe a faixa destacada da Linha Principal / Variação Ativa + ramificações de Livro disponíveis nesta posição!
      var openInfo = getActiveVariationStepAtFen(state.game.fen());
      var openIdx = openInfo ? openInfo.stepIdx : -1;
      var openDone = !!(openInfo && openInfo.isEnd);
      var openActiveLbl = getVariationShortLabel(activeLine);
      var isMainActive = (state.selectedVariationIdx || 0) === 0;

      var openPillsHtml = activeLine.steps.map(function (st, idx) {
        var cls = 'path-step-chip';
        if (openIdx >= 0 && (idx < openIdx || openDone)) cls += ' is-done';
        else if (openIdx >= 0 && idx === openIdx) cls += ' is-current is-book-highlight';
        if (st.color === op.side) cls += ' is-user';
        var prefix = st.ply % 2 === 0 ? st.moveNumber + '.' : '';
        return '<span class="' + cls + '">' + escapeHtml(prefix + st.sanPT) + '</span>';
      }).join('');

      // Verifica se outras variações nomeadas ramificam na posição exata do tabuleiro agora
      var branchHtml = '';
      var curFenKey = global.ChessUtils.normalizeFen(state.game.fen());
      var branchChips = [];
      for (var bi = 0; bi < lines.length; bi++) {
        if (bi === (state.selectedVariationIdx || 0)) continue;
        var bLn = lines[bi];
        if (!bLn || !Array.isArray(bLn.steps)) continue;
        for (var bs = 0; bs < bLn.steps.length; bs++) {
          if (global.ChessUtils.normalizeFen(bLn.steps[bs].fenBefore) === curFenKey) {
            var bMove = bLn.steps[bs];
            if (!openInfo || !openInfo.step || bMove.uci !== openInfo.step.uci) {
              branchChips.push(
                '<button type="button" class="opening-branch-pill" data-branch-uci="' + escapeHtml(bMove.uci) + '" data-branch-var-idx="' + bi + '" title="Jogar ' + escapeHtml(bMove.sanPT) + ' e entrar em ' + escapeHtml(bLn.name) + '">' +
                  uiIcon('bookOpen', 10) + ' ' + escapeHtml(getVariationShortLabel(bLn)) + ' <strong>' + escapeHtml(bMove.sanPT) + '</strong>' +
                '</button>'
              );
            }
            break;
          }
        }
      }
      if (branchChips.length) {
        branchHtml =
          '<div class="opening-book-branches">' +
            '<span class="opening-book-branches__lbl">Variações aqui:</span>' +
            '<div class="opening-book-branches__list">' + branchChips.join('') + '</div>' +
          '</div>';
      }

      pathTrackerHtml =
        '<div class="opening-book-ribbon' + (isMainActive ? ' is-mainline' : '') + '">' +
          '<div class="opening-book-ribbon__head">' +
            '<span class="opening-book-ribbon__label">' +
              uiIcon('bookOpen', 12) + ' ' +
              escapeHtml(isMainActive ? 'Linha Principal (Livro)' : ('Variação: ' + openActiveLbl)) +
            '</span>' +
            '<span class="opening-book-ribbon__count">' +
              (openIdx >= 0 ? (Math.min(openIdx, activeLine.steps.length) + '/' + activeLine.steps.length) : 'Fora da linha') +
            '</span>' +
          '</div>' +
          '<div class="opening-path-chips">' + openPillsHtml + '</div>' +
          branchHtml +
        '</div>';
    }

    var cmDetail = op.cardMatchup || null;
    var cmDetailHtml = cmDetail
      ? '<div class="opening-matchup-callout ' + (cmDetail.type === 'good' ? 'is-good' : 'is-bad') + '">' +
          '<div class="opening-matchup-callout__head">' +
            '<span class="opening-matchup-callout__badge">' +
              uiIcon(cmDetail.type === 'good' ? 'shield' : 'alert', 12) + ' ' +
              escapeHtml(cmDetail.label) +
            '</span>' +
            '<strong class="opening-matchup-callout__target">' + escapeHtml(cmDetail.fullTargets) + '</strong>' +
          '</div>' +
          (cmDetail.note ? '<p class="opening-matchup-callout__note">' + escapeHtml(cmDetail.note) + '</p>' : '') +
        '</div>'
      : '';

    dom.activeOpeningBox.innerHTML =
      '<div class="active-opening-hero">' +
        (op.coverImg
          ? '<div class="active-opening-thumb"><img src="' + escapeHtml(op.coverImg) + '" alt="' + escapeHtml(op.name) + '" /></div>'
          : '') +
        '<div class="active-opening-hero__meta">' +
          '<h3 class="active-opening__title">' + escapeHtml(op.name) + '</h3>' +
          '<span class="style-pill">' + escapeHtml(op.eco) + ' • ' + sideText + '</span>' +
        '</div>' +
      '</div>' +
      cmDetailHtml +
      varTabsHtml +
      modeToggleHtml +
      pathTrackerHtml +
      (!isLocked ? '<p class="active-opening__summary">' + escapeHtml(op.summary) + '</p>' : '') +
      '<div class="active-opening__controls">' +
        '<button type="button" id="btnPlayOpeningVsBot" class="btn btn--primary btn--sm btn--full">' + uiIcon('swords', 14) + ' Jogar de ' + sideText + ' vs ' + escapeHtml(getSelectedBotProfile().shortName) + ' (IA de ' + oppSideShort + ')</button>' +
        '<button type="button" id="btnDemoPrimary" class="btn btn--secondary btn--xs">' + demoBtnLabel + '</button>' +
        '<button type="button" id="btnStartLearnMode" class="btn btn--secondary btn--xs">Aprender (' + lines.length + ')</button>' +
        '<button type="button" id="btnClearOpening" class="btn btn--ghost btn--xs btn--full">Estudo livre (sem abertura)</button>' +
      '</div>';

    var varBtns = dom.activeOpeningBox.querySelectorAll('[data-var-idx]');
    for (var vb = 0; vb < varBtns.length; vb++) {
      varBtns[vb].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-var-idx'), 10) || 0;
        selectOpeningVariation(idx);
        closeMobileSheets();
      });
    }

    var branchBtns = dom.activeOpeningBox.querySelectorAll('[data-branch-uci]');
    for (var bb = 0; bb < branchBtns.length; bb++) {
      branchBtns[bb].addEventListener('click', function () {
        var bUci = this.getAttribute('data-branch-uci');
        var bIdx = parseInt(this.getAttribute('data-branch-var-idx'), 10);
        if (!isNaN(bIdx)) state.selectedVariationIdx = bIdx;
        var parts = global.ChessUtils.uciToParts(bUci);
        if (parts) {
          commitMove(parts, { animate: true });
        }
        closeMobileSheets();
      });
    }

    var modeBtns = dom.activeOpeningBox.querySelectorAll('[data-opening-practice-mode]');
    for (var mb = 0; mb < modeBtns.length; mb++) {
      modeBtns[mb].addEventListener('click', function () {
        setOpeningPracticeMode(this.getAttribute('data-opening-practice-mode'));
        closeMobileSheets();
      });
    }

    document.getElementById('btnStartLearnMode').addEventListener('click', function () {
      clearTimeout(state.openingLockedTimer);
      closeMobileSheets();
      startLearnMode(op.id, state.selectedVariationIdx || 0, false);
    });

    document.getElementById('btnPlayOpeningVsBot').addEventListener('click', function () {
      closeMobileSheets();
      startMatchVsBot(op.side, true);
    });

    document.getElementById('btnDemoPrimary').addEventListener('click', function () {
      clearTimeout(state.openingLockedTimer);
      closeMobileSheets();
      if (state.playback.active && state.playback.openingId === op.id) {
        togglePausePlayback();
      } else {
        startOpeningPlayback(op.id, true);
      }
    });

    document.getElementById('btnClearOpening').addEventListener('click', function () {
      clearTimeout(state.openingLockedTimer);
      closeMobileSheets();
      if (state.learn.active) exitLearnMode(false);
      stopPlayback(false);
      state.selectedOpeningId = null;
      state.selectedVariationIdx = 0;
      state.openingPracticeMode = 'open';
      refreshBoardSquareStates();
      renderOpeningsList();
      renderActiveOpeningBox();
      syncModeButtonsUI();
      setCoachCard({
        status: 'offbook',
        badge: 'Estudo Livre',
        title: 'Modo livre ativado',
        message: 'Você pode jogar livremente a partir desta posição. As setas mostram as melhores ideias gerais.'
      });
      updateAnalysisAndArrows();
    });
  }

  // ==========================================================================
  // MODO APRENDER / PRATICAR ESTILO CHESSREPS (TELA SIMPLES E DIRETA)
  // ==========================================================================

  function getCurrentLearnLine() {
    if (!state.learn.active || !state.learn.lines.length) return null;
    return state.learn.lines[state.learn.lineIdx] || null;
  }

  function updateLearnProgressBar() {
    var line = getCurrentLearnLine();
    if (!line || !dom.learnProgressWrap) return;

    var userTotal = 0;
    var userDone = 0;
    for (var i = 0; i < line.steps.length; i++) {
      if (line.steps[i].color === state.learn.userSide) {
        userTotal++;
        if (i < state.learn.stepIdx) userDone++;
      }
    }
    var pct = userTotal > 0 ? Math.round((userDone / userTotal) * 100) : 100;
    dom.learnProgressLabel.textContent =
      (state.learn.drillMode ? 'Praticar' : 'Aprender') + ' • ' + line.name + ' (' + userDone + '/' + userTotal + ' jogadas)';
    dom.learnProgressPct.textContent = pct + '%';
    dom.learnProgressFill.style.width = pct + '%';
  }

  function setLearnBubble(tone, text, cta, subText) {
    dom.crBubble.className = 'chessreps-bubble' + (tone ? ' chessreps-bubble--' + tone : '');
    dom.crBubbleText.textContent = text || '';
    dom.crBubbleCta.textContent = cta || '';
    if (subText) {
      dom.crBubbleSub.textContent = subText;
      dom.crBubbleSub.hidden = false;
    } else {
      dom.crBubbleSub.hidden = true;
    }
  }

  function startLearnMode(openingId, lineIndex, drillMode) {
    var op = state.engine.getOpening(openingId);
    if (!op) return;

    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    closeMobileSheets();
    clearMoveBadgeOnBoard();
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.botTimer);
    clearTimeout(state.learn.oppTimer);

    var lines = getFilteredLearnLines(op.id);
    if (!lines.length) return;

    state.selectedOpeningId = op.id;
    state.userSide = op.side;
    state.learn.active = true;
    state.learn.drillMode = !!drillMode;
    state.learn.openingId = op.id;
    state.learn.lines = lines;
    state.learn.lineIdx = Math.max(0, Math.min(lineIndex || 0, lines.length - 1));
    state.learn.userSide = op.side;
    state.learn.completed = false;

    setLeftTab('openings');
    renderOpeningsList();
    renderActiveOpeningBox();

    dom.crOpeningTitle.textContent = op.name;
    dom.crVariationSelect.innerHTML = lines.map(function (ln, idx) {
      var doneMark = isLineCompleted(op.id, ln.id) ? '[OK] ' : '';
      return '<option value="' + idx + '">' + escapeHtml(doneMark + ln.name) + '</option>';
    }).join('');
    dom.crVariationSelect.value = String(state.learn.lineIdx);

    dom.learnProgressWrap.hidden = false;
    dom.chessrepsPanel.hidden = false;
    dom.coachCard.hidden = true;
    updateEvalBar(20);

    setOrientation(op.side === 'b' ? 'black' : 'white');
    loadLearnLine(state.learn.lineIdx);
    setTimeout(function () {
      if (state.board) {
        state.board.resize();
        refreshBoardSquareStates();
        syncOverlayToBoard();
      }
    }, 60);
  }

  function exitLearnMode(restoreCoach) {
    clearTimeout(state.learn.oppTimer);
    state.learn.active = false;
    state.learn.completed = false;
    dom.learnProgressWrap.hidden = true;
    dom.chessrepsPanel.hidden = true;
    dom.coachCard.hidden = false;
    if (!state.review.active && !state.prefs.evalBar) {
      dom.evalBar.hidden = true;
    }
    if (restoreCoach !== false) {
      updateAnalysisAndArrows();
      setCoachCard({
        status: 'neutral',
        badge: 'Estudo Ativo',
        title: 'Saiu do Modo Aprender',
        message: 'Você pode continuar jogando livremente desta posição ou escolher outra abertura.'
      });
    }
    setTimeout(function () {
      if (state.board) {
        state.board.resize();
        refreshBoardSquareStates();
        syncOverlayToBoard();
      }
    }, 50);
  }

  function loadLearnLine(lineIdx) {
    clearTimeout(state.learn.oppTimer);
    state.learn.lineIdx = Math.max(0, Math.min(lineIdx, state.learn.lines.length - 1));
    state.learn.stepIdx = 0;
    state.learn.completed = false;
    state.learn.correctMoves = 0;
    state.learn.wrongAttempts = 0;
    dom.crVariationSelect.value = String(state.learn.lineIdx);
    dom.btnCrNextVar.hidden = true;

    dom.crModeBadge.textContent = state.learn.drillMode ? 'Praticar' : 'Aprender';
    dom.btnCrToggleDrill.textContent = state.learn.drillMode ? 'Modo Aprender' : 'Praticar (Memória)';

    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;
    state.customStartFen = null;
    state.game = new global.Chess();
    state.history = [];
    state.viewPly = 0;
    state.redoStack = [];
    state.board.position('start', false);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
    updateEvalBar(20);
    updateLearnProgressBar();

    // "Pular início repetido" (estilo Chessreps): se ativado e já completou 1+ linha, pula direto até a ramificação!
    if (state.prefs.skipSharedStart && state.learn.lineIdx > 0 && hasAnyCompletedLine(state.learn.openingId)) {
      var mainLine = state.learn.lines[0];
      var curLine = state.learn.lines[state.learn.lineIdx];
      if (mainLine && curLine) {
        var shared = 0;
        var limit = Math.min(mainLine.steps.length, curLine.steps.length);
        while (shared < limit && mainLine.steps[shared].uci === curLine.steps[shared].uci) {
          shared++;
        }
        // Recua 1 se o ponto de ramificação for exatamente a vez do usuário, mantendo contexto do lance anterior
        var skipTo = Math.min(shared, Math.max(0, curLine.steps.length - 2));
        if (skipTo >= 2) {
          jumpLearnToStep(skipTo);
          showToast('Pulou os ' + skipTo + ' meios-lances em comum até a ramificação.');
          return;
        }
      }
    }

    advanceLearnState();
  }

  function advanceLearnState() {
    var line = getCurrentLearnLine();
    if (!line) return;

    updateLearnProgressBar();
    updateEvalBar(state.engine.evaluateStatic(state.game.fen()));
    updateTransportDeck();

    if (state.learn.stepIdx >= line.steps.length) {
      state.learn.completed = true;
      markLineCompleted(state.learn.openingId, line.id);
      if (dom.crVariationSelect && dom.crVariationSelect.options[state.learn.lineIdx]) {
        var optEl = dom.crVariationSelect.options[state.learn.lineIdx];
        if (optEl.textContent.indexOf('[OK] ') !== 0) optEl.textContent = '[OK] ' + optEl.textContent;
      }
      state.arrows.setSuggestions([]);
      var hasNextVar = state.learn.lineIdx + 1 < state.learn.lines.length;
      dom.btnCrNextVar.hidden = !hasNextVar;
      SoundFX.brilliant();
      launchConfetti();
      setLearnBubble(
        'complete',
        'Parabéns! Você completou 100% da variação ' + line.name + '.',
        hasNextVar ? 'Pronto para a próxima variação de Campeonato Mundial?' : 'Você dominou todas as variações desta abertura!',
        'Referência real: ' + line.championRef
      );
      return;
    }

    var nextStep = line.steps[state.learn.stepIdx];
    dom.btnCrNextVar.hidden = true;

    // Se for a vez do adversário na abertura, o tabuleiro joga automaticamente para você responder!
    if (nextStep.color !== state.learn.userSide) {
      state.arrows.setSuggestions([]);
      state.learn.oppTimer = setTimeout(function () {
        if (!state.learn.active) return;
        commitMove(
          { from: nextStep.from, to: nextStep.to, promotion: nextStep.promotion },
          { isLearnInternal: true, animate: true }
        );
        state.learn.stepIdx++;
        advanceLearnState();
      }, state.learn.stepIdx === 0 ? 320 : 620);
      return;
    }

    // É a vez do usuário jogar!
    var prevStep = state.learn.stepIdx > 0 ? line.steps[state.learn.stepIdx - 1] : null;
    var contextText = prevStep
      ? 'O oponente jogou ' + prevStep.sanPT + '. ' + nextStep.comment
      : nextStep.comment;

    var alreadyMastered = isLineCompleted(state.learn.openingId, line.id);
    var notesMode = state.prefs.coachNotes || 'auto';
    var showFullNote = notesMode === 'every' || (notesMode === 'auto' && !alreadyMastered);

    if (state.learn.drillMode) {
      state.arrows.setSuggestions([]);
      setLearnBubble(
        '',
        prevStep
          ? 'O oponente respondeu com ' + prevStep.sanPT + '. Tente lembrar qual é a melhor jogada da sua abertura nesta posição.'
          : 'Sua vez de começar a variação! Tente lembrar a melhor jogada inicial.',
        'Faça seu lance no tabuleiro (ou clique em Dica).',
        'Referência: ' + line.championRef
      );
      dom.suggestionsSourceTag.textContent = 'Modo Praticar (Memória)';
      dom.suggestionsSourceTag.className = 'source-pill';
      dom.suggestionsList.innerHTML = '<div class="suggestions-empty">Resposta oculta no Modo Praticar. Tente lembrar ou clique em Dica.</div>';
    } else {
      // Modo Aprender guiado: respeita preferência de Setas ('off' | 'notes' | 'always') e Notas do Coach!
      var learnSuggestion = {
        uci: nextStep.uci,
        from: nextStep.from,
        to: nextStep.to,
        sanPT: nextStep.sanPT,
        tier: 'book',
        isBook: true,
        bookRole: 'main',
        source: 'book',
        reason: nextStep.comment
      };
      var showArrowHere = state.prefs.arrowsMode === 'always' || (state.prefs.arrowsMode === 'notes' && showFullNote);
      state.arrows.setSuggestions(showArrowHere ? [learnSuggestion] : []);
      setLearnBubble(
        '',
        showFullNote
          ? contextText
          : (prevStep ? 'O oponente jogou ' + prevStep.sanPT + '. (Clique em Dica para ver a explicação)' : 'Sua vez! (Clique em Dica para ver a explicação)'),
        nextStep.actionText,
        'Referência: ' + line.championRef
      );
      dom.suggestionsSourceTag.textContent = 'Livro • Variação Guiada';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--book';
      renderSuggestionCards([learnSuggestion]);
    }
  }

  function handleLearnModeUserMove(moveParams, options) {
    var line = getCurrentLearnLine();
    if (!line || state.learn.completed) {
      exitLearnMode(true);
      return commitMove(moveParams, options);
    }

    var expected = line.steps[state.learn.stepIdx];
    if (!expected || expected.color !== state.learn.userSide) {
      return null;
    }

    // Valida legalidade sem alterar ainda o estado
    var testSim = new global.Chess(state.game.fen());
    var testMove = testSim.move(moveParams);
    if (!testMove) return null;

    var playedUci = global.ChessUtils.moveToUci(testMove);
    var playedSanPT = global.ChessUtils.formatSanPT(testMove.san);

    if (playedUci === expected.uci) {
      state.learn.correctMoves = (state.learn.correctMoves || 0) + 1;
      // ACERTOU! Executa o lance, marca o selo de Livro estilo Chess.com, explica o porquê e avança
      var committed = commitMove(moveParams, {
        isLearnInternal: true,
        syncBoard: options.syncBoard,
        animate: options.animate
      });
      setMoveBadgeOnBoard(expected.to, 'book');
      state.learn.stepIdx++;
      updateLearnProgressBar();
      updateEvalBar(state.engine.evaluateStatic(state.game.fen()));

      setLearnBubble(
        'correct',
        'Um lance de abertura convencional. ' + expected.comment,
        expected.sanPT + ' é um lance de livro.',
        'Preparando resposta teórica...'
      );

      state.learn.oppTimer = setTimeout(function () {
        if (state.learn.active) advanceLearnState();
      }, 680);
      return committed;
    }

    // ERROU o lance da variante -> feedback simples e amigável explicando o porquê + snapback!
    state.learn.wrongAttempts = (state.learn.wrongAttempts || 0) + 1;
    updateReviewAccuracyThermometer(null);
    SoundFX.error();
    clearSelection();
    if (options.syncBoard !== false) {
      state.board.position(state.game.fen(), false);
    }

    setLearnBubble(
      'wrong',
      'Você tentou ' + playedSanPT + ', mas nesta variação o plano é outro: ' + expected.comment,
      state.learn.drillMode
        ? 'Tente novamente ou clique em Dica para ver a jogada recomendada.'
        : 'Tente novamente: ' + expected.actionText,
      'Seta dourada mostra a melhor jogada recomendada.'
    );

    if (!state.learn.drillMode) {
      state.arrows.setCorrectionArrow(expected);
    }
    return null;
  }

  function showLearnHint() {
    var line = getCurrentLearnLine();
    if (!line || state.learn.completed) return;
    var expected = line.steps[state.learn.stepIdx];
    if (!expected) return;
    state.arrows.setCorrectionArrow(expected);
    setLearnBubble(
      'correct',
      'Dica: ' + expected.comment,
      expected.actionText,
      'Seta dourada destacada no tabuleiro.'
    );
  }

  function jumpLearnToStep(targetIdx) {
    var line = getCurrentLearnLine();
    if (!line) return;
    clearTimeout(state.learn.oppTimer);
    var clamped = Math.max(0, Math.min(targetIdx, line.steps.length));
    state.learn.stepIdx = clamped;
    state.learn.completed = false;

    state.customStartFen = null;
    state.game = new global.Chess();
    state.history = [];
    for (var i = 0; i < clamped; i++) {
      var st = line.steps[i];
      var mv = state.game.move({ from: st.from, to: st.to, promotion: st.promotion });
      if (!mv) break;
      state.history.push({
        from: mv.from,
        to: mv.to,
        san: mv.san,
        sanPT: global.ChessUtils.formatSanPT(mv.san),
        promotion: mv.promotion || null,
        flags: mv.flags,
        piece: mv.piece,
        captured: mv.captured || null,
        color: mv.color,
        fenAfter: state.game.fen()
      });
    }
    state.viewPly = state.history.length;
    state.board.position(state.game.fen(), true);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
    advanceLearnState();
  }

  function stopPlayback(updateUi) {
    if (state.playback.timer) {
      clearTimeout(state.playback.timer);
      state.playback.timer = null;
    }
    var wasActive = state.playback.active;
    state.playback.active = false;
    state.playback.paused = false;
    state.playback.openingId = null;
    syncPlaybackButtonsUI();
    if (wasActive && updateUi) {
      updateMoveHistoryUI();
      updateAnalysisAndArrows();
    }
  }

  function pausePlayback() {
    if (!state.playback.active || state.playback.paused) return;
    clearTimeout(state.playback.timer);
    state.playback.timer = null;
    state.playback.paused = true;
    syncPlaybackButtonsUI();
    updateMoveHistoryUI();
    updateAnalysisAndArrows(); // Mostra as setas teóricas enquanto pausado!
  }

  function resumePlayback() {
    if (!state.playback.active || !state.playback.paused) return;
    state.playback.paused = false;
    syncPlaybackButtonsUI();
    updateMoveHistoryUI();
    state.arrows.setSuggestions([]);
    state.playback.timer = setTimeout(function () {
      runNextPlaybackStep(false);
    }, 180);
  }

  function togglePausePlayback() {
    if (!state.playback.active) return;
    if (state.playback.paused) resumePlayback();
    else pausePlayback();
  }

  function runNextPlaybackStep(singleStepOnly) {
    var pb = state.playback;
    var op = state.engine.getOpening(pb.openingId);
    if (!pb.active || !op) return;

    if (pb.currentIdx >= pb.targetPlies) {
      stopPlayback(false);
      setCoachCard({
        status: 'best',
        badge: 'Abertura Formada',
        title: op.name + ' pronta para jogar!',
        message:
          'Os ' + pb.targetPlies + ' meios-lances principais foram reproduzidos. Continue jogando desta posição seguindo as setas teóricas ou clique em "Treinar do lance 1".'
      });
      updateMoveHistoryUI();
      updateAnalysisAndArrows();
      if (isBotTurn() && !global.ChessUtils.isGameOver(state.game)) {
        scheduleBotMove(650);
      }
      return;
    }

    var pbSteps = (pb.steps && pb.steps.length) ? pb.steps : null;
    var stepObj = pbSteps ? pbSteps[pb.currentIdx] : null;
    var uci = stepObj ? stepObj.uci : op.uci[pb.currentIdx];
    var stepComment = stepObj ? stepObj.comment : ((op.steps && op.steps[pb.currentIdx] && op.steps[pb.currentIdx].comment) || 'Lance principal da linha teórica.');
    var parts = global.ChessUtils.uciToParts(uci);

    var moveRes = commitMove(parts, { isDemo: true, animate: true });
    if (!moveRes) {
      stopPlayback(true);
      return;
    }

    var sanPT = global.ChessUtils.formatSanPT(moveRes.san);
    var moveNo = Math.floor(pb.currentIdx / 2) + 1;
    var moveLabel = pb.currentIdx % 2 === 0 ? moveNo + '. ' + sanPT : moveNo + '... ' + sanPT;

    pb.currentIdx++;

    setCoachCard({
      status: 'good',
      badge: 'Demonstração ' + pb.currentIdx + '/' + pb.targetPlies,
      title: (pb.variationLabel || op.name) + ' — ' + moveLabel,
      message: stepComment
    });

    if (singleStepOnly || pb.paused) {
      if (pb.currentIdx >= pb.targetPlies) {
        runNextPlaybackStep(false); // conclui imediatamente
        return;
      }
      updateTransportDeck();
      updateAnalysisAndArrows();
      return;
    }

    updateTransportDeck();
    pb.timer = setTimeout(function () {
      runNextPlaybackStep(false);
    }, pb.speedMs);
  }

  function applyAutoOrientation(op) {
    if (!op) return;
    // Sempre ajusta a cor do usuário para a cor real da abertura (ex.: Caro-Kann = Pretas, IA = Brancas!)
    state.userSide = op.side;
    if (state.mode === 'bot-w' || state.mode === 'bot-b') {
      var matchingBotMode = op.side === 'b' ? 'bot-b' : 'bot-w';
      if (state.mode !== matchingBotMode) {
        state.mode = matchingBotMode;
      }
    }
    if (dom.chkAutoFlip.checked) {
      var desired = op.side === 'b' ? 'black' : 'white';
      if (state.orientation !== desired) {
        setOrientation(desired);
      }
    }
    syncModeButtonsUI();
    updatePlayerStrips();
    updateBotMatchStatusBar();
    renderBotsPanel();
  }

  function selectOpening(openingId) {
    var op = state.engine.getOpening(openingId);
    if (!op) return;

    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    closeMobileSheets();
    clearMoveBadgeOnBoard();
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.openingLockedTimer);
    clearTimeout(state.botTimer);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;

    state.selectedOpeningId = op.id;
    state.selectedVariationIdx = 0;
    state.customStartFen = null;
    renderOpeningsList();
    renderActiveOpeningBox();
    applyAutoOrientation(op);

    var forceRestart = !dom.chkSmartSwitch.checked || state.openingPracticeMode === 'locked';
    var compatiblePly = !forceRestart ? state.engine.getMainLinePlyForFen(op.id, state.game.fen()) : -1;

    // NÃO inicia a demo automaticamente! Prepara o caminho guiado para VOCÊ jogar a abertura no tabuleiro.
    if (compatiblePly <= 0) {
      state.game = new global.Chess();
      state.history = [];
      state.viewPly = 0;
      state.redoStack = [];
      state.lastDeviation = null;
      state.board.position('start', true);
      refreshBoardSquareStates();
      updatePlayerStrips();
      updateMoveHistoryUI();
    }

    if (state.openingPracticeMode === 'locked' && state.mode === 'study') {
      syncOpeningLockedGuidance();
      return;
    }

    var nodeNow = state.engine.getBookNode(op.id, state.game.fen());
    var nextHint = (nodeNow && nodeNow.best)
      ? ' Próximo lance do caminho: ' + nodeNow.best.sanPT + ' (' + nodeNow.best.from + ' → ' + nodeNow.best.to + ').'
      : '';
    var sideLabel = op.side === 'b' ? 'Pretas' : 'Brancas';
    var oppLabel = op.side === 'b' ? 'Brancas' : 'Pretas';

    if (state.mode === 'bot-w' || state.mode === 'bot-b') {
      var bot = getSelectedBotProfile();
      setCoachCard({
        status: 'book',
        badge: 'Livro • ' + op.shortName + ' vs ' + bot.shortName,
        title: op.name + ' — Você de ' + sideLabel + ', IA de ' + oppLabel,
        message: isBotTurn()
          ? bot.shortName + ' vai abrir jogando de ' + oppLabel + ' seguindo o livro de aberturas. Jogue a partida completa até o fim.'
          : 'Sua vez de jogar a ' + op.name + ' seguindo os lances de Livro.' + nextHint
      });
      if (isBotTurn() && !global.ChessUtils.isGameOver(state.game)) {
        dom.suggestionsSourceTag.textContent = bot.shortName + ' pensando...';
        dom.suggestionsSourceTag.className = 'source-pill source-pill--engine';
        scheduleBotMove(380);
      } else {
        updateAnalysisAndArrows();
      }
    } else {
      setCoachCard({
        status: 'book',
        badge: 'Livro • ' + op.eco,
        title: op.name + ' pronta para você jogar',
        message:
          (compatiblePly > 0 ? 'Posição compatível mantida. ' : '') +
          'Siga as setas marrons de Livro para jogar os lances de abertura convencionais passo a passo.' + nextHint +
          ' Clique em "vs IA" abaixo para enfrentar o Bot de ' + oppLabel + ' até o fim da partida, ou em "Reproduzir" se quiser ver a demo.'
      });
      updateAnalysisAndArrows();
    }
  }

  function startOpeningPlayback(openingId, resetFirst, startPly) {
    var op = state.engine.getOpening(openingId);
    if (!op) return;

    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    closeMobileSheets();
    clearMoveBadgeOnBoard();
    stopPlayback(false);
    clearTimeout(state.botTimer);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;

    if (resetFirst) {
      state.game = new global.Chess();
      state.history = [];
      state.viewPly = 0;
      state.redoStack = [];
      state.board.position('start', false);
      refreshBoardSquareStates();
      updatePlayerStrips();
      updateMoveHistoryUI();
    }

    var activeVarLine = getActiveVariationLine();
    var demoSteps = (activeVarLine && activeVarLine.steps && activeVarLine.steps.length) ? activeVarLine.steps : null;
    var currentIdx = typeof startPly === 'number' ? startPly : state.viewPly;
    var targetPlies = demoSteps
      ? (state.selectedVariationIdx > 0 ? demoSteps.length : Math.min(op.demoPlies || 8, demoSteps.length))
      : Math.min(op.demoPlies || 8, op.uci.length);

    if (currentIdx >= targetPlies) {
      updateAnalysisAndArrows();
      return;
    }

    state.playback.active = true;
    state.playback.paused = false;
    state.playback.openingId = op.id;
    state.playback.steps = demoSteps;
    state.playback.variationLabel = (activeVarLine && state.selectedVariationIdx > 0) ? getVariationShortLabel(activeVarLine) : op.name;
    state.playback.currentIdx = currentIdx;
    state.playback.targetPlies = targetPlies;

    state.arrows.setSuggestions([]);
    syncPlaybackButtonsUI();
    updateMoveHistoryUI();

    state.playback.timer = setTimeout(function () {
      runNextPlaybackStep(false);
    }, resetFirst ? 260 : 180);
  }

  function practiceOpeningFromStart(openingId) {
    var op = state.engine.getOpening(openingId);
    if (!op) return;

    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    closeMobileSheets();
    clearMoveBadgeOnBoard();
    stopPlayback(false);
    clearTimeout(state.botTimer);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;

    setLeftTab('openings');
    state.selectedOpeningId = op.id;
    renderOpeningsList();
    renderActiveOpeningBox();

    state.customStartFen = null;
    state.game = new global.Chess();
    state.history = [];
    state.viewPly = 0;
    state.redoStack = [];
    state.lastDeviation = null;
    state.board.position('start', true);

    applyAutoOrientation(op);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }

    setCoachCard({
      status: 'best',
      badge: 'Modo Treino',
      title: 'Treine a ' + op.name + ' desde o lance 1!',
      message: 'Execute os lances no tabuleiro. Se você sair da linha teórica, exibiremos um aviso explicando qual era o lance correto.'
    });
    updateAnalysisAndArrows();

    if (isBotTurn()) {
      scheduleBotMove(500);
    }
  }

  // ==========================================================================
  // HISTÓRICO DE PARTIDAS DO CHESS.COM (PRECISÃO OFICIAL CHESS.COM + CACHE CAPS2)
  // ==========================================================================

  var GAME_ACC_CACHE_KEY = 'xadrez_game_caps_cache_v1';
  var gameAccCacheMem = null;
  var historyAccBatchState = { running: false, cancelHandle: null, calcGameId: null };

  function loadGameAccCache() {
    if (gameAccCacheMem) return gameAccCacheMem;
    try {
      var raw = global.localStorage && global.localStorage.getItem(GAME_ACC_CACHE_KEY);
      gameAccCacheMem = raw ? JSON.parse(raw) : {};
      if (!gameAccCacheMem || typeof gameAccCacheMem !== 'object') gameAccCacheMem = {};
    } catch (e) {
      gameAccCacheMem = {};
    }
    return gameAccCacheMem;
  }

  function saveGameAccToCache(gameId, userAcc, oppAcc, userPerfElo) {
    if (!gameId || typeof userAcc !== 'number' || isNaN(userAcc)) return;
    var cache = loadGameAccCache();
    cache[gameId] = {
      userAcc: Number(userAcc.toFixed(1)),
      oppAcc: typeof oppAcc === 'number' && !isNaN(oppAcc) ? Number(oppAcc.toFixed(1)) : null,
      userPerfElo: userPerfElo || null,
      ts: Date.now()
    };
    try {
      if (global.localStorage) {
        global.localStorage.setItem(GAME_ACC_CACHE_KEY, JSON.stringify(cache));
      }
    } catch (e) { /* ignore quota */ }
  }

  function getGameDisplayAccuracy(g) {
    if (!g) return null;
    if (g.chessComAcc) {
      var uOff = g.userColor === 'w' ? g.chessComAcc.white : g.chessComAcc.black;
      var oOff = g.userColor === 'w' ? g.chessComAcc.black : g.chessComAcc.white;
      if (typeof uOff === 'number' && isFinite(uOff) && uOff > 0) {
        return {
          userAcc: Number(uOff.toFixed(1)),
          oppAcc: (typeof oOff === 'number' && isFinite(oOff) && oOff > 0) ? Number(oOff.toFixed(1)) : null,
          isOfficial: true
        };
      }
    }
    var cache = loadGameAccCache();
    var c = g.id ? cache[g.id] : null;
    if (c && typeof c.userAcc === 'number' && isFinite(c.userAcc)) {
      return {
        userAcc: c.userAcc,
        oppAcc: c.oppAcc,
        userPerfElo: c.userPerfElo || null,
        isOfficial: false
      };
    }
    return null;
  }

  function calculateSingleHistoryGameAcc(targetGame, onDone) {
    if (!targetGame || !global.GameReviewer || !state.engine) {
      if (onDone) onDone(false);
      return;
    }
    historyAccBatchState.calcGameId = targetGame.id;
    renderChessComGamesPanel();
    historyAccBatchState.cancelHandle = global.GameReviewer.analyzeGameAsync(
      targetGame,
      state.engine,
      {
        username: getActiveUsername(),
        perspective: targetGame.userColor,
        compareOpeningId: 'auto'
      },
      null,
      function (report) {
        historyAccBatchState.calcGameId = null;
        historyAccBatchState.cancelHandle = null;
        if (report && typeof report.userAccuracy === 'number') {
          saveGameAccToCache(targetGame.id, report.userAccuracy, report.opponentAccuracy, report.userPerfElo);
        }
        renderChessComGamesPanel();
        if (onDone) onDone(true);
      },
      function () {
        historyAccBatchState.calcGameId = null;
        historyAccBatchState.cancelHandle = null;
        renderChessComGamesPanel();
        if (onDone) onDone(false);
      }
    );
  }

  function toggleBatchHistoryAccCalculation() {
    if (historyAccBatchState.running) {
      historyAccBatchState.running = false;
      if (historyAccBatchState.cancelHandle) {
        historyAccBatchState.cancelHandle.cancel();
        historyAccBatchState.cancelHandle = null;
      }
      historyAccBatchState.calcGameId = null;
      renderChessComGamesPanel();
      showToast('Cálculo de precisão em lote interrompido.');
      return;
    }

    var games = state.chessComGames || [];
    var pending = games.filter(function (g) { return !getGameDisplayAccuracy(g); });
    if (!pending.length) {
      showToast('Todas as partidas do histórico já têm precisão exibida!');
      return;
    }

    historyAccBatchState.running = true;
    var idx = 0;

    function runNext() {
      if (!historyAccBatchState.running || idx >= pending.length) {
        var finished = historyAccBatchState.running;
        historyAccBatchState.running = false;
        historyAccBatchState.calcGameId = null;
        renderChessComGamesPanel();
        if (finished) showToast('Precisão CAPS2 (modelo Chess.com) calculada para todas as partidas!');
        return;
      }
      var g = pending[idx];
      if (dom.calcAllHistoryAccLabel) {
        dom.calcAllHistoryAccLabel.textContent = 'Calculando precisão ' + (idx + 1) + '/' + pending.length + ' (clique p/ parar)';
      }
      calculateSingleHistoryGameAcc(g, function () {
        idx++;
        if (historyAccBatchState.running) {
          setTimeout(runNext, 25);
        }
      });
    }

    runNext();
  }

  function renderChessComGamesPanel() {
    var games = state.chessComGames || [];
    dom.gamesCountBadge.textContent = String(games.length);

    // Atualiza botão de cálculo em lote das partidas sem precisão oficial no Chess.com
    var pendingAccCount = 0;
    var accSumHist = 0, accCntHist = 0, officialCnt = 0;
    for (var p = 0; p < games.length; p++) {
      var da = getGameDisplayAccuracy(games[p]);
      if (da) {
        accSumHist += da.userAcc;
        accCntHist++;
        if (da.isOfficial) officialCnt++;
      } else {
        pendingAccCount++;
      }
    }
    if (dom.btnCalcAllHistoryAcc) {
      dom.btnCalcAllHistoryAcc.hidden = games.length === 0 || (pendingAccCount === 0 && !historyAccBatchState.running);
      if (!historyAccBatchState.running && dom.calcAllHistoryAccLabel) {
        dom.calcAllHistoryAccLabel.textContent = 'Calcular precisão CAPS2 (' + pendingAccCount + ' pendente' + (pendingAccCount === 1 ? '' : 's') + ')';
      }
    }

    // Resumo de Elo e desempenho recente
    if (games.length > 0 || state.chessComStats) {
      var wins = 0, losses = 0, draws = 0;
      for (var i = 0; i < games.length; i++) {
        if (games[i].outcome === 'win') wins++;
        else if (games[i].outcome === 'loss') losses++;
        else draws++;
      }

      var eloSnippets = [];
      if (state.chessComStats) {
        if (state.chessComStats.chess_rapid && state.chessComStats.chess_rapid.last) {
          eloSnippets.push('Rápidas: <strong>' + state.chessComStats.chess_rapid.last.rating + '</strong>');
        }
        if (state.chessComStats.chess_blitz && state.chessComStats.chess_blitz.last) {
          eloSnippets.push('Blitz: <strong>' + state.chessComStats.chess_blitz.last.rating + '</strong>');
        }
        if (state.chessComStats.chess_bullet && state.chessComStats.chess_bullet.last) {
          eloSnippets.push('Bullet: <strong>' + state.chessComStats.chess_bullet.last.rating + '</strong>');
        }
      }

      var avgAccHtml = accCntHist > 0
        ? '<div class="games-summary-acc">' +
            '<span>Precisão média (' + accCntHist + '/' + games.length + '):</span>' +
            '<strong>' + escapeHtml(formatAccPct(accSumHist / accCntHist)) + '</strong>' +
            (officialCnt > 0 ? '<small>' + officialCnt + ' oficial Chess.com</small>' : '') +
          '</div>'
        : '';

      dom.gamesSummaryStrip.innerHTML =
        (eloSnippets.length ? '<div>' + eloSnippets.join(' &bull; ') + '</div>' : '') +
        (games.length
          ? '<div class="games-summary-stats">' +
              '<span>Últimas ' + games.length + ' partidas:</span>' +
              '<span>' +
                '<span class="wdl-tag wdl-tag--win">' + wins + 'V</span> ' +
                '<span class="wdl-tag wdl-tag--draw">' + draws + 'E</span> ' +
                '<span class="wdl-tag wdl-tag--loss">' + losses + 'D</span>' +
              '</span>' +
            '</div>' + avgAccHtml
          : '<span class="games-summary-text">Nenhuma partida recente encontrada nos últimos 2 meses.</span>');
    } else if (state.chessComFailed) {
      dom.gamesSummaryStrip.innerHTML =
        '<span class="games-summary-text">Não foi possível consultar a API do Chess.com agora. Você ainda pode colar qualquer PGN para revisar!</span>';
    }

    // Filtra partidas
    var filtered = games.filter(function (g) {
      if (state.gameFilter === 'loss') return g.outcome === 'loss';
      if (state.gameFilter === 'win') return g.outcome === 'win';
      if (state.gameFilter === 'rapid') return g.timeClass === 'rapid';
      if (state.gameFilter === 'blitz') return g.timeClass === 'blitz';
      return true;
    });

    if (!filtered.length) {
      if (state.chessComFailed || games.length === 0) {
        dom.chesscomGamesList.innerHTML =
          '<div class="games-empty-state">' +
            '<span>' + (state.chessComFailed
              ? 'Sem acesso à API do Chess.com no momento (offline ou bloqueio de rede).'
              : 'Nenhuma partida recente de xadrez padrão encontrada para <strong>' + escapeHtml(getActiveUsername()) + '</strong>.') + '</span>' +
            '<button type="button" id="btnEmptyLoadSample" class="btn btn--primary btn--sm">' + uiIcon('search', 14) + ' Testar Revisão com partida exemplo</button>' +
          '</div>';
        var sampleBtn = document.getElementById('btnEmptyLoadSample');
        if (sampleBtn) {
          sampleBtn.addEventListener('click', function () {
            startGameReview(global.GameReviewer.SAMPLE_REVIEW_PGN, {
              sourceId: 'sample',
              perspective: 'w',
              compareOpeningId: 'auto'
            });
          });
        }
      } else {
        dom.chesscomGamesList.innerHTML =
          '<div class="games-empty-state">Nenhuma partida corresponde a este filtro.</div>';
      }
      return;
    }

    var outcomePt = { win: 'Vitória', loss: 'Derrota', draw: 'Empate' };

    dom.chesscomGamesList.innerHTML = filtered.map(function (g) {
      var isReviewing = state.review.active && state.review.sourceId === g.id;
      var isCalcNow = historyAccBatchState.calcGameId === g.id;
      var openingLabel = g.ecoName
        ? (g.ecoCode ? g.ecoCode + ' • ' + g.ecoName : g.ecoName)
        : (g.ecoCode ? 'ECO ' + g.ecoCode : 'Partida padrão');

      var dispAcc = getGameDisplayAccuracy(g);
      var accRowHtml;
      if (dispAcc) {
        var accTone = getAccThermTone(dispAcc.userAcc);
        var srcLbl = dispAcc.isOfficial ? 'Chess.com' : 'CAPS2';
        var srcTip = dispAcc.isOfficial
          ? ('Precisão oficial registrada no servidor do Chess.com — Você: ' + formatAccPct(dispAcc.userAcc) + (dispAcc.oppAcc !== null ? ' • Oponente: ' + formatAccPct(dispAcc.oppAcc) : ''))
          : ('Precisão calculada no modelo CAPS2 do Chess.com — Você: ' + formatAccPct(dispAcc.userAcc) + (dispAcc.oppAcc !== null ? ' • Oponente: ' + formatAccPct(dispAcc.oppAcc) : ''));
        accRowHtml =
          '<div class="game-item__acc-row" title="' + escapeHtml(srcTip) + '">' +
            '<span class="game-acc-source' + (dispAcc.isOfficial ? ' is-official' : '') + '">' + srcLbl + '</span>' +
            '<strong class="game-acc-score ' + accTone + '">' + escapeHtml(formatAccPct(dispAcc.userAcc)) + '</strong>' +
            (dispAcc.oppAcc !== null ? '<span class="game-acc-opp">vs ' + escapeHtml(formatAccPct(dispAcc.oppAcc)) + '</span>' : '') +
          '</div>';
      } else {
        accRowHtml =
          '<div class="game-item__acc-row game-item__acc-row--empty">' +
            '<span class="game-acc-missing">' + (isCalcNow ? 'Calculando CAPS2...' : 'Sem precisão no Chess.com') + '</span>' +
            (!isCalcNow
              ? '<button type="button" class="game-acc-calc-btn" data-calc-acc-game-id="' + escapeHtml(g.id) + '" title="Calcular agora a precisão no modelo CAPS2 do Chess.com">Calcular</button>'
              : '') +
          '</div>';
      }

      return (
        '<article class="game-item-card game-item-card--' + g.outcome + (isReviewing ? ' is-reviewing' : '') + '">' +
          '<div class="game-item__top">' +
            '<div class="game-item__opp">' +
              '<span class="side-dot side-dot--' + g.userColor + '" title="Você jogou de ' + (g.userColor === 'w' ? 'Brancas' : 'Pretas') + '"></span>' +
              '<span class="game-item__opp-name">vs ' + escapeHtml(g.opponentName) + '</span>' +
              (g.opponentRating ? '<span class="game-item__elo">(' + g.opponentRating + ')</span>' : '') +
            '</div>' +
            '<span class="game-outcome-pill game-outcome-pill--' + g.outcome + '">' + outcomePt[g.outcome] + '</span>' +
          '</div>' +
          accRowHtml +
          '<div class="game-item__meta">' +
            '<span>' + escapeHtml(g.timeLabel) + (g.userRating ? ' • Seu Elo: ' + g.userRating : '') + '</span>' +
            '<span>' + formatUnixDate(g.endTime) + '</span>' +
          '</div>' +
          '<div class="game-item__opening" title="' + escapeHtml(openingLabel + ' — ' + g.endReason) + '">' +
            escapeHtml(openingLabel) + ' • ' + escapeHtml(g.endReason) +
          '</div>' +
          '<div class="game-item__actions">' +
            '<a class="game-ext-link" href="' + escapeHtml(g.url) + '" target="_blank" rel="noopener noreferrer">Ver no Chess.com ↗</a>' +
            '<button type="button" class="btn btn--primary btn--xs" data-review-game-id="' + escapeHtml(g.id) + '">' +
              (isReviewing ? uiIcon('check', 13) + ' Em revisão' : uiIcon('search', 13) + ' Revisar') +
            '</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  // ==========================================================================
  // REVISÃO COMPLETA DE PARTIDA (GAME REVIEW)
  // ==========================================================================

  function populateReviewOpeningDropdown() {
    if (!dom.reviewOpeningSelect) return;
    var openings = state.engine.getAllOpenings();
    var html = ['<option value="auto">Automática (detectada)</option>'];
    for (var i = 0; i < openings.length; i++) {
      html.push('<option value="' + openings[i].id + '">' + escapeHtml(openings[i].name) + ' (' + openings[i].eco + ')</option>');
    }
    dom.reviewOpeningSelect.innerHTML = html.join('');
  }

  function setReviewHistoryDrawer(open) {
    var isOpen = !!open && document.body.classList.contains('review-focus-mode');
    state.review.historyDrawerOpen = isOpen;
    document.body.classList.toggle('review-drawer-open', isOpen);
    if (dom.reviewDrawerBackdrop) dom.reviewDrawerBackdrop.hidden = !isOpen;
    if (dom.btnToggleReviewHistory) {
      dom.btnToggleReviewHistory.setAttribute('aria-expanded', String(isOpen));
    }
  }

  function setReviewFocusMode(enabled) {
    var on = !!enabled;
    document.body.classList.toggle('review-focus-mode', on);
    if (dom.btnToggleReviewHistory) {
      dom.btnToggleReviewHistory.hidden = !on;
    }
    if (!on) {
      setReviewHistoryDrawer(false);
    }
    resizeBoardSoon();
    setTimeout(function () {
      if (state.board) {
        state.board.resize();
        refreshBoardSquareStates();
        syncOverlayToBoard();
        renderMoveBadgeOnBoard();
      }
    }, 260);
  }

  function setReviewSubTab(tabKey) {
    var allowed = ['summary', 'insights', 'moves'];
    var next = allowed.indexOf(tabKey) !== -1 ? tabKey : 'summary';
    state.review.subTab = next;
    var btns = document.querySelectorAll('[data-review-subtab]');
    for (var i = 0; i < btns.length; i++) {
      var act = btns[i].getAttribute('data-review-subtab') === next;
      btns[i].classList.toggle('is-active', act);
      btns[i].setAttribute('aria-selected', String(act));
    }
    if (dom.reviewSubPanelSummary) dom.reviewSubPanelSummary.hidden = next !== 'summary';
    if (dom.reviewSubPanelInsights) dom.reviewSubPanelInsights.hidden = next !== 'insights';
    if (dom.reviewSubPanelMoves) dom.reviewSubPanelMoves.hidden = next !== 'moves';
    if (next === 'moves' && dom.reviewMovesList) {
      var activeMv = dom.reviewMovesList.querySelector('.move-cell.is-current');
      if (activeMv) {
        scrollChildInsideContainer(dom.reviewMovesList, activeMv);
      }
    }
  }

  function stopReviewAutoPlay() {
    if (state.review.autoPlayTimer) {
      clearTimeout(state.review.autoPlayTimer);
      state.review.autoPlayTimer = null;
    }
    updateTransportDeck();
  }

  function toggleReviewAutoPlay() {
    if (!state.review.active || !state.review.report) return;
    if (state.review.autoPlayTimer) {
      stopReviewAutoPlay();
      return;
    }
    if (state.viewPly >= state.history.length) {
      loadPositionAtPly(0, false);
    }

    function tick() {
      if (!state.review.active || !state.review.report) {
        stopReviewAutoPlay();
        return;
      }
      if (state.viewPly >= state.history.length) {
        stopReviewAutoPlay();
        showToast('Fim da revisão da partida.');
        return;
      }
      loadPositionAtPly(state.viewPly + 1, true);
      var currentEntry = state.review.report.moves[state.viewPly - 1];
      var pauseExtra = currentEntry && ['blunder', 'mistake', 'missed_mate'].indexOf(currentEntry.classification) !== -1 ? 1500 : 850;
      state.review.autoPlayTimer = setTimeout(tick, pauseExtra);
    }

    state.review.autoPlayTimer = setTimeout(tick, 450);
    updateTransportDeck();
  }

  // ==========================================================================
  // LINHA DO TEMPO ALTERNATIVA (RAMIFICAÇÃO LIVRE DE PGN IMPORTADO E REVISÃO)
  // ==========================================================================

  function formatTimelineMoveRef(plyIdx, rec) {
    if (!rec) return '';
    var num = Math.floor(plyIdx / 2) + 1;
    var sep = (plyIdx % 2 === 0) ? '. ' : '... ';
    return num + sep + (rec.sanPT || rec.san || '');
  }

  function clearTimelineState() {
    state.timeline.hasOriginal = false;
    state.timeline.inBranch = false;
    state.timeline.fromReview = false;
    state.timeline.originPly = 0;
    state.timeline.originalHistory = [];
    state.timeline.originalStartFen = null;
    state.timeline.originalLabel = '';
    state.timeline.origNextMoveLabel = '';
    state.timeline.savedReviewState = null;
    syncAltTimelineUI();
  }

  function registerOriginalTimeline(opts) {
    opts = opts || {};
    state.timeline.hasOriginal = true;
    state.timeline.inBranch = false;
    state.timeline.fromReview = !!opts.fromReview;
    state.timeline.originPly = 0;
    state.timeline.originalHistory = Array.isArray(opts.history) ? opts.history.slice() : state.history.slice();
    state.timeline.originalStartFen = opts.startFen || state.customStartFen || null;
    state.timeline.originalLabel = opts.label || 'PGN importado';
    state.timeline.origNextMoveLabel = '';
    state.timeline.savedReviewState = null;
    syncAltTimelineUI();
  }

  function syncAltTimelineUI() {
    var tl = state.timeline;
    var active = !!(tl && tl.inBranch);
    document.body.classList.toggle('alt-timeline-active', active);

    if (dom.altTimelineBar) {
      dom.altTimelineBar.hidden = !active;
    }
    if (dom.btnMobileAltReturn) {
      dom.btnMobileAltReturn.hidden = true;
    }
    if (!active) return;

    var forkMoveNum = Math.floor(tl.originPly / 2) + 1;
    var extraPlies = Math.max(0, state.history.length - tl.originPly);
    var origTxt = tl.origNextMoveLabel ? ('Original: ' + tl.origNextMoveLabel) : ('Após lance ' + Math.ceil(tl.originPly / 2));
    var exploredTxt = extraPlies > 0
      ? (' • ' + extraPlies + (extraPlies === 1 ? ' lance novo' : ' lances novos'))
      : ' • Pronta para explorar';

    if (dom.altTimelineSummary) {
      dom.altTimelineSummary.textContent = 'Desvio no lance ' + forkMoveNum + ' (' + origTxt + ')' + exploredTxt;
    }
    if (dom.btnAltTimelineReturn) {
      var returnSpot = tl.originPly > 0 ? ('lance ' + Math.ceil(tl.originPly / 2)) : 'início';
      dom.btnAltTimelineReturn.textContent = '← Voltar à original (' + returnSpot + ')';
    }
    if (dom.btnAltTimelineRewind) {
      dom.btnAltTimelineRewind.disabled = state.viewPly === tl.originPly && state.history.length === tl.originPly;
    }
  }

  function enterAlternativeTimeline(forkPly, opts) {
    opts = opts || {};
    var fromReview = !!(state.review.active && state.review.report);
    var origHist = fromReview
      ? state.history.slice()
      : (state.timeline.originalHistory && state.timeline.originalHistory.length ? state.timeline.originalHistory.slice() : state.history.slice());
    var clampedPly = Math.max(0, Math.min(forkPly, origHist.length));
    var origNextRec = origHist[clampedPly] || null;

    state.timeline.hasOriginal = true;
    state.timeline.inBranch = true;
    state.timeline.fromReview = fromReview || state.timeline.fromReview;
    state.timeline.originPly = clampedPly;
    state.timeline.originalHistory = origHist;
    state.timeline.originalStartFen = state.customStartFen || state.timeline.originalStartFen || null;
    state.timeline.origNextMoveLabel = formatTimelineMoveRef(clampedPly, origNextRec);
    if (fromReview) {
      state.timeline.originalLabel = state.review.report
        ? (state.review.report.whitePlayer + ' vs ' + state.review.report.blackPlayer)
        : 'Partida em Revisão';
      state.timeline.savedReviewState = {
        activeCategory: state.review.activeCategory,
        categoryIdx: state.review.categoryIdx,
        subTab: state.review.subTab,
        wasComparingBefore: !!opts.wasComparingBefore
      };

      stopReviewAutoPlay();
      stopMateGuide(false);
      clearMoveBadgeOnBoard();
      state.review.active = false;
      state.review.showingBeforeComparison = false;
      state.review.retryEntry = null;
      state.review.retryFeedback = null;
      setReviewFocusMode(false);
      setRightTab('analysis');
      if (dom.coachRetryBar) dom.coachRetryBar.hidden = true;
    }

    // Posiciona o tabuleiro no ponto exato do desvio preservando o prefixo da partida original
    state.history = origHist.slice(0, clampedPly);
    state.viewPly = clampedPly;
    state.redoStack = [];
    state.game = state.timeline.originalStartFen ? new global.Chess(state.timeline.originalStartFen) : new global.Chess();
    for (var i = 0; i < clampedPly; i++) {
      var hm = state.history[i];
      state.game.move({ from: hm.from, to: hm.to, promotion: hm.promotion || 'q' });
    }
    state.board.position(state.game.fen(), false);

    syncAltTimelineUI();
    syncMatchHudUI();
    updatePlayerStrips();
    updateMoveHistoryUI();

    var forkMoveNum = Math.floor(clampedPly / 2) + 1;
    showToast('Linha do Tempo Alternativa aberta no lance ' + forkMoveNum + '! Explore livremente e volte à original quando quiser.');
    setTimeout(function () {
      if (state.board) {
        state.board.resize();
        refreshBoardSquareStates();
        syncOverlayToBoard();
      }
    }, 45);
  }

  function rewindToBranchOrigin() {
    if (!state.timeline || !state.timeline.inBranch) return;
    stopPlayback(false);
    stopSimpleReplay();
    clearTimeout(state.botTimer);
    if (state.mode !== 'study') setGameMode('study');

    var p = state.timeline.originPly;
    state.history = state.timeline.originalHistory.slice(0, p);
    state.redoStack = [];
    loadPositionAtPly(p, true);
    syncAltTimelineUI();
    showToast('Voltou ao ponto de bifurcação (lance ' + (Math.floor(p / 2) + 1) + '). Teste outro cenário!');
  }

  function returnToOriginalTimeline() {
    if (!state.timeline || !state.timeline.inBranch) return;
    cancelPendingAnalysis();
    stopPlayback(false);
    stopSimpleReplay();
    clearTimeout(state.botTimer);
    clearMoveBadgeOnBoard();
    hideGameOverOverlay();
    if (state.mode !== 'study') setGameMode('study');

    var originPly = state.timeline.originPly;
    var wasFromReview = !!(state.timeline.fromReview && state.review.report);
    var savedRev = state.timeline.savedReviewState || null;

    state.history = state.timeline.originalHistory.slice();
    state.customStartFen = state.timeline.originalStartFen || null;
    state.redoStack = [];
    state.timeline.inBranch = false;
    state.timeline.savedReviewState = null;

    syncAltTimelineUI();

    if (wasFromReview) {
      state.review.active = true;
      state.review.showingBeforeComparison = false;
      state.review.retryEntry = null;
      state.review.retryFeedback = null;
      if (savedRev) {
        state.review.activeCategory = savedRev.activeCategory || null;
        state.review.categoryIdx = savedRev.categoryIdx || 0;
        state.review.subTab = savedRev.subTab || 'summary';
      }
      setReviewFocusMode(true);
      setRightTab('review');
      if (dom.reviewPanel) dom.reviewPanel.hidden = false;
      if (dom.reviewResults) dom.reviewResults.hidden = false;
      setReviewSubTab(state.review.subTab || 'summary');

      if (savedRev && savedRev.wasComparingBefore && originPly < state.history.length) {
        showMoveComparisonOnBoard(originPly + 1);
      } else {
        loadPositionAtPly(originPly, true);
      }
      renderReviewAccuracyAndCategoryBar(state.review.report);
      syncMatchHudUI();
    } else {
      loadPositionAtPly(originPly, true);
      setCoachCard({
        status: 'good',
        badge: 'PGN Original',
        title: 'De volta à partida original (' + (state.timeline.originalLabel || 'PGN importado') + ')',
        message: 'Você voltou exatamente de onde parou. Avance pelos lances originais ou mova qualquer peça diferente para abrir outra linha do tempo alternativa.'
      });
    }

    setTimeout(function () {
      if (state.board) {
        state.board.resize();
        refreshBoardSquareStates();
        syncOverlayToBoard();
      }
    }, 55);

    var spotLabel = originPly > 0 ? ('lance ' + Math.ceil(originPly / 2)) : 'início';
    showToast('Retornou à linha original (' + spotLabel + ').');
  }

  function loadImportedPgnDirect(pgnText, perspective) {
    if (!global.GameReviewer || typeof global.GameReviewer.parsePgn !== 'function') {
      showToast('Leitor de PGN indisponível.');
      return;
    }
    var parsed = global.GameReviewer.parsePgn(pgnText);
    if (!parsed || parsed.error) {
      showToast('Erro ao ler PGN: ' + ((parsed && parsed.error) || 'formato inválido.'));
      return;
    }

    if (state.review.active) exitGameReview(false);
    if (state.learn.active) exitLearnMode(false);
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    closeMobileSheets();
    cancelPendingAnalysis();
    stopPlayback(false);
    stopSimpleReplay();
    clearTimeout(state.botTimer);
    clearMoveBadgeOnBoard();
    if (state.mode !== 'study') setGameMode('study');

    var headers = parsed.headers || {};
    var startFen = headers.FEN || null;
    state.customStartFen = startFen;
    state.selectedOpeningId = null;
    state.history = parsed.moves.map(function (m) {
      return {
        from: m.from,
        to: m.to,
        san: m.san,
        sanPT: m.sanPT,
        promotion: m.promotion || null,
        flags: m.flags,
        piece: m.piece,
        captured: m.captured || null,
        color: m.color,
        fenAfter: m.fenAfter
      };
    });
    state.redoStack = [];
    state.lastDeviation = null;

    var whiteName = headers.White || 'Brancas';
    var blackName = headers.Black || 'Pretas';
    var gameLabel = (headers.White || headers.Black) ? (whiteName + ' vs ' + blackName) : 'PGN importado';
    var activeUser = getActiveUsername().toLowerCase();
    var userSide = 'w';
    if (perspective === 'b') userSide = 'b';
    else if (perspective === 'w') userSide = 'w';
    else if (blackName.toLowerCase() === activeUser) userSide = 'b';
    state.userSide = userSide;
    setOrientation(userSide === 'b' ? 'black' : 'white');

    registerOriginalTimeline({
      fromReview: false,
      history: state.history,
      startFen: startFen,
      label: gameLabel
    });

    setRightTab('analysis');
    loadPositionAtPly(0, false);
    setCoachCard({
      status: 'book',
      badge: 'PGN Carregado • ' + state.history.length + ' meios-lances',
      title: gameLabel,
      message: 'Navegue pelos lances da partida original abaixo. A qualquer momento, jogue um lance diferente no tabuleiro para entrar na Linha do Tempo Alternativa — e volte à original exatamente de onde parou.'
    });
    showToast('PGN carregado! Jogue qualquer lance diferente para explorar uma linha do tempo alternativa.');
  }

  function exitGameReview(keepBoardPosition) {
    if (state.review.cancelHandle) {
      state.review.cancelHandle.cancel();
      state.review.cancelHandle = null;
    }
    stopReviewAutoPlay();
    stopMateGuide(false);
    clearTimelineState();
    state.review.activeCategory = null;
    state.review.categoryIdx = 0;
    state.review.active = false;
    state.review.analyzing = false;
    state.review.report = null;
    state.review.sourceId = null;
    state.review.showingBeforeComparison = false;
    state.review.retryEntry = null;
    state.review.retryFeedback = null;

    setReviewFocusMode(false);
    updateReviewAccuracyThermometer(null);
    syncMatchHudUI();
    dom.reviewPanel.hidden = true;
    if (dom.reviewEmptyPlaceholder) dom.reviewEmptyPlaceholder.hidden = false;
    if (dom.coachRetryBar) dom.coachRetryBar.hidden = true;
    if (!state.prefs.evalBar) dom.evalBar.hidden = true;
    if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;
    setRightTab('analysis');
    renderMatchupsPanel(state.engine.getOpening(state.selectedOpeningId));

    renderChessComGamesPanel();
    updatePlayerStrips();
    updateMoveHistoryUI();

    if (!keepBoardPosition) {
      updateAnalysisAndArrows();
      setCoachCard({
        status: 'neutral',
        badge: 'Estudo Ativo',
        title: 'Saiu da revisão de partida',
        message: 'Continue explorando aberturas ou selecione outra partida para revisar.'
      });
    } else {
      updateAnalysisAndArrows();
    }
    setTimeout(function () {
      if (state.board) {
        state.board.resize();
        refreshBoardSquareStates();
        syncOverlayToBoard();
      }
    }, 50);
  }

  function startGameReview(gameInput, opts) {
    opts = opts || {};
    if (state.learn.active) exitLearnMode(false);
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    closeMobileSheets();
    clearMoveBadgeOnBoard();
    cancelPendingAnalysis();
    stopPlayback(false);
    stopReviewAutoPlay();
    clearTimeout(state.botTimer);
    if (state.review.cancelHandle) {
      state.review.cancelHandle.cancel();
    }

    // Sai do modo Bot para não interferir na revisão
    if (state.mode !== 'study') {
      setGameMode('study');
    }

    state.review.active = true;
    state.review.analyzing = true;
    state.customStartFen = null;
    state.review.sourceInput = gameInput;
    state.review.sourceId = opts.sourceId || null;
    state.review.perspective = opts.perspective || 'auto';
    state.review.compareOpeningId = opts.compareOpeningId || 'auto';
    var activeEngProfile = state.engine && typeof state.engine.getAnalysisEngine === 'function'
      ? state.engine.getAnalysisEngine(opts.engineId || state.prefs.analysisEngine)
      : { id: 'stockfish-19-lite', name: 'Stockfish 19 Lite', shortName: 'SF 19 Lite' };
    state.review.engineId = activeEngProfile.id;
    state.review.pendingRestorePly = typeof opts.restorePly === 'number' && opts.restorePly > 0 ? opts.restorePly : 0;
    state.review.report = null;
    state.review.showingBeforeComparison = false;
    state.review.retryEntry = null;
    state.review.retryFeedback = null;
    state.review.activeCategory = null;
    state.review.categoryIdx = 0;
    state.review.subTab = 'summary';
    stopMateGuide(false);

    setLeftTab('games');
    setRightTab('review');
    setReviewFocusMode(true);
    setReviewHistoryDrawer(false);
    setReviewSubTab('summary');
    if (dom.matchupQuickStrip) dom.matchupQuickStrip.hidden = true;
    if (dom.reviewEmptyPlaceholder) dom.reviewEmptyPlaceholder.hidden = true;
    if (dom.reviewAccuracyStrip) dom.reviewAccuracyStrip.innerHTML = '';
    dom.reviewOpeningSelect.value = state.review.compareOpeningId;
    syncAnalysisEngineSelects(state.review.engineId);
    dom.reviewPanel.hidden = false;
    dom.reviewProgressBox.hidden = false;
    dom.reviewResults.hidden = true;
    dom.reviewProgressFill.style.width = '5%';
    dom.reviewProgressText.textContent = activeEngProfile.name + ' • Preparando análise dos lances...';
    dom.reviewPlayersHeading.textContent = 'Analisando partida...';

    renderChessComGamesPanel();

    state.review.cancelHandle = global.GameReviewer.analyzeGameAsync(
      gameInput,
      state.engine,
      {
        username: getActiveUsername(),
        perspective: state.review.perspective,
        compareOpeningId: state.review.compareOpeningId,
        engineId: state.review.engineId
      },
      function onProgress(done, total, engMeta) {
        var pct = total > 0 ? Math.round((done / total) * 100) : 100;
        dom.reviewProgressFill.style.width = pct + '%';
        var engTag = engMeta
          ? (engMeta.name + ' (' + (engMeta.mode === 'nuvem' ? 'nuvem ' + engMeta.depthLabel : (engMeta.mode === 'hibrido' ? 'nuvem/local' : 'local ' + engMeta.depthLabel)) + ')')
          : activeEngProfile.name;
        dom.reviewProgressText.textContent = engTag + ' • Lance ' + done + ' de ' + total + ' (' + pct + '%)';
      },
      function onComplete(report) {
        state.review.analyzing = false;
        state.review.cancelHandle = null;
        state.review.report = report;

        // Salva a precisão CAPS2 no cache local do Histórico para exibição imediata no card da partida!
        if (state.review.sourceId && typeof report.userAccuracy === 'number') {
          saveGameAccToCache(state.review.sourceId, report.userAccuracy, report.opponentAccuracy, report.userPerfElo);
          renderChessComGamesPanel();
        }

        dom.reviewProgressBox.hidden = true;
        dom.reviewResults.hidden = false;

        // Carrega os lances analisados no histórico do tabuleiro (preservando precisão CAPS2 para exploração livre!)
        state.history = report.moves.map(function (m) {
          return {
            from: m.from,
            to: m.to,
            san: m.san,
            sanPT: m.sanPT,
            promotion: m.promotion,
            flags: m.flags,
            piece: m.piece,
            captured: m.captured,
            color: m.color,
            fenAfter: m.fenAfter,
            classification: m.classification || null,
            cpLoss: typeof m.cpLoss === 'number' ? m.cpLoss : null,
            moveAccuracy: typeof m.moveAccuracy === 'number' ? m.moveAccuracy : null,
            winBefore: typeof m.winBefore === 'number' ? m.winBefore : 50
          };
        });
        state.redoStack = [];
        state.lastDeviation = null;

        registerOriginalTimeline({
          fromReview: true,
          history: state.history,
          startFen: state.customStartFen || null,
          label: report.whitePlayer + ' vs ' + report.blackPlayer
        });

        // Orienta o tabuleiro para o lado em que o usuário jogou!
        setOrientation(report.userColor === 'b' ? 'black' : 'white');

        renderReviewReportSummary(report);
        var restoreTarget = Math.max(0, Math.min(state.history.length, state.review.pendingRestorePly || 0));
        state.review.pendingRestorePly = 0;
        loadPositionAtPly(restoreTarget, false);
        syncMatchHudUI();
        setTimeout(function () {
          if (state.board) {
            state.board.resize();
            refreshBoardSquareStates();
            syncOverlayToBoard();
          }
        }, 60);
        var engModeTxt = report.engineMode === 'nuvem'
          ? 'nuvem'
          : (report.engineMode === 'hibrido' ? 'híbrido' : 'local');
        showToast('Revisão concluída (' + (report.engineShortName || activeEngProfile.shortName) + ' ' + engModeTxt + ')! Precisão CAPS2: ' + formatAccPct(report.userAccuracy) + (report.userPerfElo ? ' (~' + report.userPerfElo + ' Elo)' : '') + '.');
      },
      function onError(errMsg) {
        state.review.analyzing = false;
        state.review.active = false;
        setReviewFocusMode(false);
        dom.reviewPanel.hidden = true;
        if (dom.reviewEmptyPlaceholder) dom.reviewEmptyPlaceholder.hidden = false;
        showToast('Erro ao ler PGN: ' + errMsg);
      }
    );
  }

  var REVIEW_CATEGORY_META = {
    brilliant:   { label: 'Brilhantes !!',  singular: 'Jogada Brilhante',        chipCls: 'count-chip--brilliant',   toneCls: 'is-brilliant',   isProblem: false, showDiagnosis: true },
    great:       { label: 'Grandes !',      singular: 'Grande Jogada !',         chipCls: 'count-chip--great',       toneCls: 'is-great',       isProblem: false, showDiagnosis: true },
    computer:    { label: 'Bot (Roxo)',     singular: 'Jogada de Bot',           chipCls: 'count-chip--computer',    toneCls: 'is-computer',    isProblem: false, showDiagnosis: true },
    forced:      { label: 'Forçadas',       singular: 'Jogada Forçada',          chipCls: 'count-chip--forced',      toneCls: 'is-forced',      isProblem: false, showDiagnosis: false },
    book:        { label: 'Livro',          singular: 'Lance de Livro',          chipCls: 'count-chip--book',        toneCls: 'is-book',        isProblem: false, showDiagnosis: true },
    best:        { label: 'Melhores',       singular: 'Melhor Jogada',     chipCls: 'count-chip--best',        toneCls: 'is-best',        isProblem: false, showDiagnosis: false },
    good:        { label: 'Ótimas',         singular: 'Jogada Ótima',      chipCls: 'count-chip--good',        toneCls: 'is-good',        isProblem: false, showDiagnosis: true },
    acceptable:  { label: 'Aceitáveis',     singular: 'Jogada Aceitável',  chipCls: 'count-chip--acceptable',  toneCls: 'is-acceptable',  isProblem: false, showDiagnosis: true },
    inaccuracy:  { label: 'Imprecisões',    singular: 'Imprecisão',        chipCls: 'count-chip--inaccuracy',  toneCls: 'is-inaccuracy',  isProblem: true,  showDiagnosis: true },
    mistake:     { label: 'Erros',          singular: 'Erro',              chipCls: 'count-chip--mistake',     toneCls: 'is-mistake',     isProblem: true,  showDiagnosis: true },
    blunder:     { label: 'Graves',         singular: 'Erro Grave',        chipCls: 'count-chip--blunder',     toneCls: 'is-blunder',     isProblem: true,  showDiagnosis: true },
    missed_mate: { label: 'Mates perdidos', singular: 'Mate Perdido',      chipCls: 'count-chip--mate',        toneCls: 'is-mate',        isProblem: true,  showDiagnosis: true }
  };

  function isComputerOnlyMove(mv) {
    return !!(mv && (mv.tier === 'bot' || mv.isBotMove || mv.isComputerOnly || mv.isRareForHumans));
  }

  function getReviewBetterHumanMove(entry) {
    if (!entry) return null;
    var cls = entry.classification;
    if (!entry.openingDeviation && ['best', 'brilliant', 'great', 'book', 'forced', 'computer'].indexOf(cls) !== -1) {
      return null;
    }
    var cand = null;
    if (entry.recommendedMove && !isComputerOnlyMove(entry.recommendedMove)) {
      cand = entry.recommendedMove;
    } else if (entry.humanAlternative && !isComputerOnlyMove(entry.humanAlternative)) {
      cand = entry.humanAlternative;
    }
    if (!cand || !cand.from || !cand.to) return null;
    if (cand.uci === entry.uci || (cand.from === entry.from && cand.to === entry.to)) return null;
    return {
      uci: cand.uci || (cand.from + cand.to),
      from: cand.from,
      to: cand.to,
      san: cand.san || cand.sanPT || (cand.from + cand.to),
      sanPT: cand.sanPT || cand.san || (cand.from + cand.to),
      tier: 'best',
      isBotMove: false,
      isComputerOnly: false,
      isRareForHumans: false,
      reason: entry.bestMoveWhy || cand.reason || ''
    };
  }

  function stopMateGuide(rerenderBar) {
    if (state.review.mateGuide && state.review.mateGuide.timer) {
      clearTimeout(state.review.mateGuide.timer);
      state.review.mateGuide.timer = null;
    }
    if (state.review.mateGuide) {
      state.review.mateGuide.active = false;
      state.review.mateGuide.ply = null;
      state.review.mateGuide.stepIdx = 0;
    }
    if (rerenderBar && state.review.report) {
      renderReviewAccuracyAndCategoryBar(state.review.report);
    }
  }

  function showMateGuideStep(entry, stepIdx) {
    if (!entry || !entry.missedMate || !Array.isArray(entry.missedMate.steps) || !entry.missedMate.steps.length) return;
    var steps = entry.missedMate.steps;
    var clamped = Math.max(0, Math.min(stepIdx, steps.length));

    stopReviewAutoPlay();
    if (state.review.mateGuide.timer) {
      clearTimeout(state.review.mateGuide.timer);
      state.review.mateGuide.timer = null;
    }

    state.review.mateGuide.active = true;
    state.review.mateGuide.ply = entry.ply;
    state.review.mateGuide.stepIdx = clamped;

    var fenToShow = clamped === 0 ? entry.fenBefore : steps[clamped - 1].fenAfter;
    state.game = new global.Chess(fenToShow);
    state.board.position(fenToShow, true);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;

    // Destaca o último lance da sequência do mate no tabuleiro
    var allSq = dom.chessboard.querySelectorAll('.square-55d63');
    for (var i = 0; i < allSq.length; i++) {
      allSq[i].classList.remove('sq-last-move', 'sq-in-check', 'sq-path-from', 'sq-path-to', 'sq-best-alt-from', 'sq-best-alt-to', 'sq-played-err', 'sq-book-main-from', 'sq-book-main-to');
    }
    if (clamped > 0) {
      var prevSt = steps[clamped - 1];
      var fEl = dom.chessboard.querySelector('[data-square="' + prevSt.from + '"]');
      var tEl = dom.chessboard.querySelector('[data-square="' + prevSt.to + '"]');
      if (fEl) fEl.classList.add('sq-last-move');
      if (tEl) tEl.classList.add('sq-last-move');
      setMoveBadgeOnBoard(prevSt.to, prevSt.isAttacker ? 'best' : null);
      if (prevSt.givesMate) {
        SoundFX.brilliant();
      } else {
        SoundFX.check();
      }
    } else {
      clearMoveBadgeOnBoard();
    }

    if (global.ChessUtils.isCheck(state.game)) {
      var turn = state.game.turn();
      var grid = state.game.board();
      var files = 'abcdefgh';
      for (var r = 0; r < 8; r++) {
        for (var c = 0; c < 8; c++) {
          var p = grid[r][c];
          if (p && p.type === 'k' && p.color === turn) {
            var kEl = dom.chessboard.querySelector('[data-square="' + files[c] + (8 - r) + '"]');
            if (kEl) kEl.classList.add('sq-in-check');
          }
        }
      }
    }

    // Seta dourada para o próximo passo do mate (se ainda não deu mate!)
    var nextStep = clamped < steps.length ? steps[clamped] : null;
    if (nextStep) {
      state.arrows.setEnabled(true);
      state.arrows.setSuggestions([{
        from: nextStep.from,
        to: nextStep.to,
        uci: nextStep.uci,
        tier: nextStep.isAttacker ? 'best' : 'good'
      }]);
    } else {
      state.arrows.setSuggestions([]);
    }

    var activeNote = clamped === 0
      ? 'Posição exata antes do erro: em vez de ' + entry.sanPT + ', inicie o mate com ' + steps[0].sanPT + ' (' + steps[0].from + ' → ' + steps[0].to + ').'
      : steps[clamped - 1].note;

    setCoachCard({
      status: clamped === steps.length ? 'best' : 'good',
      badge: 'Guia do Mate em ' + entry.missedMate.mateIn + ' • ' + (clamped === 0 ? 'Início' : 'Passo ' + clamped + '/' + steps.length),
      title: clamped === steps.length
        ? 'Xeque-Mate! (' + steps[steps.length - 1].sanPT + ')'
        : (nextStep ? 'Próximo passo do mate: ' + nextStep.sanPT + ' (' + nextStep.from + ' → ' + nextStep.to + ')' : 'Guia do Mate'),
      message: activeNote,
      detectedTag: state.review.report ? state.review.report.openingInfo.shortName : ''
    });

    if (state.review.report) {
      renderReviewAccuracyAndCategoryBar(state.review.report);
    }
  }

  function playMateGuideSequence(entry) {
    if (!entry || !entry.missedMate || !Array.isArray(entry.missedMate.steps) || !entry.missedMate.steps.length) return;
    var steps = entry.missedMate.steps;
    showMateGuideStep(entry, 0);

    var cur = 0;
    function tick() {
      if (!state.review.active || !state.review.mateGuide.active || state.review.mateGuide.ply !== entry.ply) return;
      cur++;
      if (cur > steps.length) {
        state.review.mateGuide.timer = null;
        return;
      }
      showMateGuideStep(entry, cur);
      if (cur < steps.length) {
        state.review.mateGuide.timer = setTimeout(tick, 900);
      } else {
        state.review.mateGuide.timer = null;
      }
    }

    state.review.mateGuide.timer = setTimeout(tick, 680);
  }

  function getReviewMovesForCategory(categoryKey) {
    var report = state.review.report;
    if (!report || !Array.isArray(report.moves) || !categoryKey) return [];
    return report.moves.filter(function (m) {
      return m.isUserMove && m.classification === categoryKey;
    });
  }

  function getReviewEntryForActiveFocus() {
    var report = state.review.report;
    if (!report || !Array.isArray(report.moves)) return null;
    if (state.review.activeCategory) {
      var list = getReviewMovesForCategory(state.review.activeCategory);
      if (list.length) {
        var idx = Math.max(0, Math.min(state.review.categoryIdx || 0, list.length - 1));
        return list[idx] || null;
      }
    }
    if (state.viewPly > 0) {
      return report.moves[state.viewPly - 1] || null;
    }
    return null;
  }

  function syncReviewCategoryToPly(ply) {
    if (!state.review.activeCategory || !state.review.report) return;
    var catMoves = getReviewMovesForCategory(state.review.activeCategory);
    for (var i = 0; i < catMoves.length; i++) {
      if (catMoves[i].ply === ply) {
        state.review.categoryIdx = i;
        return;
      }
    }
    state.review.activeCategory = null;
    state.review.categoryIdx = 0;
  }

  function buildReviewDiagAndMateHtml(curEntry, catMeta, report) {
    var bestObj = getReviewBetterHumanMove(curEntry);
    var showDiag = catMeta.showDiagnosis || !!curEntry.openingDeviation || !!bestObj;
    var isProblem = catMeta.isProblem || !!curEntry.openingDeviation;
    var whyStr = curEntry.whyText || curEntry.explanation || '';
    var bestWhyStr = (bestObj && bestObj.reason) || curEntry.bestMoveWhy || '';
    var hasMateGuide = !!(curEntry.missedMate && Array.isArray(curEntry.missedMate.steps) && curEntry.missedMate.steps.length);

    var retryBannerHtml = '';
    if (state.review.retryFeedback && state.review.retryFeedback.ply === curEntry.ply) {
      var rfb = state.review.retryFeedback;
      retryBannerHtml =
        '<div class="rcat-retry-banner rcat-retry-banner--' + escapeHtml(rfb.type) + '">' +
          '<div class="rcat-retry-banner__body">' +
            '<strong>' + escapeHtml(rfb.title) + '</strong>' +
            '<span>' + escapeHtml(rfb.text) + '</span>' +
          '</div>' +
          (rfb.type !== 'correct'
            ? '<button type="button" class="btn btn--secondary btn--xs" data-review-show-compare="' + curEntry.ply + '">Ver resposta</button>'
            : '') +
        '</div>';
    }

    var diagHtml = '';
    if (showDiag) {
      var refHtml = (curEntry.oppRefutation && isProblem && curEntry.classification !== 'missed_mate')
        ? '<div class="rcat-diag__ref">' +
            '<span>Punição do oponente:</span> ' +
            '<strong>' + escapeHtml(curEntry.oppRefutation.sanPT) + '</strong>' +
          '</div>'
        : '';

      var retryActionHtml = ((isProblem || curEntry.classification === 'acceptable') && bestObj && !(state.review.retryEntry && state.review.retryEntry.ply === curEntry.ply))
        ? '<div class="rcat-diag__actions">' +
            '<button type="button" class="btn btn--secondary btn--xs" data-review-retry-ply="' + curEntry.ply + '">' +
              uiIcon('target', 12) + ' Tentar acertar este lance no tabuleiro' +
            '</button>' +
          '</div>'
        : '';

      var bestHeadingLbl = curEntry.openingDeviation
        ? 'Lance teórico recomendado'
        : 'Melhor jogada humana naquele momento';

      var isBookEntry = curEntry.classification === 'book';
      var rowHeading = isBookEntry
        ? ('Lance de Livro' + (curEntry.bookEco ? ' • ' + curEntry.bookEco : ''))
        : ('Por que foi ' + catMeta.singular + '?');
      var lastBookPillHtml = (isBookEntry && curEntry.isLastBookMove)
        ? '<span class="rcat-last-book-pill">' + uiIcon('bookOpen', 11) + ' Último lance de livro</span>'
        : '';

      var bestGainHtml = (bestObj && typeof curEntry.bestAccGainVsPlayed === 'number' && curEntry.bestAccGainVsPlayed > 0.05)
        ? buildAccImpactStripHtml({
            moveAcc: 100,
            beforeAcc: curEntry.overallAccAfter,
            afterAcc: curEntry.overallAccIfBest,
            delta: curEntry.bestAccGainVsPlayed,
            hasHistory: true,
            isReviewGain: true
          }, false)
        : '';

      diagHtml =
        '<div class="rcat-diag">' +
          '<div class="rcat-diag__row">' +
            '<div class="rcat-diag__best-head">' +
              '<span class="rcat-diag__label">' + escapeHtml(rowHeading) + '</span>' +
              lastBookPillHtml +
            '</div>' +
            '<p class="rcat-diag__text">' + escapeHtml(whyStr) + '</p>' +
          '</div>' +
          (bestObj
            ? '<div class="rcat-diag__best">' +
                '<div class="rcat-diag__best-head">' +
                  '<span class="rcat-diag__label rcat-diag__label--best">' + escapeHtml(bestHeadingLbl) + '</span>' +
                  '<span class="rcat-diag__move-badge">' + escapeHtml(bestObj.sanPT) + ' (' + escapeHtml(bestObj.from + ' → ' + bestObj.to) + ')</span>' +
                '</div>' +
                (bestWhyStr
                  ? '<p class="rcat-diag__text"><strong class="rcat-diag__reason-kicker">Motivo:</strong> ' + escapeHtml(bestWhyStr) + '</p>'
                  : '') +
                bestGainHtml +
                '<div class="rcat-diag__branch-row">' +
                  '<button type="button" class="btn btn--secondary btn--xs rcat-branch-btn" data-branch-ply="' + curEntry.ply + '" data-branch-uci="' + escapeHtml(bestObj.uci || (bestObj.from + bestObj.to)) + '">' +
                    uiIcon('compass', 12) + ' Explorar ' + escapeHtml(bestObj.sanPT) + ' (Linha Alternativa)' +
                  '</button>' +
                '</div>' +
              '</div>'
            : '') +
          refHtml +
          retryActionHtml +
        '</div>';
    } else if (whyStr) {
      diagHtml =
        '<div class="rcat-diag">' +
          '<div class="rcat-diag__row">' +
            '<span class="rcat-diag__label">' + escapeHtml(catMeta.singular) + '</span>' +
            '<p class="rcat-diag__text">' + escapeHtml(whyStr) + '</p>' +
          '</div>' +
        '</div>';
    }

    var mateGuideHtml = '';
    if (hasMateGuide) {
      var mgSteps = curEntry.missedMate.steps;
      var mgActive = state.review.mateGuide.active && state.review.mateGuide.ply === curEntry.ply;
      var mgStepIdx = mgActive ? state.review.mateGuide.stepIdx : 0;

      var mgPills =
        '<button type="button" class="rcat-mate-pill' + (mgActive && mgStepIdx === 0 ? ' is-current' : '') + '" data-mate-step="0">Início</button>' +
        mgSteps.map(function (ms, mIdx) {
          var sNo = mIdx + 1;
          var cls = 'rcat-mate-pill' + (ms.isAttacker ? ' is-attacker' : ' is-opp');
          if (mgActive && mgStepIdx === sNo) cls += ' is-current';
          else if (mgActive && mgStepIdx > sNo) cls += ' is-done';
          return '<button type="button" class="' + cls + '" data-mate-step="' + sNo + '">' + escapeHtml(ms.sanPT) + '</button>';
        }).join('');

      var mgNoteText = !mgActive
        ? 'Clique em "Reproduzir mate" ou em qualquer lance acima para ver no tabuleiro como fechar o xeque-mate em ' + curEntry.missedMate.mateIn + ' lance' + (curEntry.missedMate.mateIn > 1 ? 's' : '') + '.'
        : (mgStepIdx === 0
            ? 'Posição inicial antes de ' + curEntry.sanPT + '. O caminho vencedor começa com ' + mgSteps[0].sanPT + ' (' + mgSteps[0].from + ' → ' + mgSteps[0].to + ').'
            : mgSteps[mgStepIdx - 1].note);

      mateGuideHtml =
        '<div class="rcat-mate-guide">' +
          '<div class="rcat-mate-guide__head">' +
            '<span class="rcat-mate-guide__title">' + uiIcon('target', 13) + ' Guia do Xeque-Mate em ' + curEntry.missedMate.mateIn + '</span>' +
            '<span class="rcat-mate-guide__step">' + (mgActive ? (mgStepIdx === 0 ? 'Início' : 'Passo ' + mgStepIdx + '/' + mgSteps.length) : mgSteps.length + ' passos') + '</span>' +
          '</div>' +
          '<div class="rcat-mate-pills">' + mgPills + '</div>' +
          '<p class="rcat-mate-note">' + escapeHtml(mgNoteText) + '</p>' +
          '<div class="rcat-mate-actions">' +
            '<button type="button" class="btn btn--gold btn--xs" data-mate-action="play">' + uiIcon('play', 12) + ' Reproduzir mate</button>' +
            '<button type="button" class="btn btn--secondary btn--xs" data-mate-action="prev"' + (!mgActive || mgStepIdx <= 0 ? ' disabled' : '') + '>← Passo</button>' +
            '<button type="button" class="btn btn--secondary btn--xs" data-mate-action="next"' + (mgActive && mgStepIdx >= mgSteps.length ? ' disabled' : '') + '>Passo →</button>' +
            (mgActive
              ? '<button type="button" class="btn btn--ghost btn--xs" data-mate-action="reset">Voltar</button>'
              : '') +
          '</div>' +
        '</div>';
    }

    return retryBannerHtml + diagHtml + mateGuideHtml;
  }

  function buildMoveAccPillHtml(entry) {
    if (!entry || typeof entry.moveAccuracy !== 'number') return '';
    var acc = entry.moveAccuracy;
    var tone = acc >= 92 ? 'is-elite' : (acc >= 78 ? 'is-high' : (acc >= 55 ? 'is-mid' : 'is-low'));
    var tip = 'Precisão CAPS2 deste lance: ' + formatAccPct(acc);
    if (typeof entry.winBefore === 'number' && typeof entry.winAfter === 'number') {
      tip += ' • Chance de vitória: ' + entry.winBefore.toFixed(1) + '% → ' + entry.winAfter.toFixed(1) + '%';
    }
    var deltaHtml = '';
    if (typeof entry.overallAccDelta === 'number') {
      var d = entry.overallAccDelta;
      var dCls = d > 0.05 ? 'is-gain' : (d < -0.05 ? 'is-loss' : 'is-flat');
      var dSign = d >= 0 ? '+' : '';
      var dTip = (typeof entry.overallAccBefore === 'number' && typeof entry.overallAccAfter === 'number')
        ? ('Impacto na precisão geral: ' + formatAccPct(entry.overallAccBefore) + ' → ' + formatAccPct(entry.overallAccAfter))
        : ('Impacto inicial na precisão: ' + dSign + d.toFixed(1) + '%');
      deltaHtml = ' <span class="rcat-acc-delta-pill ' + dCls + '" title="' + escapeHtml(dTip) + '">' + escapeHtml(dSign + d.toFixed(1) + '%') + '</span>';
    }
    return '<span class="rcat-move-acc-pill ' + tone + '" title="' + escapeHtml(tip) + '">' + escapeHtml(formatAccPct(acc)) + '</span>' + deltaHtml;
  }

  function renderReviewAccuracyAndCategoryBar(report) {
    if (!report) return;
    var c = report.counts || {};
    var activeCat = state.review.activeCategory;

    // 1. Precisão CAPS2 compacta + Elo estimado da partida + Ref. oficial Chess.com (quando disponível)
    if (dom.reviewAccuracyStrip) {
      var uAccStr = formatAccPct(report.userAccuracy);
      var oAccStr = formatAccPct(report.opponentAccuracy);
      var uEloHtml = report.userPerfElo
        ? '<span class="acc-pill__elo" title="Elo estimado de desempenho nesta partida (estilo Game Review do Chess.com)">~' + report.userPerfElo + ' Elo</span>'
        : '';
      var oEloHtml = report.opponentPerfElo
        ? '<span class="acc-pill__elo" title="Elo estimado de desempenho do oponente nesta partida">~' + report.opponentPerfElo + ' Elo</span>'
        : '';
      var uOffAcc = report.chessComAcc ? (report.userColor === 'w' ? report.chessComAcc.white : report.chessComAcc.black) : null;
      var oOffAcc = report.chessComAcc ? (report.userColor === 'w' ? report.chessComAcc.black : report.chessComAcc.white) : null;
      var uRefHtml = typeof uOffAcc === 'number'
        ? '<span class="acc-pill__ref" title="Precisão oficial CAPS registrada no servidor do Chess.com para esta partida">Chess.com ' + escapeHtml(formatAccPct(uOffAcc)) + '</span>'
        : '';
      var uTitle = 'Sua precisão CAPS2 (Win% + Volatilidade + Média Harmônica)' +
        (report.userPerfElo ? ' • Desempenho estimado: ~' + report.userPerfElo + ' Elo' : '') +
        (typeof uOffAcc === 'number' ? ' • Oficial Chess.com: ' + formatAccPct(uOffAcc) : '');
      var oTitle = 'Precisão CAPS2 do oponente (Win% + Volatilidade + Média Harmônica)' +
        (report.opponentPerfElo ? ' • Desempenho estimado: ~' + report.opponentPerfElo + ' Elo' : '') +
        (typeof oOffAcc === 'number' ? ' • Oficial Chess.com: ' + formatAccPct(oOffAcc) : '');

      var engModeLabel = report.engineMode === 'nuvem'
        ? 'Nuvem'
        : (report.engineMode === 'hibrido' ? 'Híbrido' : 'Local');
      var engBadgeTitle = (report.engineName || 'Stockfish 19 Lite') + ' • ' + engModeLabel +
        (report.engineDepthLabel ? ' (' + report.engineDepthLabel + ')' : '') +
        (report.engineDescription ? ' — ' + report.engineDescription : '');
      var engPillHtml = report.engineShortName
        ? '<span class="review-engine-badge review-engine-badge--' + escapeHtml(report.engineMode || 'local') + '" title="' + escapeHtml(engBadgeTitle) + '">' +
            uiIcon('cpu', 11) + ' ' + escapeHtml(report.engineShortName + ' • ' + engModeLabel) +
          '</span>'
        : '';

      dom.reviewAccuracyStrip.innerHTML =
        '<div class="accuracy-inline">' +
          '<div class="acc-pill acc-pill--user" title="' + escapeHtml(uTitle) + '">' +
            '<span class="acc-pill__lbl">Você (' + (report.userColor === 'w' ? 'Brancas' : 'Pretas') + ')</span>' +
            '<strong class="acc-pill__val">' + escapeHtml(uAccStr) + '</strong>' +
            uEloHtml +
            uRefHtml +
          '</div>' +
          '<div class="acc-pill" title="' + escapeHtml(oTitle) + '">' +
            '<span class="acc-pill__lbl">Oponente</span>' +
            '<strong class="acc-pill__val">' + escapeHtml(oAccStr) + '</strong>' +
            oEloHtml +
          '</div>' +
          engPillHtml +
        '</div>';
    }

    // 2. Área separada exclusiva para as descrições/categorias de lances
    function chipBtn(key, count, text, title) {
      var disabled = !count;
      var meta = REVIEW_CATEGORY_META[key] || {};
      var isAct = activeCat === key && !disabled;
      var labelPrefix = key === 'computer'
        ? uiIcon('cpu', 12) + ' '
        : (key === 'book' ? uiIcon('bookOpen', 12) + ' ' : '');
      return (
        '<button type="button" class="count-chip ' + (meta.chipCls || '') + (isAct ? ' is-active' : '') + '" ' +
          'data-review-class="' + key + '" aria-pressed="' + isAct + '" ' +
          'title="' + escapeHtml(title) + (disabled ? '' : ' — clique para percorrer cada jogada') + '"' +
          (disabled ? ' disabled' : '') + '>' +
          labelPrefix + escapeHtml(count + ' ' + text) +
        '</button>'
      );
    }

    if (dom.reviewCategoriesBox) {
      dom.reviewCategoriesBox.innerHTML =
        '<div class="review-cat-box__head">' +
          '<span class="review-cat-box__title">Classificação dos Lances</span>' +
          '<span class="review-cat-box__hint">Clique em uma categoria para percorrer</span>' +
        '</div>' +
        '<div class="review-counts-grid">' +
          (c.brilliant > 0 ? chipBtn('brilliant', c.brilliant, 'Brilhante' + (c.brilliant > 1 ? 's' : '') + ' !!', 'Jogadas brilhantes (!! — sacrifício tático real estilo Chess.com)') : '') +
          (c.great > 0 ? chipBtn('great', c.great, 'Grande' + (c.great > 1 ? 's' : '') + ' !', 'Grandes jogadas (! — único lance bom em posição crítica, estilo Chess.com)') : '') +
          (c.computer > 0 ? chipBtn('computer', c.computer, 'Bot (Trançado)', 'Jogadas de Bot — praticamente impossíveis para humanos') : '') +
          (c.forced > 0 ? chipBtn('forced', c.forced, 'Forçada' + (c.forced > 1 ? 's' : ''), 'Jogadas forçadas sem escape (ex.: sair de xeque)') : '') +
          chipBtn('book', c.book || 0, 'Livro', 'Lances de Livro — lances de abertura convencionais (estilo Chess.com)') +
          chipBtn('best', c.best || 0, 'Melhores', 'Melhores jogadas (Dourado)') +
          chipBtn('good', c.good || 0, 'Ótimas', 'Jogadas ótimas (Azul)') +
          chipBtn('acceptable', c.acceptable || 0, 'Aceitáveis', 'Jogadas aceitáveis (Verde)') +
          chipBtn('inaccuracy', c.inaccuracy || 0, 'Imprec.', 'Imprecisões') +
          chipBtn('mistake', c.mistake || 0, 'Erros', 'Erros') +
          chipBtn('blunder', c.blunder || 0, 'Graves', 'Erros graves') +
          (c.missed_mate > 0 ? chipBtn('missed_mate', c.missed_mate, 'Mate perdido', 'Oportunidades de xeque-mate perdidas') : '') +
        '</div>';
    }

    // 3. Cartão de Foco do Lance / Timebar da Categoria (sempre visível sem scroll!)
    if (!dom.reviewFocusCard) return;

    if (activeCat) {
      var catMoves = getReviewMovesForCategory(activeCat);
      if (catMoves.length > 0) {
        var idx = Math.max(0, Math.min(state.review.categoryIdx || 0, catMoves.length - 1));
        state.review.categoryIdx = idx;
        var curEntry = catMoves[idx];
        var catMeta = REVIEW_CATEGORY_META[activeCat] || { label: activeCat, singular: activeCat, toneCls: '', isProblem: false, showDiagnosis: false };
        var mvLabel = curEntry.moveNumber + (curEntry.color === 'w' ? '. ' : '... ') + curEntry.sanPT;
        var pct = Math.round(((idx + 1) / catMoves.length) * 100);
        var phaseLabel = (report.phases && report.phases[curEntry.phase]) ? report.phases[curEntry.phase].label : '';

        var segmentsHtml = catMoves.map(function (m, sIdx) {
          var sLbl = (sIdx + 1) + '/' + catMoves.length + ' — Lance ' + m.moveNumber + (m.color === 'w' ? '. ' : '... ') + m.sanPT;
          var segCls = 'rcat-seg' + (sIdx === idx ? ' is-current' : (sIdx < idx ? ' is-passed' : ''));
          return '<button type="button" class="' + segCls + '" data-cat-idx="' + sIdx + '" title="' + escapeHtml(sLbl) + '" aria-label="' + escapeHtml(sLbl) + '"></button>';
        }).join('');

        var hasBetterAlt = !!getReviewBetterHumanMove(curEntry);
        var midSlotHtml = hasBetterAlt
          ? '<button type="button" class="rcat-toggle-btn" data-cat-nav="toggle-view" title="Alternar entre posição antes do lance (com setas) e depois do lance">' +
              (state.review.showingBeforeComparison ? 'Ver lance jogado' : 'Comparar antes') +
            '</button>'
          : '<span class="rcat-phase-tag">' + escapeHtml(phaseLabel) + '</span>';

        dom.reviewFocusCard.innerHTML =
          '<div id="reviewCategoryTimebar" class="review-cat-timebar ' + catMeta.toneCls + '" aria-live="polite">' +
            '<div class="rcat-head">' +
              '<div class="rcat-head__left">' +
                '<span class="rcat-title">' + escapeHtml(catMeta.label) + '</span>' +
                '<span class="rcat-move-pill">Lance ' + escapeHtml(mvLabel) + '</span>' +
                buildMoveAccPillHtml(curEntry) +
              '</div>' +
              '<div class="rcat-head__right">' +
                '<span class="rcat-counter">' + (idx + 1) + ' / ' + catMoves.length + '</span>' +
                '<button type="button" class="rcat-close-btn" data-cat-nav="close" title="Fechar filtro de categoria" aria-label="Fechar">' + uiIcon('x', 13) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="rcat-bar-wrap">' +
              '<div class="rcat-bar-track"><span class="rcat-bar-fill" style="width:' + pct + '%"></span></div>' +
              '<div class="rcat-segments" role="group" aria-label="Linha do tempo da categoria">' + segmentsHtml + '</div>' +
            '</div>' +
            '<div class="rcat-controls">' +
              '<button type="button" class="btn btn--secondary btn--xs rcat-nav-btn" data-cat-nav="prev"' + (idx <= 0 ? ' disabled' : '') + '>' +
                uiIcon('arrowLeft', 12) + ' Retroceder' +
              '</button>' +
              midSlotHtml +
              '<button type="button" class="btn btn--primary btn--xs rcat-nav-btn" data-cat-nav="next"' + (idx >= catMoves.length - 1 ? ' disabled' : '') + '>' +
                'Avançar ' + uiIcon('arrowRight', 12) +
              '</button>' +
            '</div>' +
            buildReviewDiagAndMateHtml(curEntry, catMeta, report) +
          '</div>';
        return;
      }
    }

    // Sem categoria ativa: mostra diagnóstico ao vivo do lance atual no tabuleiro (ou guia inicial no lance 0)
    if (state.viewPly > 0 && report.moves[state.viewPly - 1]) {
      var curMv = report.moves[state.viewPly - 1];
      var mvMeta = REVIEW_CATEGORY_META[curMv.classification] || { label: curMv.classification, singular: 'Lance', toneCls: '', isProblem: false, showDiagnosis: false };
      var mvLbl = curMv.moveNumber + (curMv.color === 'w' ? '. ' : '... ') + curMv.sanPT + (curMv.classification === 'brilliant' ? '!!' : '');
      var phLbl = (report.phases && report.phases[curMv.phase]) ? report.phases[curMv.phase].label : '';
      var whoLbl = curMv.isUserMove ? 'Você' : 'Oponente';
      var toggleViewBtn = getReviewBetterHumanMove(curMv)
        ? '<button type="button" class="rcat-toggle-btn" data-toggle-current-view="' + curMv.ply + '">' +
            (state.review.showingBeforeComparison ? 'Ver lance jogado' : 'Comparar antes') +
          '</button>'
        : '';

      dom.reviewFocusCard.innerHTML =
        '<div class="review-cat-timebar review-current-focus ' + mvMeta.toneCls + '" aria-live="polite">' +
          '<div class="rcat-head">' +
            '<div class="rcat-head__left">' +
              '<span class="rcat-title">' + escapeHtml(mvMeta.singular) + '</span>' +
              '<span class="rcat-move-pill">Lance ' + escapeHtml(mvLbl) + '</span>' +
              buildMoveAccPillHtml(curMv) +
              '<span class="rcat-phase-tag">' + escapeHtml(whoLbl + (phLbl ? ' • ' + phLbl : '')) + '</span>' +
            '</div>' +
            '<div class="rcat-head__right">' + toggleViewBtn + '</div>' +
          '</div>' +
          buildReviewDiagAndMateHtml(curMv, mvMeta, report) +
        '</div>';
      return;
    }

    // Lance 0: visão inicial limpa com atalhos diretos para os pontos críticos
    var quickBtns = [];
    if (c.missed_mate > 0) {
      quickBtns.push('<button type="button" class="btn btn--secondary btn--xs" data-review-class="missed_mate">' + uiIcon('target', 12) + ' Ver ' + c.missed_mate + ' Mate' + (c.missed_mate > 1 ? 's' : '') + ' perdido' + (c.missed_mate > 1 ? 's' : '') + '</button>');
    }
    if (c.blunder > 0) {
      quickBtns.push('<button type="button" class="btn btn--primary btn--xs" data-review-class="blunder">' + uiIcon('alert', 12) + ' Percorrer ' + c.blunder + ' Grave' + (c.blunder > 1 ? 's' : '') + '</button>');
    } else if (c.mistake > 0) {
      quickBtns.push('<button type="button" class="btn btn--primary btn--xs" data-review-class="mistake">' + uiIcon('alert', 12) + ' Percorrer ' + c.mistake + ' Erro' + (c.mistake > 1 ? 's' : '') + '</button>');
    }
    if (report.turningPoint) {
      quickBtns.push('<button type="button" class="btn btn--secondary btn--xs" data-jump-compare-ply="' + report.turningPoint.ply + '">Ir ao Ponto de Virada (' + escapeHtml(report.turningPoint.moveLabel) + ')</button>');
    }

    dom.reviewFocusCard.innerHTML =
      '<div class="review-focus-idle">' +
        '<div class="review-focus-idle__head">' +
          '<span class="review-focus-idle__eyebrow">Revisão pronta</span>' +
          '<span class="rcat-move-pill">' + escapeHtml(report.openingInfo.shortName) + '</span>' +
        '</div>' +
        '<h3 class="review-focus-idle__title">' + escapeHtml(report.openingInfo.name) + '</h3>' +
        '<p class="review-focus-idle__desc">Clique em qualquer categoria acima para percorrer cada jogada com o porquê e a melhor alternativa, ou avance os lances pelo controle abaixo do tabuleiro e pelo gráfico ao lado.</p>' +
        (quickBtns.length ? '<div class="review-focus-idle__actions">' + quickBtns.join('') + '</div>' : '') +
      '</div>';
  }

  function openReviewCategory(categoryKey) {
    if (!state.review.active || !state.review.report) return;
    var list = getReviewMovesForCategory(categoryKey);
    if (!list.length) {
      showToast('Nenhum lance seu nesta categoria.');
      return;
    }
    stopMateGuide(false);
    if (state.review.activeCategory === categoryKey) {
      var nextIdx = (state.review.categoryIdx + 1) % list.length;
      jumpToReviewCategoryIndex(nextIdx);
      return;
    }
    state.review.activeCategory = categoryKey;
    state.review.categoryIdx = 0;
    jumpToReviewCategoryIndex(0);
  }

  function jumpToReviewCategoryIndex(idx, forceAfterView) {
    if (!state.review.active || !state.review.report || !state.review.activeCategory) return;
    var catKey = state.review.activeCategory;
    var list = getReviewMovesForCategory(catKey);
    if (!list.length) return;

    var clamped = Math.max(0, Math.min(idx, list.length - 1));
    state.review.categoryIdx = clamped;
    var entry = list[clamped];
    var meta = REVIEW_CATEGORY_META[catKey] || {};

    stopReviewAutoPlay();
    stopMateGuide(false);

    var entryBetter = getReviewBetterHumanMove(entry);
    if (entryBetter && !forceAfterView) {
      showMoveComparisonOnBoard(entry.ply);
    } else {
      loadPositionAtPly(entry.ply, true);
      setMoveBadgeOnBoard(entry.to, entry.classification);
      if (entry.classification === 'brilliant') {
        state.arrows.setBrilliantArrow(entry);
      } else if (!entryBetter && !meta.isProblem) {
        var tierForArrow = entry.classification === 'forced'
          ? 'forced'
          : (entry.classification === 'book'
              ? 'book'
              : (entry.classification === 'computer'
                  ? 'bot'
                  : (entry.classification === 'great'
                      ? 'great'
                      : (entry.classification === 'good'
                          ? 'good'
                          : (entry.classification === 'acceptable' ? 'acceptable' : 'best')))));
        state.arrows.setEnabled(true);
        state.arrows.setSuggestions([{
          from: entry.from,
          to: entry.to,
          uci: entry.uci,
          tier: tierForArrow
        }]);
      }
    }

    renderReviewAccuracyAndCategoryBar(state.review.report);
  }

  function closeReviewCategory() {
    stopMateGuide(false);
    state.review.activeCategory = null;
    state.review.categoryIdx = 0;
    if (state.review.report) {
      renderReviewAccuracyAndCategoryBar(state.review.report);
    }
  }

  function formatAccPct(acc) {
    if (acc === null || acc === undefined || typeof acc !== 'number' || isNaN(acc)) return '—';
    if (global.GameReviewer && typeof global.GameReviewer.formatAccuracyPct === 'function') {
      return global.GameReviewer.formatAccuracyPct(acc);
    }
    return acc >= 99.95 ? '100%' : acc.toFixed(1) + '%';
  }

  function applyMoveAccToRecord(record, evalObj, opts) {
    if (!record) return;
    opts = opts || {};
    var isBook = !!(opts.isBook || (evalObj && evalObj.classification === 'book') || record._isBook);
    var isForced = !!(opts.isForced || (evalObj && evalObj.classification === 'forced') || record._isForced);

    if (evalObj && typeof evalObj.moveAccuracy === 'number') {
      record.moveAccuracy = evalObj.moveAccuracy;
      record.winBefore = typeof evalObj.winBefore === 'number' ? evalObj.winBefore : 50;
      if (typeof evalObj.evalBeforeMover === 'number') record.evalBeforeMover = evalObj.evalBeforeMover;
      if (typeof evalObj.evalAfterMover === 'number') record.evalAfterMover = evalObj.evalAfterMover;
      return;
    }

    if (isBook || isForced) {
      record.moveAccuracy = 100;
      record.winBefore = (evalObj && typeof evalObj.winBefore === 'number') ? evalObj.winBefore : 50;
      return;
    }

    if (global.GameReviewer && typeof global.GameReviewer.computeMoveAccuracy === 'function') {
      if (typeof opts.evalBeforeMover === 'number' && typeof opts.evalAfterMover === 'number') {
        var r = global.GameReviewer.computeMoveAccuracy(opts.evalBeforeMover, opts.evalAfterMover, {
          isBook: isBook,
          isForced: isForced
        });
        record.moveAccuracy = r.accuracy;
        record.winBefore = r.winBefore;
        record.evalBeforeMover = opts.evalBeforeMover;
        record.evalAfterMover = opts.evalAfterMover;
        return;
      }
      if (typeof record.cpLoss === 'number') {
        var f = global.GameReviewer.computeMoveAccuracy(0, -Math.max(0, record.cpLoss), {
          isBook: isBook,
          isForced: isForced
        });
        record.moveAccuracy = f.accuracy;
        record.winBefore = f.winBefore;
      }
    }
  }

  function getAccThermTone(acc) {
    if (acc === null || acc === undefined) return 'is-idle';
    if (acc >= 85) return 'is-elite';
    if (acc >= 68) return 'is-high';
    if (acc >= 48) return 'is-mid';
    return 'is-low';
  }

  function cpLossFallbackFromClass(cls) {
    var map = {
      book: 0,
      forced: 0,
      brilliant: 0,
      great: 0,
      computer: 0,
      best: 4,
      good: 26,
      acceptable: 78,
      inaccuracy: 150,
      mistake: 230,
      blunder: 380,
      missed_mate: 360
    };
    return typeof map[cls] === 'number' ? map[cls] : null;
  }

  function computeLiveBoardAccuracies() {
    // 1. Revisão da Partida: precisão CAPS2 completa do relatório analisado
    if (state.review.active && state.review.report) {
      var rep = state.review.report;
      return {
        whiteAcc: rep.userColor === 'w' ? rep.userAccuracy : rep.opponentAccuracy,
        blackAcc: rep.userColor === 'b' ? rep.userAccuracy : rep.opponentAccuracy,
        whitePerfElo: rep.userColor === 'w' ? rep.userPerfElo : rep.opponentPerfElo,
        blackPerfElo: rep.userColor === 'b' ? rep.userPerfElo : rep.opponentPerfElo,
        chessComAcc: rep.chessComAcc || null,
        userColor: rep.userColor,
        oppLabel: null,
        whiteCount: null,
        blackCount: null,
        modeLabel: 'Revisão'
      };
    }

    // 2. Modo Aprender / Praticar (Chessreps)
    if (state.learn.active) {
      var uSideL = state.learn.userSide || 'w';
      var lCor = state.learn.correctMoves || 0;
      var lWrg = state.learn.wrongAttempts || 0;
      var lTot = lCor + lWrg;
      var uAccL = lTot > 0 ? Number(((lCor / lTot) * 100).toFixed(1)) : null;
      var oppPlayedL = state.history.some(function (h) { return h.color !== uSideL; });
      return {
        whiteAcc: uSideL === 'w' ? uAccL : (oppPlayedL ? 100 : null),
        blackAcc: uSideL === 'b' ? uAccL : (oppPlayedL ? 100 : null),
        userColor: uSideL,
        oppLabel: 'Linha',
        whiteCount: uSideL === 'w' ? lTot : null,
        blackCount: uSideL === 'b' ? lTot : null,
        modeLabel: 'Aprender'
      };
    }

    // 3. Curso Progressivo "Aprendizado" (Lições)
    if (state.course.active) {
      var ls = getActiveCourseLesson();
      var uSideC = (ls && ls.side) || (state.orientation === 'black' ? 'b' : 'w');
      var cCor = state.course.sessionCorrect || 0;
      var cWrg = state.course.sessionWrong || 0;
      var cTot = cCor + cWrg;
      var uAccC = cTot > 0 ? Number(((cCor / cTot) * 100).toFixed(1)) : null;
      return {
        whiteAcc: uSideC === 'w' ? uAccC : null,
        blackAcc: uSideC === 'b' ? uAccC : null,
        userColor: uSideC,
        oppLabel: 'Lição',
        whiteCount: uSideC === 'w' ? cTot : null,
        blackCount: uSideC === 'b' ? cTot : null,
        modeLabel: 'Lições'
      };
    }

    // 4. Puzzles Realistas
    if (state.puzzle.active) {
      var pz = getActivePuzzle();
      var uSideP = (pz && pz.side) || (state.orientation === 'black' ? 'b' : 'w');
      var pCor = state.puzzle.sessionCorrect || 0;
      var pWrg = state.puzzle.sessionWrong || 0;
      var pTot = pCor + pWrg;
      var uAccP = pTot > 0 ? Number(((pCor / pTot) * 100).toFixed(1)) : null;
      return {
        whiteAcc: uSideP === 'w' ? uAccP : null,
        blackAcc: uSideP === 'b' ? uAccP : null,
        userColor: uSideP,
        oppLabel: 'Puzzle',
        whiteCount: uSideP === 'w' ? pTot : null,
        blackCount: uSideP === 'b' ? pTot : null,
        modeLabel: 'Puzzles'
      };
    }

    // 5. Estudo Livre, Aberturas (Aberto / Trancado), Jogar vs IA e Ler Print — Modelo CAPS2 ao vivo (Win% + Volatilidade + Harmônica)
    var isVsBot = state.mode === 'bot-w' || state.mode === 'bot-b';
    var uSide = state.mode === 'bot-w' ? 'w' : (state.mode === 'bot-b' ? 'b' : (state.userSide || 'w'));
    var wRecords = [];
    var bRecords = [];
    var sliceLen = Math.min(state.viewPly, state.history.length);
    var hasCaps = !!(global.GameReviewer && typeof global.GameReviewer.computeCaps2Accuracy === 'function');

    for (var i = 0; i < sliceLen; i++) {
      var rec = state.history[i];
      if (!rec) continue;
      var isBookRec = rec.classification === 'book' || !!rec._isBook;
      var isForcedRec = rec.classification === 'forced' || !!rec._isForced;
      var moveAcc = null;

      if (typeof rec.moveAccuracy === 'number') {
        moveAcc = rec.moveAccuracy;
      } else {
        var loss = typeof rec.cpLoss === 'number' ? rec.cpLoss : cpLossFallbackFromClass(rec.classification);
        if (loss === null) continue;
        if (hasCaps && typeof global.GameReviewer.computeMoveAccuracy === 'function') {
          moveAcc = global.GameReviewer.computeMoveAccuracy(0, -Math.max(0, Math.min(650, loss)), {
            isBook: isBookRec,
            isForced: isForcedRec
          }).accuracy;
        } else {
          moveAcc = Math.max(0, Math.min(100, 100 - loss * 0.25));
        }
      }

      var item = {
        accuracy: moveAcc,
        winBefore: typeof rec.winBefore === 'number' ? rec.winBefore : 50,
        isBook: isBookRec,
        isForced: isForcedRec
      };
      if (rec.color === 'w') wRecords.push(item);
      else bRecords.push(item);
    }

    if (state.openingPracticeMode === 'locked' && state.lockedWrongAttempts > 0) {
      var targetArr = uSide === 'w' ? wRecords : bRecords;
      for (var lw = 0; lw < state.lockedWrongAttempts; lw++) {
        targetArr.push({ accuracy: 34, winBefore: 50, isBook: false, isForced: false });
      }
    }

    function aggAcc(arr) {
      if (!arr.length) return null;
      if (hasCaps) return global.GameReviewer.computeCaps2Accuracy(arr);
      var s = 0;
      for (var k = 0; k < arr.length; k++) s += arr[k].accuracy;
      return Number((s / arr.length).toFixed(1));
    }

    return {
      whiteAcc: aggAcc(wRecords),
      blackAcc: aggAcc(bRecords),
      userColor: uSide,
      oppLabel: isVsBot ? 'IA' : null,
      whiteCount: wRecords.length,
      blackCount: bRecords.length,
      modeLabel: isVsBot ? 'vs IA' : (state.activeLeftTab === 'scan' ? 'Print' : 'Estudo')
    };
  }

  function updateReviewAccuracyThermometer(report) {
    if (!dom.reviewAccThermometer) return;

    // Sempre visível ao lado esquerdo do termômetro de avaliação em TODOS os tabuleiros!
    dom.reviewAccThermometer.hidden = false;

    var info;
    if (report && state.review.active) {
      info = {
        whiteAcc: report.userColor === 'w' ? report.userAccuracy : report.opponentAccuracy,
        blackAcc: report.userColor === 'b' ? report.userAccuracy : report.opponentAccuracy,
        whitePerfElo: report.userColor === 'w' ? report.userPerfElo : report.opponentPerfElo,
        blackPerfElo: report.userColor === 'b' ? report.userPerfElo : report.opponentPerfElo,
        chessComAcc: report.chessComAcc || null,
        userColor: report.userColor,
        oppLabel: null,
        whiteCount: null,
        blackCount: null,
        modeLabel: 'Revisão'
      };
    } else {
      info = computeLiveBoardAccuracies();
    }

    var topIsBlack = state.orientation === 'white';
    var topColor = topIsBlack ? 'b' : 'w';
    var botColor = topIsBlack ? 'w' : 'b';
    var topRaw = topIsBlack ? info.blackAcc : info.whiteAcc;
    var botRaw = topIsBlack ? info.whiteAcc : info.blackAcc;
    var topAcc = typeof topRaw === 'number' ? Math.max(0, Math.min(100, topRaw)) : null;
    var botAcc = typeof botRaw === 'number' ? Math.max(0, Math.min(100, botRaw)) : null;
    var topCnt = topIsBlack ? info.blackCount : info.whiteCount;
    var botCnt = topIsBlack ? info.whiteCount : info.blackCount;
    var topPerfElo = topIsBlack ? info.blackPerfElo : info.whitePerfElo;
    var botPerfElo = topIsBlack ? info.whitePerfElo : info.blackPerfElo;
    var topOffAcc = info.chessComAcc ? (topColor === 'w' ? info.chessComAcc.white : info.chessComAcc.black) : null;
    var botOffAcc = info.chessComAcc ? (botColor === 'w' ? info.chessComAcc.white : info.chessComAcc.black) : null;
    var topIsUser = info.userColor === topColor;
    var botIsUser = info.userColor === botColor;

    var topLblText = topIsUser ? 'Você' : (info.oppLabel || (topColor === 'w' ? 'Brancas' : 'Pretas'));
    var botLblText = botIsUser ? 'Você' : (info.oppLabel || (botColor === 'w' ? 'Brancas' : 'Pretas'));

    if (dom.accThermTopNum) dom.accThermTopNum.textContent = formatAccPct(topAcc);
    if (dom.accThermBotNum) dom.accThermBotNum.textContent = formatAccPct(botAcc);
    if (dom.accThermTopLbl) dom.accThermTopLbl.textContent = topLblText;
    if (dom.accThermBotLbl) dom.accThermBotLbl.textContent = botLblText;

    if (dom.accThermTopDot) dom.accThermTopDot.className = 'acc-therm__dot acc-therm__dot--' + topColor;
    if (dom.accThermBotDot) dom.accThermBotDot.className = 'acc-therm__dot acc-therm__dot--' + botColor;

    var topSideName = (topColor === 'w' ? 'Brancas' : 'Pretas') + (topIsUser ? ' (Você)' : (info.oppLabel ? ' (' + info.oppLabel + ')' : ''));
    var botSideName = (botColor === 'w' ? 'Brancas' : 'Pretas') + (botIsUser ? ' (Você)' : (info.oppLabel ? ' (' + info.oppLabel + ')' : ''));

    function buildThermTip(sideName, accVal, cnt, perfElo, offAcc) {
      if (accVal === null) return sideName + ': faça um lance para calcular a precisão CAPS2 ao vivo';
      var parts = [sideName + ': ' + formatAccPct(accVal) + ' precisão CAPS2'];
      if (cnt) parts.push('(' + cnt + ' lance' + (cnt > 1 ? 's' : '') + ')');
      if (perfElo) parts.push('• Desempenho ~' + perfElo + ' Elo');
      if (typeof offAcc === 'number') parts.push('• Oficial Chess.com: ' + formatAccPct(offAcc));
      return parts.join(' ');
    }

    if (dom.accThermTopCap) {
      dom.accThermTopCap.className = 'acc-therm__cap acc-therm__cap--top ' + getAccThermTone(topAcc) + (topIsUser ? ' is-user' : '');
      dom.accThermTopCap.title = buildThermTip(topSideName, topAcc, topCnt, topPerfElo, topOffAcc);
    }
    if (dom.accThermBotCap) {
      dom.accThermBotCap.className = 'acc-therm__cap acc-therm__cap--bot ' + getAccThermTone(botAcc) + (botIsUser ? ' is-user' : '');
      dom.accThermBotCap.title = buildThermTip(botSideName, botAcc, botCnt, botPerfElo, botOffAcc);
    }

    if (dom.accThermTopFill) {
      dom.accThermTopFill.className = 'acc-therm__fill acc-therm__fill--top ' + getAccThermTone(topAcc);
      dom.accThermTopFill.style.height = (topAcc !== null ? topAcc : 0) + '%';
    }
    if (dom.accThermBotFill) {
      dom.accThermBotFill.className = 'acc-therm__fill acc-therm__fill--bot ' + getAccThermTone(botAcc);
      dom.accThermBotFill.style.height = (botAcc !== null ? botAcc : 0) + '%';
    }
  }

  function renderReviewReportSummary(report) {
    dom.reviewPlayersHeading.textContent =
      report.whitePlayer + (report.whiteElo ? ' (' + report.whiteElo + ')' : '') +
      ' vs ' +
      report.blackPlayer + (report.blackElo ? ' (' + report.blackElo + ')' : '');

    // 0. Termômetro de Precisão ao lado do tabuleiro (ambos os lados!)
    updateReviewAccuracyThermometer(report);

    // 1. Precisão, Contadores Clicáveis & Timebar por Categoria
    renderReviewAccuracyAndCategoryBar(report);

    // 2. Ponto de Virada ("Em qual lance você começou a perder")
    if (report.turningPoint) {
      var tp = report.turningPoint;
      dom.reviewTurningPointBox.innerHTML =
        '<div class="review-block__label"><span>' + uiIcon('alert', 14) + ' Ponto de Virada</span></div>' +
        '<div class="turning-point-card">' +
          '<span class="turning-point__title">' + escapeHtml(tp.headline) + '</span>' +
          '<span class="turning-point__swing">Avaliação: ' + escapeHtml(tp.evalBefore) + ' → ' + escapeHtml(tp.evalAfter) +
            (tp.bestSanPT ? ' &bull; Melhor: ' + escapeHtml(tp.bestSanPT) : '') + '</span>' +
          '<p class="turning-point__detail">' + escapeHtml(tp.detail) + '</p>' +
          '<div>' +
            '<button type="button" class="btn btn--primary btn--xs" data-jump-compare-ply="' + tp.ply + '">' +
              uiIcon('target', 13) + ' Ver lance ' + escapeHtml(tp.moveLabel) + ' no tabuleiro' +
            '</button>' +
          '</div>' +
        '</div>';
    } else {
      dom.reviewTurningPointBox.innerHTML =
        '<div class="review-block__label"><span>' + uiIcon('trend', 14) + ' Estabilidade na Partida</span></div>' +
        '<div class="turning-point-card turning-point-card--clean">' +
          '<span class="turning-point__title">Sem queda crítica de avaliação</span>' +
          '<p class="turning-point__detail">Você manteve controle sólido ao longo do jogo, sem nenhum colapso brusco.</p>' +
        '</div>';
    }

    // 3. Gráfico SVG clicável
    renderEvalGraph(report, 0);

    // 3.5. Jogadas Brilhantes (!!) no replay
    if (dom.reviewBrilliantsBox) {
      if (report.brilliantMoves && report.brilliantMoves.length > 0) {
        dom.reviewBrilliantsBox.hidden = false;
        var brItems = report.brilliantMoves.map(function (bm) {
          var mvLbl = bm.moveNumber + (bm.color === 'w' ? '. ' : '... ') + bm.sanPT + '!!';
          var who = bm.isUserMove ? 'Você' : 'Oponente';
          return (
            '<div class="brilliant-move-item">' +
              '<div>' +
                '<strong>' + escapeHtml(mvLbl) + ' (' + who + ')</strong>' +
                '<span>' + escapeHtml(bm.reason) + '</span>' +
              '</div>' +
              '<button type="button" class="btn btn--primary btn--xs" data-jump-brilliant-ply="' + bm.ply + '">Ver !!</button>' +
            '</div>'
          );
        }).join('');
        dom.reviewBrilliantsBox.innerHTML =
          '<div class="review-block__label"><span>' + uiIcon('trophy', 14) + ' Jogadas Brilhantes (' + report.brilliantMoves.length + ')</span></div>' +
          brItems;
      } else {
        dom.reviewBrilliantsBox.hidden = true;
      }
    }

    // 4. Oportunidades de Xeque-Mate perdidas
    if (report.missedMates.length > 0) {
      var mateItems = report.missedMates.map(function (mm) {
        var mvLabel = mm.moveNumber + (mm.color === 'w' ? '. ' : '... ');
        return (
          '<div class="missed-mate-item">' +
            '<div class="missed-mate-item__info">' +
              '<strong>Mate em ' + mm.mateIn + ' no lance ' + mvLabel + '</strong>' +
              '<span>Jogou ' + escapeHtml(mm.playedSanPT) + ' • Linha: </span>' +
              '<span class="missed-mate-item__seq">' + escapeHtml(mm.lineSanPT.join(' → ')) + '</span>' +
            '</div>' +
            '<button type="button" class="btn btn--primary btn--xs" data-jump-compare-ply="' + mm.ply + '">Ver</button>' +
          '</div>'
        );
      }).join('');

      dom.reviewMissedMatesBox.innerHTML =
        '<div class="review-block__label"><span>' + uiIcon('target', 14) + ' Oportunidades de Xeque-Mate (' + report.missedMates.length + ')</span></div>' +
        mateItems;
    } else {
      dom.reviewMissedMatesBox.innerHTML =
        '<div class="review-block__label"><span>' + uiIcon('target', 14) + ' Oportunidades de Xeque-Mate</span></div>' +
        '<div class="turning-point-card turning-point-card--clean">' +
          '<p class="turning-point__detail">Nenhum xeque-mate forçado (em 1 a 3 lances) foi desperdiçado nesta partida.</p>' +
        '</div>';
    }

    // 5. Desempenho por fase (Início / Meio / Final)
    var phaseOrder = ['opening', 'middlegame', 'endgame'];
    var phaseRows = phaseOrder.map(function (pk) {
      var ph = report.phases[pk];
      var isWeakest = pk === report.weakestPhaseKey;
      if (ph.moveCount === 0) {
        return (
          '<div class="phase-row">' +
            '<div class="phase-row__top"><span>' + escapeHtml(ph.label) + '</span><span>Não alcançado</span></div>' +
          '</div>'
        );
      }
      var barTone = ph.accuracy >= 78 ? 'high' : (ph.accuracy >= 58 ? 'mid' : 'low');
      var errCount = ph.mistakes + ph.blunders + ph.missedMates;
      return (
        '<div class="phase-row">' +
          '<div class="phase-row__top">' +
            '<span>' + escapeHtml(ph.label) + (isWeakest ? '<span class="phase-focus-tag">Melhorar</span>' : '') + '</span>' +
            '<strong>' + escapeHtml(formatAccPct(ph.accuracy)) + ' (' + errCount + ' erro' + (errCount === 1 ? '' : 's') + ')</strong>' +
          '</div>' +
          '<div class="phase-bar-track">' +
            '<div class="phase-bar-fill phase-bar-fill--' + barTone + '" style="width: ' + ph.accuracy + '%"></div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    dom.reviewPhasesBox.innerHTML =
      '<div class="review-block__label">' +
        '<span>' + uiIcon('chart', 14) + ' Desempenho por Fase</span>' +
        '<span class="mini-eval-tag">' + escapeHtml(report.openingInfo.shortName) + '</span>' +
      '</div>' +
      phaseRows;

    // 6. Dicas Personalizadas (+ botão para treinar a abertura da partida!)
    var tipsHtml = report.tips.map(function (t) {
      return (
        '<div class="tip-item tip-item--' + escapeHtml(t.severity || 'info') + '">' +
          '<span class="tip-item__tag">' + escapeHtml(t.tag) + '</span>' +
          '<span>' + escapeHtml(t.text) + '</span>' +
        '</div>'
      );
    }).join('');

    var trainBtnHtml = report.openingInfo && report.openingInfo.openingId
      ? '<button type="button" class="btn btn--primary btn--sm" data-train-opening="' + escapeHtml(report.openingInfo.openingId) + '">' +
          uiIcon('target', 14) + ' Treinar ' + escapeHtml(report.openingInfo.shortName) + ' desde o lance 1' +
        '</button>'
      : '';

    dom.reviewTipsBox.innerHTML =
      '<div class="review-block__label"><span>' + uiIcon('bulb', 14) + ' Dicas Personalizadas</span></div>' +
      tipsHtml +
      trainBtnHtml;

    if (dom.reviewInsightsBadge) {
      var insCount = (report.missedMates ? report.missedMates.length : 0) + (report.brilliantMoves ? report.brilliantMoves.length : 0);
      dom.reviewInsightsBadge.textContent = String(insCount);
      dom.reviewInsightsBadge.hidden = insCount === 0;
    }
  }

  function renderEvalGraph(report, currentPly) {
    if (!dom.evalGraphWrap || !report || !report.evalSeries.length) return;
    var series = report.evalSeries;
    var w = 320;
    var h = 74;
    var n = Math.max(1, series.length - 1);

    function xAt(ply) {
      return (ply / n) * w;
    }
    function yAt(cpWhite) {
      var pctWhite = global.GameReviewer.evalToWhitePercent(cpWhite);
      // Topo = vantagem Brancas (100% -> y=2), Base = vantagem Pretas (0% -> y=h-2)
      return h - (pctWhite / 100) * h;
    }

    var linePts = [];
    for (var i = 0; i < series.length; i++) {
      linePts.push(xAt(i).toFixed(1) + ',' + yAt(series[i]).toFixed(1));
    }

    // Polígono branco preenchido da curva até a base (como no Chess.com)
    var polyPts = '0,' + h + ' ' + linePts.join(' ') + ' ' + w + ',' + h;

    var tpMarker = '';
    if (report.turningPoint) {
      var tx = xAt(report.turningPoint.ply).toFixed(1);
      var ty = yAt(series[report.turningPoint.ply] || 0).toFixed(1);
      tpMarker =
        '<line x1="' + tx + '" y1="0" x2="' + tx + '" y2="' + h + '" stroke="rgba(231,90,77,0.65)" stroke-dasharray="3 2" stroke-width="1.4" />' +
        '<circle cx="' + tx + '" cy="' + ty + '" r="4.2" fill="#e75a4d" stroke="#fff" stroke-width="1.3" />';
    }

    var cx = xAt(currentPly).toFixed(1);
    var cy = yAt(series[currentPly] || 0).toFixed(1);

    dom.evalGraphWrap.innerHTML =
      '<svg class="eval-graph-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
        '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="#1b1917" />' +
        '<polygon points="' + polyPts + '" fill="rgba(241, 240, 236, 0.78)" />' +
        '<line x1="0" y1="' + (h / 2) + '" x2="' + w + '" y2="' + (h / 2) + '" stroke="rgba(255,255,255,0.28)" stroke-dasharray="3 3" stroke-width="1" />' +
        '<polyline points="' + linePts.join(' ') + '" fill="none" stroke="#81b64c" stroke-width="1.6" />' +
        tpMarker +
        '<line x1="' + cx + '" y1="0" x2="' + cx + '" y2="' + h + '" stroke="#95cb5d" stroke-width="2" />' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="3.6" fill="#95cb5d" stroke="#1b1917" stroke-width="1.2" />' +
      '</svg>';
  }

  // Modo "Tentar acertar este lance" na Revisão de Partida
  function startReviewRetry(ply) {
    if (!state.review.active || !state.review.report) return;
    var entry = state.review.report.moves[ply - 1];
    var targetBest = getReviewBetterHumanMove(entry);
    if (!entry || !targetBest) return;

    stopReviewAutoPlay();
    stopMateGuide(false);
    clearMoveBadgeOnBoard();
    state.viewPly = ply;
    state.review.showingBeforeComparison = true;
    state.review.retryEntry = entry;
    state.game = new global.Chess(entry.fenBefore);
    state.board.position(entry.fenBefore, true);
    state.arrows.setSuggestions([]);

    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
    updateEvalBar(entry.evalBeforeWhite);

    var mvLbl = entry.moveNumber + (entry.color === 'w' ? '. ' : '... ');
    state.review.retryFeedback = {
      ply: entry.ply,
      type: 'prompt',
      title: 'Encontre a melhor jogada no lance ' + mvLbl,
      text: 'Você havia jogado ' + entry.sanPT + '. Mova a peça correta no tabuleiro agora.'
    };
    setCoachCard({
      status: 'good',
      badge: 'Tentar Novamente',
      title: 'Encontre uma jogada melhor no lance ' + mvLbl,
      message: 'Você havia jogado ' + entry.sanPT + '. Tente encontrar a jogada recomendada no tabuleiro agora (ou clique em "Ver resposta").',
      detectedTag: state.review.report.openingInfo.shortName
    });
    if (dom.coachRetryBar) dom.coachRetryBar.hidden = false;
    renderReviewAccuracyAndCategoryBar(state.review.report);
  }

  function handleReviewRetryMove(moveParams, options) {
    var entry = state.review.retryEntry;
    var targetBest = getReviewBetterHumanMove(entry);
    if (!entry || !targetBest) return null;

    var sim = new global.Chess(entry.fenBefore);
    var mv = sim.move(moveParams);
    if (!mv) return null;

    var playedUci = global.ChessUtils.moveToUci(mv);
    var playedSanPT = global.ChessUtils.formatSanPT(mv.san);

    if (playedUci === targetBest.uci) {
      state.review.retryEntry = null;
      state.review.retryFeedback = {
        ply: entry.ply,
        type: 'correct',
        title: 'Você acertou! ' + playedSanPT + ' era a melhor jogada.',
        text: targetBest.reason || entry.bestMoveWhy || 'Excelente cálculo!'
      };
      state.game = sim;
      state.board.position(sim.fen(), options.animate !== false);
      SoundFX.brilliant();
      state.arrows.setCorrectionArrow(targetBest);
      setCoachCard({
        status: 'best',
        badge: 'Você Acertou',
        title: 'Excelente! ' + playedSanPT + ' era a melhor jogada.',
        message: targetBest.reason || 'Excelente decisão!',
        detectedTag: state.review.report.openingInfo.shortName
      });
      renderReviewAccuracyAndCategoryBar(state.review.report);
      return mv;
    }

    SoundFX.error();
    clearSelection();
    if (options.syncBoard !== false) {
      state.board.position(entry.fenBefore, false);
    }
    state.review.retryFeedback = {
      ply: entry.ply,
      type: 'wrong',
      title: playedSanPT + ' ainda não é a melhor opção',
      text: 'Tente outro lance no tabuleiro ou clique em "Ver resposta" para revelar a seta dourada.'
    };
    setCoachCard({
      status: 'deviation',
      badge: 'Tente de novo',
      title: playedSanPT + ' ainda não é a melhor opção',
      message: 'Tente outro lance no tabuleiro ou clique em "Ver seta dourada vs erro" para revelar a solução.',
      detectedTag: state.review.report.openingInfo.shortName
    });
    renderReviewAccuracyAndCategoryBar(state.review.report);
    return null;
  }

  // Mostra a posição EXATA ANTES de um lance não-melhor com seta da jogada vs DOURADA (melhor jogada humana)
  function showMoveComparisonOnBoard(ply) {
    if (!state.review.active || !state.review.report) return;
    var entry = state.review.report.moves[ply - 1];
    if (!entry) return;

    stopReviewAutoPlay();
    stopMateGuide(false);
    clearMoveBadgeOnBoard();
    state.viewPly = ply;
    state.review.showingBeforeComparison = true;
    state.review.retryEntry = null;
    state.review.retryFeedback = null;
    syncReviewCategoryToPly(ply);
    state.game = new global.Chess(entry.fenBefore);
    state.board.position(entry.fenBefore, true);

    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
    updateEvalBar(entry.evalBeforeWhite);
    renderEvalGraph(state.review.report, ply);

    var betterHuman = getReviewBetterHumanMove(entry);
    var isGoodMove = entry.classification === 'good';
    var isAcceptableMove = entry.classification === 'acceptable';

    state.arrows.setEnabled(true);
    if ((isAcceptableMove || isGoodMove) && betterHuman) {
      if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;
      state.arrows.setSuggestions([
        { from: entry.from, to: entry.to, uci: entry.uci, tier: isGoodMove ? 'good' : 'acceptable' },
        { from: betterHuman.from, to: betterHuman.to, uci: betterHuman.uci, tier: 'best' }
      ]);
    } else if (betterHuman) {
      if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = false;
      state.arrows.setReviewArrows(
        { from: entry.from, to: entry.to, uci: entry.uci },
        betterHuman,
        'best'
      );
    } else {
      if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;
      state.arrows.setSuggestions([]);
    }

    var meta = global.GameReviewer.getClassMeta(entry.classification);
    var moveLabel = entry.moveNumber + (entry.color === 'w' ? '. ' : '... ') + entry.sanPT;
    var cardTone = ['blunder', 'mistake', 'missed_mate'].indexOf(entry.classification) !== -1
      ? 'deviation'
      : (entry.classification === 'inaccuracy' || isAcceptableMove ? 'acceptable' : (isGoodMove ? 'good' : 'best'));

    var arrowHint = isGoodMove
      ? ' (Seta azul = lance jogado • Seta dourada e casas douradas = melhor jogada humana)'
      : (isAcceptableMove
          ? ' (Seta verde = lance jogado • Seta dourada e casas douradas = melhor jogada humana)'
          : ' (Seta vermelha = lance jogado • Seta dourada e casas douradas = melhor jogada humana)');

    var cmpMsg = entry.whyText || entry.explanation;
    if (betterHuman && betterHuman.reason && cmpMsg.indexOf(betterHuman.reason) === -1) {
      cmpMsg += ' Motivo de ' + betterHuman.sanPT + ': ' + betterHuman.reason;
    }

    setCoachCard({
      status: cardTone,
      badge: meta.short + ' ' + meta.label + ' (Comparação)',
      title: 'Lance ' + moveLabel + (betterHuman ? ' vs Melhor: ' + betterHuman.sanPT : ''),
      message: cmpMsg + arrowHint,
      detectedTag: state.review.report.openingInfo.name
    });

    if (dom.coachRetryBar) {
      dom.coachRetryBar.hidden = !betterHuman;
    }

    if (betterHuman) {
      dom.suggestionsSourceTag.textContent = 'Melhor Jogada Humana';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--theory';
      renderRareMoveAdvanceWarning(null);
      renderSuggestionCards([
        {
          uci: betterHuman.uci,
          from: betterHuman.from,
          to: betterHuman.to,
          sanPT: betterHuman.sanPT,
          tier: 'best',
          isBotMove: false,
          isRareForHumans: false,
          isComputerOnly: false,
          moveAccuracy: 100,
          reviewAccBefore: typeof entry.overallAccAfter === 'number' ? entry.overallAccAfter : null,
          reviewAccAfter: typeof entry.overallAccIfBest === 'number' ? entry.overallAccIfBest : null,
          reviewAccDelta: typeof entry.bestAccGainVsPlayed === 'number' ? entry.bestAccGainVsPlayed : 0,
          isReviewGain: typeof entry.bestAccGainVsPlayed === 'number' && entry.bestAccGainVsPlayed > 0.05,
          reason: betterHuman.reason
        }
      ]);
    }
    renderReviewAccuracyAndCategoryBar(state.review.report);
  }

  function renderReviewMoveFocus(ply) {
    var report = state.review.report;
    if (!report) return;

    syncReviewCategoryToPly(ply);
    var cp = report.evalSeries[ply] || 0;
    updateEvalBar(cp);
    renderEvalGraph(report, ply);

    if (ply === 0) {
      clearMoveBadgeOnBoard();
      if (dom.coachRetryBar) dom.coachRetryBar.hidden = true;
      if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;
      state.arrows.setSuggestions([]);
      setCoachCard({
        status: 'good',
        badge: 'Revisão Pronta',
        title: report.openingInfo.name + ' • Precisão ' + formatAccPct(report.userAccuracy),
        message: 'Clique em uma categoria de lance, no gráfico de vantagem ou nos controles abaixo do tabuleiro para inspecionar cada momento.',
        detectedTag: report.openingInfo.eco || '',
        bestPillText: ''
      });
      dom.suggestionsSourceTag.textContent = 'Revisão da Partida';
      dom.suggestionsSourceTag.className = 'source-pill';
      syncArrowBiasUI(false);
      renderRareMoveAdvanceWarning(null);
      dom.suggestionsList.innerHTML = '<div class="suggestions-empty">Avance os lances ou escolha uma categoria de lance para ver as recomendações.</div>';
      renderReviewAccuracyAndCategoryBar(report);
      return;
    }

    var entry = report.moves[ply - 1];
    if (!entry) return;

    var meta = global.GameReviewer.getClassMeta(entry.classification);
    var moveLabel = entry.moveNumber + (entry.color === 'w' ? '. ' : '... ') + entry.sanPT;
    var isProblem = ['inaccuracy', 'mistake', 'blunder', 'missed_mate'].indexOf(entry.classification) !== -1 || !!entry.openingDeviation;
    var betterHuman = getReviewBetterHumanMove(entry);

    if (!state.review.showingBeforeComparison) {
      setMoveBadgeOnBoard(entry.to, entry.classification);
    }

    var toneMap = {
      brilliant: 'brilliant',
      great: 'great',
      computer: 'computer',
      forced: 'forced',
      book: 'book',
      best: 'best',
      good: 'good',
      acceptable: 'acceptable',
      inaccuracy: 'inaccuracy',
      mistake: 'deviation',
      blunder: 'deviation',
      missed_mate: 'deviation'
    };

    var coachMsg = entry.explanation || '';
    if (betterHuman && betterHuman.reason && coachMsg.indexOf(betterHuman.reason) === -1) {
      coachMsg += (coachMsg ? ' • ' : '') + 'Por que ' + betterHuman.sanPT + ' era melhor: ' + betterHuman.reason;
    }

    setCoachCard({
      status: toneMap[entry.classification] || 'neutral',
      badge: meta.short + ' ' + meta.label + ' • ' + report.phases[entry.phase].label,
      title: 'Lance ' + moveLabel +
        (entry.classification === 'brilliant' ? '!!' : (entry.classification === 'great' ? '!' : '')) +
        (betterHuman ? ' — Melhor: ' + betterHuman.sanPT : ''),
      message: coachMsg,
      detectedTag: report.openingInfo.shortName,
      bestPillText: betterHuman ? ('Melhor: ' + betterHuman.sanPT) : ''
    });

    if (dom.coachRetryBar) {
      dom.coachRetryBar.hidden = !betterHuman;
    }

    if (entry.classification === 'brilliant') {
      if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;
      state.arrows.setEnabled(true);
      state.arrows.setBrilliantArrow(entry);
      SoundFX.brilliant();
      dom.suggestionsSourceTag.textContent = 'Jogada Brilhante !!';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--theory';
      renderSuggestionCards([
        {
          uci: entry.uci,
          from: entry.from,
          to: entry.to,
          sanPT: entry.sanPT + '!!',
          tier: 'brilliant',
          isBrilliant: true,
          moveAccuracy: entry.moveAccuracy,
          reviewAccBefore: entry.overallAccBefore,
          reviewAccAfter: entry.overallAccAfter,
          reviewAccDelta: entry.overallAccDelta,
          reason: entry.brilliantReason || 'Sacrifício tático humano excepcional!'
        }
      ]);
    } else if (betterHuman) {
      state.arrows.setEnabled(true);
      if (isProblem) {
        if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = false;
        state.arrows.setReviewArrows(
          { from: entry.from, to: entry.to, uci: entry.uci },
          betterHuman,
          'best'
        );
      } else {
        if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;
        state.arrows.setSuggestions([betterHuman]);
      }

      dom.suggestionsSourceTag.textContent = entry.openingDeviation ? 'Teoria da Abertura' : 'Melhor Jogada Humana';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--theory';
      renderRareMoveAdvanceWarning(null);

      var revGainStrip = (typeof entry.bestAccGainVsPlayed === 'number' && entry.bestAccGainVsPlayed > 0.05)
        ? buildAccImpactStripHtml({
            moveAcc: 100,
            beforeAcc: entry.overallAccAfter,
            afterAcc: entry.overallAccIfBest,
            delta: entry.bestAccGainVsPlayed,
            hasHistory: true,
            isReviewGain: true
          }, false)
        : '';

      dom.suggestionsList.innerHTML =
        '<button type="button" class="suggestion-card suggestion-card--best" data-compare-current-ply="' + ply + '">' +
          '<span class="suggestion-card__arrow-icon" aria-hidden="true">' + uiIcon('eye', 14) + '</span>' +
          '<div class="suggestion-card__body">' +
            '<div class="suggestion-card__head">' +
              '<span class="suggestion-card__san">Melhor jogada: ' + escapeHtml(betterHuman.sanPT) + '</span>' +
              '<span class="suggestion-card__coords">' + escapeHtml(betterHuman.from + ' → ' + betterHuman.to) + '</span>' +
              '<span class="suggestion-card__tier">Comparar</span>' +
            '</div>' +
            '<p class="suggestion-card__reason"><strong>Motivo:</strong> ' + escapeHtml(betterHuman.reason || 'Opção humana mais forte nesta posição.') + ' (Clique para ver posição antes do lance)</p>' +
            revGainStrip +
          '</div>' +
        '</button>';
    } else if (entry.classification === 'great') {
      if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;
      state.arrows.setEnabled(true);
      state.arrows.setSuggestions([{
        from: entry.from,
        to: entry.to,
        uci: entry.uci,
        tier: 'great',
        isGreat: true
      }]);
      dom.suggestionsSourceTag.textContent = 'Grande Jogada !';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--theory';
      renderRareMoveAdvanceWarning(null);
      renderSuggestionCards([
        {
          uci: entry.uci,
          from: entry.from,
          to: entry.to,
          sanPT: entry.sanPT + '!',
          tier: 'great',
          isGreat: true,
          moveAccuracy: entry.moveAccuracy,
          reviewAccBefore: entry.overallAccBefore,
          reviewAccAfter: entry.overallAccAfter,
          reviewAccDelta: entry.overallAccDelta,
          reason: entry.whyText || entry.explanation || 'Único lance forte nesta posição crítica!'
        }
      ]);
    } else if (entry.classification === 'book') {
      if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;
      state.arrows.setEnabled(true);
      state.arrows.setSuggestions([{
        from: entry.from,
        to: entry.to,
        uci: entry.uci,
        tier: 'book',
        isBook: true
      }]);
      dom.suggestionsSourceTag.textContent = 'Livro' + (entry.bookEco ? ' • ' + entry.bookEco : '');
      dom.suggestionsSourceTag.className = 'source-pill source-pill--book';
      renderRareMoveAdvanceWarning(null);
      renderSuggestionCards([
        {
          uci: entry.uci,
          from: entry.from,
          to: entry.to,
          sanPT: entry.sanPT,
          tier: 'book',
          isBook: true,
          bookRole: 'main',
          moveAccuracy: 100,
          reviewAccBefore: entry.overallAccBefore,
          reviewAccAfter: entry.overallAccAfter,
          reviewAccDelta: entry.overallAccDelta,
          reason: entry.whyText || entry.explanation || 'Um lance de abertura convencional.'
        }
      ]);
    } else {
      if (dom.legendMistakeItem) dom.legendMistakeItem.hidden = true;
      state.arrows.setSuggestions([]);
      dom.suggestionsSourceTag.textContent = meta.label || 'Lance Correto';
      dom.suggestionsSourceTag.className = 'source-pill source-pill--theory';
      dom.suggestionsList.innerHTML = '<div class="suggestions-empty">Melhor jogada na posição! Avance para continuar a revisão.</div>';
    }
    renderReviewAccuracyAndCategoryBar(report);
  }

  // --- Controles de Tabuleiro ---
  function undoMove() {
    if (state.puzzle.active) {
      startPuzzle(state.puzzle.currentId);
      return;
    }
    if (state.course.active) {
      startCourseLesson(state.course.levelId, state.course.lessonId);
      return;
    }
    stopPlayback(false);
    stopReviewAutoPlay();
    clearTimeout(state.botTimer);
    clearTimeout(state.openingLockedTimer);
    if (state.viewPly === 0) return;

    if (state.review.active) {
      loadPositionAtPly(state.viewPly - 1, true);
      return;
    }

    var stepsToUndo = 1;
    if (state.mode !== 'study' && !isBotTurn() && state.viewPly >= 2) {
      stepsToUndo = 2;
    } else if (state.openingPracticeMode === 'locked' && state.selectedOpeningId && state.viewPly >= 2) {
      stepsToUndo = 2;
    }

    if (state.viewPly < state.history.length) {
      state.history = state.history.slice(0, state.viewPly);
    }

    for (var i = 0; i < stepsToUndo && state.history.length > 0; i++) {
      var popped = state.history.pop();
      state.redoStack.push(popped);
    }

    state.lastDeviation = null;
    loadPositionAtPly(state.history.length, true);
    if (state.openingPracticeMode === 'locked' && state.selectedOpeningId && state.mode === 'study') {
      syncOpeningLockedGuidance();
      return;
    }
    var undoMsg = 'Observe as setas coloridas para escolher o melhor caminho nesta posição.';
    if (state.mode !== 'study' && state.botFeedbackMode === 'none') {
      undoMsg = 'Faça seu novo lance no tabuleiro.';
    } else if (state.mode !== 'study' && state.botFeedbackMode === 'badge') {
      undoMsg = 'Faça seu novo lance para ver a classificação sobre a peça movida.';
    }
    setCoachCard({
      status: 'neutral',
      badge: 'Lance Desfeito',
      title: 'Pronto para tentar outro lance',
      message: undoMsg
    });
  }

  function redoMove() {
    stopPlayback(false);
    clearTimeout(state.botTimer);
    if (!state.redoStack.length) return;

    var next = state.redoStack.pop();
    commitMove(
      { from: next.from, to: next.to, promotion: next.promotion || undefined },
      { animate: true, isDemo: true, preserveRedo: true }
    );
    setCoachCard({
      status: 'neutral',
      badge: 'Lance Refeito',
      title: 'Avançou para ' + next.sanPT,
      message: 'Continue jogando ou navegue pelo histórico de lances.'
    });
  }

  function setOrientation(orient) {
    state.orientation = orient === 'black' ? 'black' : 'white';
    state.board.orientation(state.orientation);
    state.arrows.setOrientation(state.orientation);
    refreshBoardSquareStates();
    updatePlayerStrips();
    syncModeButtonsUI();
    if (state.review.active && state.review.report) {
      updateEvalBar(state.review.report.evalSeries[state.viewPly] || 0);
      updateReviewAccuracyThermometer(state.review.report);
    } else {
      if (state.prefs.evalBar && state.game && state.engine) {
        updateEvalBar(state.engine.evaluateStatic(state.game.fen()));
      }
      updateReviewAccuracyThermometer(null);
    }
    syncOverlayToBoard();
    renderMoveBadgeOnBoard();
  }

  function resetBoard() {
    if (state.puzzle.active) {
      startPuzzle(state.puzzle.currentId);
      showToast('Puzzle reiniciado.');
      return;
    }
    if (state.course.active) {
      startCourseLesson(state.course.levelId, state.course.lessonId);
      showToast('Lição reiniciada.');
      return;
    }
    if (state.learn.active) {
      loadLearnLine(state.learn.lineIdx);
      showToast('Variação reiniciada do início.');
      return;
    }
    if (state.timeline && state.timeline.inBranch) {
      returnToOriginalTimeline();
      return;
    }
    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.botSetup.open) closeBotMatchSetup(false);
    clearMoveBadgeOnBoard();
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.botTimer);
    clearTimeout(state.openingLockedTimer);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;

    if (state.activeLeftTab === 'scan' && state.customStartFen) {
      state.game = new global.Chess(state.customStartFen);
      state.history = [];
      state.viewPly = 0;
      state.redoStack = [];
      state.board.position(state.customStartFen, true);
      refreshBoardSquareStates();
      updatePlayerStrips();
      updateMoveHistoryUI();
      updateAnalysisAndArrows();
      showToast('Posição do print restaurada.');
      return;
    }

    state.customStartFen = null;
    state.game = new global.Chess();
    state.history = [];
    state.viewPly = 0;
    state.redoStack = [];
    state.lastDeviation = null;
    state.board.position('start', true);

    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }

    if (state.openingPracticeMode === 'locked' && state.selectedOpeningId && state.mode === 'study') {
      syncOpeningLockedGuidance();
      return;
    }

    var op = state.engine.getOpening(state.selectedOpeningId);
    setCoachCard({
      status: 'neutral',
      badge: 'Tabuleiro Reiniciado',
      title: op ? 'Posição inicial (' + op.shortName + ' ativa)' : 'Posição inicial pronta',
      message: op
        ? 'Jogue o primeiro lance para praticar a ' + op.name + ' ou clique em "Reproduzir demo" à esquerda.'
        : 'Faça o primeiro lance no tabuleiro ou escolha uma abertura clássica à esquerda.'
    });
    updateAnalysisAndArrows();

    if (isBotTurn()) {
      scheduleBotMove(480);
    }
  }

  function syncModeButtonsUI() {
    var isBotMode = state.mode === 'bot-w' || state.mode === 'bot-b';
    var op = state.selectedOpeningId ? state.engine.getOpening(state.selectedOpeningId) : null;

    if (dom.btnModeStudy) {
      dom.btnModeStudy.classList.toggle('is-active', !isBotMode);
    }
    if (dom.btnModeVsBot) {
      dom.btnModeVsBot.classList.toggle('is-active', isBotMode);
      // Determina qual cor a IA assume (sempre a cor contrária da abertura ativa, ou do lado do usuário!)
      var effectiveUserSide = isBotMode
        ? (state.mode === 'bot-b' ? 'b' : 'w')
        : (op ? op.side : (state.orientation === 'black' ? 'b' : 'w'));
      var botIsWhite = effectiveUserSide === 'b';
      var userSidePt = effectiveUserSide === 'b' ? 'Pretas' : 'Brancas';
      var botSidePt = botIsWhite ? 'Brancas' : 'Pretas';

      if (op || isBotMode) {
        dom.btnModeVsBot.textContent = 'vs IA (' + (botIsWhite ? 'B' : 'P') + ')';
      } else {
        dom.btnModeVsBot.textContent = 'vs IA';
      }
      dom.btnModeVsBot.title = op
        ? 'Você joga de ' + userSidePt + ' (' + op.shortName + ') • IA joga de ' + botSidePt
        : 'Você joga de ' + userSidePt + ' • IA joga de ' + botSidePt;
    }
    if (dom.btnSwapBotSide) {
      dom.btnSwapBotSide.hidden = !isBotMode;
    }
    syncMatchHudUI();
  }

  function setGameMode(newMode, opts) {
    opts = opts || {};
    var op = state.selectedOpeningId ? state.engine.getOpening(state.selectedOpeningId) : null;
    var resolvedMode = newMode;
    if (resolvedMode === 'study') {
      stopMatchClock(true);
    }

    // Modo inteligente "vs IA": se uma abertura estiver ativa (ex.: Caro-Kann = Pretas),
    // coloca VOCÊ na cor da abertura e a IA na cor CONTRÁRIA (Brancas)!
    if (newMode === 'bot-auto') {
      if (op) {
        resolvedMode = op.side === 'b' ? 'bot-b' : 'bot-w';
      } else {
        resolvedMode = state.orientation === 'black' ? 'bot-b' : 'bot-w';
      }
    }

    if (resolvedMode !== 'study') {
      if (state.review.active) exitGameReview(true);
      if (state.learn.active) exitLearnMode(false);
      if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
      stopPlayback(false);
      cancelPendingAnalysis();
    }

    state.mode = resolvedMode;

    if (resolvedMode === 'bot-w') {
      state.userSide = 'w';
      if (state.orientation !== 'white') setOrientation('white');
    } else if (resolvedMode === 'bot-b') {
      state.userSide = 'b';
      if (state.orientation !== 'black') setOrientation('black');
    }

    syncModeButtonsUI();
    updatePlayerStrips();
    updateBotMatchStatusBar();
    renderBotsPanel();

    if (resolvedMode === 'study') {
      clearTimeout(state.botTimer);
      clearMoveBadgeOnBoard();
      if (state.arrows) state.arrows.setEnabled(state.prefs.arrowsMode !== 'off');
      updateAnalysisAndArrows();
    } else {
      var bot = getSelectedBotProfile();
      var userSidePt = resolvedMode === 'bot-b' ? 'Pretas' : 'Brancas';
      var botSidePt = resolvedMode === 'bot-b' ? 'Brancas' : 'Pretas';
      showToast(
        'Você joga de ' + userSidePt + (op ? ' (' + op.shortName + ')' : '') +
        ' • ' + bot.shortName + ' (' + formatBotEloLabel(bot) + ') joga de ' + botSidePt + '!'
      );
      if (!opts.silentCoach && !global.ChessUtils.isGameOver(state.game)) {
        setCoachCard({
          status: 'good',
          badge: 'vs ' + bot.shortName + ' (' + bot.elo + ')',
          title: 'Você de ' + userSidePt + ' • IA de ' + botSidePt + (op ? ' (' + op.shortName + ')' : ''),
          message: isBotTurn()
            ? bot.shortName + ' vai jogar com as ' + botSidePt + (op ? ' seguindo a ' + op.name : '') + '...'
            : 'Sua vez com as ' + userSidePt + '. ' + (op ? 'Siga a ' + op.name + ' contra ' + bot.shortName + '.' : bot.tagline)
        });
      }
      if (isBotTurn() && !global.ChessUtils.isGameOver(state.game)) {
        dom.suggestionsSourceTag.textContent = bot.shortName + ' pensando...';
        dom.suggestionsSourceTag.className = 'source-pill source-pill--engine';
        scheduleBotMove(360);
      } else {
        updateAnalysisAndArrows();
      }
    }
  }

  // ==========================================================================
  // NOVA ABA "APRENDIZADO" — CURSO PROGRESSIVO DE XADREZ POR NÍVEIS DE ELO
  // (72 lições únicas = 12 por nível, com rotação para lições sempre diferentes!)
  // ==========================================================================

  var COURSE_BATCH_SIZE = 4;

  function getCourseLevels() {
    return Array.isArray(global.CHESS_COURSE_LEVELS) ? global.CHESS_COURSE_LEVELS : [];
  }

  function shuffleArray(arr) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function ensureActiveCourseDeck() {
    var levels = getCourseLevels();
    if (!state.prefs.activeCourseDeck || typeof state.prefs.activeCourseDeck !== 'object') {
      state.prefs.activeCourseDeck = {};
    }
    var changed = false;
    for (var i = 0; i < levels.length; i++) {
      var lv = levels[i];
      var validMap = {};
      for (var j = 0; j < lv.lessons.length; j++) validMap[lv.lessons[j].id] = true;
      var cur = state.prefs.activeCourseDeck[lv.id];
      var cleaned = Array.isArray(cur) ? cur.filter(function (id) { return !!validMap[id]; }) : [];
      if (cleaned.length < Math.min(COURSE_BATCH_SIZE, lv.lessons.length)) {
        cleaned = lv.lessons.slice(0, COURSE_BATCH_SIZE).map(function (ls) { return ls.id; });
        state.prefs.activeCourseDeck[lv.id] = cleaned;
        changed = true;
      }
    }
    if (changed) savePrefs();
  }

  function getVisibleLessonsForLevel(level) {
    if (!level || !Array.isArray(level.lessons)) return [];
    var deck = state.prefs.activeCourseDeck && state.prefs.activeCourseDeck[level.id];
    if (!Array.isArray(deck) || !deck.length) {
      return level.lessons.slice(0, COURSE_BATCH_SIZE);
    }
    var byId = {};
    for (var i = 0; i < level.lessons.length; i++) byId[level.lessons[i].id] = level.lessons[i];
    var out = [];
    for (var k = 0; k < deck.length; k++) {
      if (byId[deck[k]]) out.push(byId[deck[k]]);
    }
    return out.length ? out : level.lessons.slice(0, COURSE_BATCH_SIZE);
  }

  function isCourseLessonCompleted(lessonId) {
    return !!(state.prefs.completedCourseLessons && state.prefs.completedCourseLessons[lessonId]);
  }

  function getCourseLevelProgress(level) {
    var visible = getVisibleLessonsForLevel(level);
    var total = visible.length;
    var done = 0;
    for (var i = 0; i < total; i++) {
      if (isCourseLessonCompleted(visible[i].id)) done++;
    }
    var poolTotal = (level && Array.isArray(level.lessons)) ? level.lessons.length : total;
    var poolDone = 0;
    if (level && Array.isArray(level.lessons)) {
      for (var j = 0; j < level.lessons.length; j++) {
        if (isCourseLessonCompleted(level.lessons[j].id)) poolDone++;
      }
    }
    return {
      done: done,
      total: total,
      completed: total > 0 && (done >= total || poolDone >= COURSE_BATCH_SIZE),
      poolDone: poolDone,
      poolTotal: poolTotal
    };
  }

  function isCourseLevelUnlocked(levelIndex) {
    if (levelIndex <= 0) return true;
    if ((state.prefs.unlockedCourseLevel || 1) >= levelIndex + 1) return true;
    var levels = getCourseLevels();
    var prev = levels[levelIndex - 1];
    if (!prev) return true;
    return getCourseLevelProgress(prev).completed;
  }

  function countUnseenCourseLessons() {
    var levels = getCourseLevels();
    var seen = state.prefs.seenCourseLessons || {};
    var done = state.prefs.completedCourseLessons || {};
    var deck = state.prefs.activeCourseDeck || {};
    var unseen = 0;
    var totalPool = 0;
    for (var i = 0; i < levels.length; i++) {
      var lv = levels[i];
      var curList = deck[lv.id] || [];
      for (var j = 0; j < lv.lessons.length; j++) {
        totalPool++;
        var lid = lv.lessons[j].id;
        if (!seen[lid] && !done[lid] && curList.indexOf(lid) === -1) {
          unseen++;
        }
      }
    }
    return { unseen: unseen, totalPool: totalPool };
  }

  function refreshCourseLessons() {
    ensureActiveCourseDeck();
    var levels = getCourseLevels();
    if (!levels.length) return;

    if (!state.prefs.seenCourseLessons) state.prefs.seenCourseLessons = {};
    if (!state.prefs.activeCourseDeck) state.prefs.activeCourseDeck = {};

    var freshUnseenPicked = 0;
    var totalSwapped = 0;

    for (var i = 0; i < levels.length; i++) {
      var lv = levels[i];
      var currentIds = state.prefs.activeCourseDeck[lv.id] || [];

      // Registra a rodada atual como já vista para nunca repetir enquanto houver inéditas
      for (var c = 0; c < currentIds.length; c++) {
        state.prefs.seenCourseLessons[currentIds[c]] = true;
      }

      // Candidatas ESTRITAMENTE diferentes da rodada atual
      var candidates = lv.lessons.filter(function (ls) {
        return currentIds.indexOf(ls.id) === -1;
      });

      var bucketUnseen = [];
      var bucketNotDone = [];
      var bucketRest = [];
      for (var k = 0; k < candidates.length; k++) {
        var ls = candidates[k];
        var isDone = isCourseLessonCompleted(ls.id);
        var isSeen = !!state.prefs.seenCourseLessons[ls.id];
        if (!isDone && !isSeen) bucketUnseen.push(ls);
        else if (!isDone) bucketNotDone.push(ls);
        else bucketRest.push(ls);
      }

      var ordered = shuffleArray(bucketUnseen)
        .concat(shuffleArray(bucketNotDone))
        .concat(shuffleArray(bucketRest));

      var chosen = ordered.slice(0, COURSE_BATCH_SIZE).map(function (ls) { return ls.id; });
      if (chosen.length) {
        state.prefs.activeCourseDeck[lv.id] = chosen;
        totalSwapped += chosen.length;
        for (var u = 0; u < chosen.length; u++) {
          if (!state.prefs.seenCourseLessons[chosen[u]] && !isCourseLessonCompleted(chosen[u])) {
            freshUnseenPicked++;
          }
        }
      }
    }

    state.prefs.courseRefreshCount = (state.prefs.courseRefreshCount || 0) + 1;
    savePrefs();

    // Se há uma lição aberta, já abre imediatamente a primeira lição nova daquele nível!
    if (state.course.active && state.course.levelId) {
      var activeLv = null;
      for (var m = 0; m < levels.length; m++) {
        if (levels[m].id === state.course.levelId) { activeLv = levels[m]; break; }
      }
      if (activeLv) {
        var newVis = getVisibleLessonsForLevel(activeLv);
        if (newVis.length) {
          startCourseLesson(activeLv.id, newVis[0].id);
        }
      }
    } else {
      renderCoursePanel();
      if (state.activeLeftTab === 'course' && state.course.view === 'hub') {
        renderLearningHub();
      }
    }

    var roundNum = state.prefs.courseRefreshCount + 1;
    if (freshUnseenPicked > 0) {
      showToast('Rodada ' + roundNum + ': ' + totalSwapped + ' lições diferentes carregadas (' + freshUnseenPicked + ' inéditas).');
    } else {
      showToast('Rodada ' + roundNum + ': novas combinações carregadas em todos os 6 níveis.');
    }
  }

  function findCourseLevelAndLesson(levelId, lessonId) {
    var levels = getCourseLevels();
    for (var i = 0; i < levels.length; i++) {
      var lv = levels[i];
      if (levelId && lv.id !== levelId) continue;
      for (var j = 0; j < lv.lessons.length; j++) {
        if (lv.lessons[j].id === lessonId) {
          return { levelIndex: i, level: lv, lessonIndex: j, lesson: lv.lessons[j] };
        }
      }
    }
    return null;
  }

  function getActiveCourseLesson() {
    if (!state.course.active || !state.course.lessonId) return null;
    var found = findCourseLevelAndLesson(state.course.levelId, state.course.lessonId);
    return found ? found.lesson : null;
  }

  function renderCoursePanel() {
    if (!dom.courseOverviewCard || !dom.courseLevelsList) return;
    ensureActiveCourseDeck();
    var levels = getCourseLevels();
    var totalPoolLessons = 0;
    var totalPoolDone = 0;
    var highestUnlocked = levels[0] || null;

    for (var i = 0; i < levels.length; i++) {
      var prog = getCourseLevelProgress(levels[i]);
      totalPoolLessons += prog.poolTotal;
      totalPoolDone += prog.poolDone;
      if (isCourseLevelUnlocked(i)) highestUnlocked = levels[i];
    }

    var poolInfo = countUnseenCourseLessons();
    var pct = totalPoolLessons > 0 ? Math.round((totalPoolDone / totalPoolLessons) * 100) : 0;
    var roundNum = (state.prefs.courseRefreshCount || 0) + 1;

    if (dom.courseNavProgress) {
      dom.courseNavProgress.textContent = totalPoolDone + '/' + totalPoolLessons;
    }
    if (dom.btnStartNextCourseLesson) {
      var nextPending = findNextPendingCourseLesson();
      if (totalPoolDone === 0 && nextPending) {
        dom.btnStartNextCourseLesson.textContent = 'Começar: ' + nextPending.lesson.title;
      } else if (nextPending && totalPoolDone < totalPoolLessons) {
        dom.btnStartNextCourseLesson.textContent = 'Continuar: ' + nextPending.lesson.title;
      } else {
        dom.btnStartNextCourseLesson.textContent = 'Revisar Curso Completo';
      }
    }

    dom.courseOverviewCard.innerHTML =
      '<div class="course-overview__top">' +
        '<span class="course-overview__title">' + uiIcon('graduation', 15) + ' Progresso Geral (Rodada ' + roundNum + ')</span>' +
        '<span class="course-overview__stat">' + totalPoolDone + '/' + totalPoolLessons + ' lições (' + pct + '%)</span>' +
      '</div>' +
      '<div class="learn-progress-track">' +
        '<div class="learn-progress-fill" style="width:' + pct + '%"></div>' +
      '</div>' +
      '<p class="course-overview__sub">' +
        (highestUnlocked
          ? 'Nível atual: <strong>Nível ' + highestUnlocked.number + ' (' + escapeHtml(highestUnlocked.eloRange) + ')</strong> • Conclua 4 lições do nível para desbloquear o próximo.'
          : 'Domine os fundamentos passo a passo.') +
      '</p>' +
      '<div class="course-refresh-strip">' +
        '<span class="course-refresh-meta">' +
          (poolInfo.unseen > 0
            ? poolInfo.unseen + ' lições inéditas no banco'
            : 'Todas as ' + totalPoolLessons + ' lições já exploradas') +
        '</span>' +
        '<button type="button" id="btnRefreshCourseDeck" class="btn btn--secondary btn--sm" title="Trocar todas as lições atuais por lições novas e diferentes">' +
          uiIcon('refresh', 13) + ' Novas lições' +
        '</button>' +
      '</div>';

    var refreshBtn = document.getElementById('btnRefreshCourseDeck');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', refreshCourseLessons);
    }

    dom.courseLevelsList.innerHTML = levels.map(function (lv, idx) {
      var unlocked = isCourseLevelUnlocked(idx);
      var prog = getCourseLevelProgress(lv);
      var visibleLessons = getVisibleLessonsForLevel(lv);
      var expanded = unlocked && state.course.expandedLevelId === lv.id;
      var statusHtml = !unlocked
        ? uiIcon('lock', 12) + ' Bloqueado'
        : (prog.completed ? uiIcon('check', 12) + ' ' + prog.done + '/' + prog.total : prog.done + '/' + prog.total);

      var lessonsHtml = '';
      if (expanded) {
        lessonsHtml = '<div class="course-lessons-list">' + visibleLessons.map(function (ls) {
          var isDone = isCourseLessonCompleted(ls.id);
          var isAct = state.course.active && state.course.lessonId === ls.id;
          var isFresh = (state.prefs.courseRefreshCount || 0) > 0 && !isDone && !(state.prefs.seenCourseLessons && state.prefs.seenCourseLessons[ls.id]);
          return (
            '<button type="button" class="course-lesson-btn' + (isDone ? ' is-done' : '') + (isAct ? ' is-active' : '') + '" ' +
              'data-course-level="' + escapeHtml(lv.id) + '" data-course-lesson="' + escapeHtml(ls.id) + '">' +
              '<span class="course-lesson-btn__left">' +
                '<span class="course-lesson-check">' + (isDone ? uiIcon('check', 12) : '<span class="course-lesson-dot"></span>') + '</span>' +
                '<span>' + escapeHtml(ls.title) + (isFresh ? '<span class="course-lesson-new-pill">Nova</span>' : '') + '</span>' +
              '</span>' +
              '<span class="course-lesson-tag">' + escapeHtml(ls.conceptTag) + '</span>' +
            '</button>'
          );
        }).join('') + '</div>';
      }

      var thumbSrc = lv.topicImg || 'img/topics/level-1.svg';
      return (
        '<div class="course-level-card' + (!unlocked ? ' is-locked' : '') + (prog.completed ? ' is-completed' : '') + '">' +
          '<button type="button" class="course-level-header" data-toggle-level="' + escapeHtml(lv.id) + '" data-level-idx="' + idx + '">' +
            '<div class="course-level-header__left">' +
              '<span class="course-level-thumb"><img src="' + escapeHtml(thumbSrc) + '" alt="' + escapeHtml(lv.title) + '" /></span>' +
              '<div class="course-level-meta">' +
                '<span class="course-level-elo">Nível ' + lv.number + ' • ' + escapeHtml(lv.eloRange) + ' (' + prog.poolDone + '/' + prog.poolTotal + ')</span>' +
                '<span class="course-level-title">' + escapeHtml(lv.title) + '</span>' +
                '<span class="course-level-rule">' + escapeHtml(unlocked ? lv.subtitle : lv.unlockRule) + '</span>' +
              '</div>' +
            '</div>' +
            '<span class="course-level-status">' + statusHtml + '</span>' +
          '</button>' +
          lessonsHtml +
        '</div>'
      );
    }).join('');
  }

  function findNextPendingCourseLesson() {
    var levels = getCourseLevels();
    for (var i = 0; i < levels.length; i++) {
      if (!isCourseLevelUnlocked(i)) break;
      var lv = levels[i];
      var vis = getVisibleLessonsForLevel(lv);
      for (var j = 0; j < vis.length; j++) {
        if (!isCourseLessonCompleted(vis[j].id)) {
          return { level: lv, lesson: vis[j] };
        }
      }
    }
    if (levels.length) {
      var firstVis = getVisibleLessonsForLevel(levels[0]);
      if (firstVis.length) return { level: levels[0], lesson: firstVis[0] };
    }
    return null;
  }

  function startNextPendingCourseLesson() {
    var next = findNextPendingCourseLesson();
    if (next) {
      startCourseLesson(next.level.id, next.lesson.id);
    }
  }

  function startCourseLesson(levelId, lessonId) {
    var found = findCourseLevelAndLesson(levelId, lessonId);
    if (!found) return;
    if (!isCourseLevelUnlocked(found.levelIndex)) {
      showToast('Bloqueado: ' + found.level.unlockRule + '.');
      return;
    }

    if (state.activeLeftTab !== 'course') {
      setLeftTab('course', { courseView: 'lessons', levelId: levelId, lessonId: lessonId });
      return;
    }
    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.botTimer);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;
    clearMoveBadgeOnBoard();

    state.course.view = 'lessons';
    state.course.hubTab = 'lessons';
    document.body.classList.remove('course-view-hub', 'course-view-puzzles');
    document.body.classList.add('course-view-lessons');
    if (dom.learningHubSection) dom.learningHubSection.hidden = true;
    if (dom.courseLessonsSidebarWrap) dom.courseLessonsSidebarWrap.hidden = false;
    if (dom.coursePuzzlesSidebarWrap) dom.coursePuzzlesSidebarWrap.hidden = true;
    if (dom.puzzlePlayPanel) dom.puzzlePlayPanel.hidden = true;
    if (dom.btnCourseSwitchLessons) dom.btnCourseSwitchLessons.classList.add('is-active');
    if (dom.btnCourseSwitchPuzzles) dom.btnCourseSwitchPuzzles.classList.remove('is-active');

    if (state.mode !== 'study') {
      state.mode = 'study';
      syncModeButtonsUI();
    }

    var lv = found.level;
    var ls = found.lesson;
    closeMobileSheets();
    syncMobileLiveBanner({
      status: 'theory',
      badge: lv.eloRange + ' • ' + (ls.concept || ls.conceptTag || ls.category || 'Fundamento'),
      title: ls.title,
      message: ls.goal || ls.summary || 'Encontre o lance correto no tabuleiro.',
      bestPillText: ''
    });
    state.course.active = true;
    state.course.levelId = lv.id;
    state.course.lessonId = ls.id;
    state.course.solved = false;
    state.course.expandedLevelId = lv.id;
    state.userSide = ls.side;

    state.game = new global.Chess(ls.fen);
    state.history = [];
    state.viewPly = 0;
    state.redoStack = [];
    state.lastDeviation = null;

    setOrientation(ls.side === 'b' ? 'black' : 'white');
    state.board.position(ls.fen, false);
    state.arrows.setSuggestions([]);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }

    if (dom.coachCard) dom.coachCard.hidden = true;
    renderRareMoveAdvanceWarning(null);
    if (dom.chessrepsPanel) dom.chessrepsPanel.hidden = true;
    if (dom.matchupQuickStrip) dom.matchupQuickStrip.hidden = true;
    if (dom.courseWelcomePanel) dom.courseWelcomePanel.hidden = true;
    if (dom.courseLessonPanel) dom.courseLessonPanel.hidden = false;

    dom.courseLessonLevelBadge.textContent = 'Nível ' + lv.number + ' • ' + lv.eloRange;
    dom.courseLessonConceptTag.textContent = ls.conceptTag;
    if (dom.courseLessonCover && dom.courseLessonCoverImg) {
      if (lv.topicImg) {
        dom.courseLessonCoverImg.src = lv.topicImg;
        dom.courseLessonCoverImg.alt = lv.title;
        dom.courseLessonCover.hidden = false;
      } else {
        dom.courseLessonCover.hidden = true;
      }
    }
    dom.courseLessonTitle.textContent = ls.title;
    dom.courseLessonSummary.textContent = ls.summary;
    dom.courseLessonPoints.innerHTML = (ls.keyPoints || []).map(function (pt) {
      return '<li>' + escapeHtml(pt) + '</li>';
    }).join('');
    dom.courseLessonMistake.innerHTML = '<strong>Erro comum a evitar:</strong> ' + escapeHtml(ls.commonMistake);
    dom.courseLessonPrompt.textContent = ls.prompt;
    dom.courseLessonFeedback.hidden = true;
    dom.courseLessonFeedback.className = 'course-lesson-challenge__feedback';
    dom.btnCourseNext.hidden = !isCourseLessonCompleted(ls.id);

    setRightTab('analysis');
    dom.suggestionsSourceTag.textContent = 'Lição Prática';
    dom.suggestionsSourceTag.className = 'source-pill source-pill--theory';
    dom.suggestionsList.innerHTML = '<div class="suggestions-empty">Resolva o desafio da lição no tabuleiro (ou clique em <strong>Ver dica</strong> acima).</div>';

    if (state.prefs.evalBar) {
      updateEvalBar(state.engine.evaluateStatic(ls.fen));
    }

    renderCoursePanel();
    resizeBoardSoon();
  }

  function exitCourseLesson(restoreCoach) {
    if (!state.course.active) return;
    state.course.active = false;
    state.course.solved = false;
    clearMoveBadgeOnBoard();
    if (dom.courseLessonPanel) dom.courseLessonPanel.hidden = true;
    if (dom.courseWelcomePanel) dom.courseWelcomePanel.hidden = state.activeLeftTab !== 'course';
    if (dom.coachCard) dom.coachCard.hidden = false;
    renderMatchupsPanel(state.engine.getOpening(state.selectedOpeningId));
    renderCoursePanel();

    if (restoreCoach !== false) {
      if (state.activeLeftTab === 'course') {
        openLearningHub('lessons');
        return;
      }
      state.game = new global.Chess();
      state.history = [];
      state.viewPly = 0;
      state.board.position('start', true);
      refreshBoardSquareStates();
      updatePlayerStrips();
      updateMoveHistoryUI();
      setCoachCard({
        status: 'neutral',
        badge: 'Estudo Ativo',
        title: 'Saiu da lição do curso',
        message: 'Continue estudando no curso Aprendizado, explore aberturas ou jogue contra uma IA.'
      });
      updateAnalysisAndArrows();
    }
  }

  function handleCourseLessonMove(moveParams, options) {
    var found = findCourseLevelAndLesson(state.course.levelId, state.course.lessonId);
    if (!found || state.course.solved) return null;
    var lv = found.level;
    var ls = found.lesson;

    var testSim = new global.Chess(state.game.fen());
    var testMove = testSim.move(moveParams);
    if (!testMove) return null;

    var playedUci = global.ChessUtils.moveToUci(testMove);
    var playedSanPT = global.ChessUtils.formatSanPT(testMove.san);

    if (ls.solutionUcis && ls.solutionUcis.indexOf(playedUci) !== -1) {
      state.course.sessionCorrect = (state.course.sessionCorrect || 0) + 1;
      var prevLevelDone = getCourseLevelProgress(lv).completed;
      state.game.move(moveParams);
      state.course.solved = true;
      clearSelection();
      clearRightMarks();

      if (options.syncBoard !== false) {
        state.board.position(state.game.fen(), options.animate !== false);
      }
      state.history.push({
        from: testMove.from,
        to: testMove.to,
        san: testMove.san,
        sanPT: playedSanPT,
        promotion: testMove.promotion || null,
        flags: testMove.flags,
        piece: testMove.piece,
        captured: testMove.captured || null,
        color: testMove.color,
        classification: 'best',
        fenAfter: state.game.fen()
      });
      state.viewPly = state.history.length;
      refreshBoardSquareStates();
      updatePlayerStrips();
      updateMoveHistoryUI();
      state.arrows.setSuggestions([]);
      setMoveBadgeOnBoard(testMove.to, 'best');
      SoundFX.brilliant();

      if (!state.prefs.completedCourseLessons) state.prefs.completedCourseLessons = {};
      if (!state.prefs.seenCourseLessons) state.prefs.seenCourseLessons = {};
      state.prefs.completedCourseLessons[ls.id] = true;
      state.prefs.seenCourseLessons[ls.id] = true;
      recordDailyTraining();

      var nowLevelDone = getCourseLevelProgress(lv).completed;
      var levels = getCourseLevels();
      var nextLv = levels[found.levelIndex + 1];
      if (nowLevelDone && nextLv && (state.prefs.unlockedCourseLevel || 1) < nextLv.number) {
        state.prefs.unlockedCourseLevel = nextLv.number;
      }
      savePrefs();

      dom.courseLessonFeedback.textContent = playedSanPT + ' — ' + ls.successMsg;
      dom.courseLessonFeedback.className = 'course-lesson-challenge__feedback is-ok';
      dom.courseLessonFeedback.hidden = false;
      dom.btnCourseNext.hidden = false;

      if (!prevLevelDone && nowLevelDone) {
        launchConfetti();
        if (nextLv) {
          state.course.expandedLevelId = nextLv.id;
          showToast('Nível ' + lv.number + ' concluído. Nível ' + nextLv.number + ' (' + nextLv.eloRange + ') desbloqueado.');
        } else {
          showToast('Parabéns! Você concluiu todos os 6 níveis do Curso de Xadrez.');
        }
      }

      if (state.prefs.evalBar) {
        updateEvalBar(state.engine.evaluateStatic(state.game.fen()));
      }
      renderCoursePanel();
      return testMove;
    }

    // Lance não corresponde ao princípio da lição -> explica amigavelmente e devolve a peça
    state.course.sessionWrong = (state.course.sessionWrong || 0) + 1;
    updateReviewAccuracyThermometer(null);
    SoundFX.error();
    clearSelection();
    if (options.syncBoard !== false) {
      state.board.position(state.game.fen(), false);
    }
    dom.courseLessonFeedback.textContent =
      'Você jogou ' + playedSanPT + ', mas existe um lance que aplica melhor o conceito desta lição. Tente novamente ou clique em Ver dica.';
    dom.courseLessonFeedback.className = 'course-lesson-challenge__feedback is-wrong';
    dom.courseLessonFeedback.hidden = false;
    return null;
  }

  function showCourseLessonHint() {
    var ls = getActiveCourseLesson();
    if (!ls || !ls.primaryUci) return;
    var parts = global.ChessUtils.uciToParts(ls.primaryUci);
    if (!parts) return;
    state.arrows.setEnabled(true);
    if (ls.badArrow) {
      state.arrows.setReviewArrows(ls.badArrow, { from: parts.from, to: parts.to, uci: ls.primaryUci });
    } else {
      state.arrows.setCorrectionArrow({ from: parts.from, to: parts.to, uci: ls.primaryUci });
    }
    dom.courseLessonFeedback.textContent = 'Dica: ' + ls.hintMsg + (ls.badArrow ? ' (Seta vermelha = erro comum • Seta dourada = lance certo)' : '');
    dom.courseLessonFeedback.className = 'course-lesson-challenge__feedback is-ok';
    dom.courseLessonFeedback.hidden = false;
  }

  function goToNextCourseLesson() {
    var found = findCourseLevelAndLesson(state.course.levelId, state.course.lessonId);
    if (!found) return;
    var levels = getCourseLevels();
    var vis = getVisibleLessonsForLevel(found.level);
    var curVisIdx = -1;
    for (var i = 0; i < vis.length; i++) {
      if (vis[i].id === found.lesson.id) { curVisIdx = i; break; }
    }
    if (curVisIdx >= 0 && curVisIdx + 1 < vis.length) {
      startCourseLesson(found.level.id, vis[curVisIdx + 1].id);
      return;
    }
    if (found.levelIndex + 1 < levels.length && isCourseLevelUnlocked(found.levelIndex + 1)) {
      var nextLv = levels[found.levelIndex + 1];
      var nextVis = getVisibleLessonsForLevel(nextLv);
      if (nextVis.length) {
        startCourseLesson(nextLv.id, nextVis[0].id);
        return;
      }
    }
    showToast('Você chegou ao fim desta rodada. Clique em "Novas lições" para novos desafios.');
  }

  // ==========================================================================
  // HUB INICIAL DE APRENDIZADO (ABAS ANTES DO TABULEIRO) + PUZZLES REALISTAS
  // ==========================================================================

  function getAllPuzzles() {
    return Array.isArray(global.CHESS_PUZZLES) ? global.CHESS_PUZZLES : [];
  }

  function isPuzzleSolved(puzzleId) {
    return !!(state.prefs.solvedPuzzles && state.prefs.solvedPuzzles[puzzleId]);
  }

  function countSolvedPuzzles() {
    var all = getAllPuzzles();
    var done = 0;
    for (var i = 0; i < all.length; i++) {
      if (isPuzzleSolved(all[i].id)) done++;
    }
    return { done: done, total: all.length };
  }

  function getPuzzleCategories() {
    var all = getAllPuzzles();
    var seen = {};
    var cats = [];
    for (var i = 0; i < all.length; i++) {
      var c = all[i].category;
      if (c && !seen[c]) {
        seen[c] = true;
        cats.push(c);
      }
    }
    return cats;
  }

  function getFilteredPuzzles(eloBand, category) {
    var band = eloBand !== undefined ? eloBand : (state.puzzle.eloFilter || 'all');
    var cat = category !== undefined ? category : (state.puzzle.categoryFilter || 'all');
    return getAllPuzzles().filter(function (pz) {
      var okBand = band === 'all' || pz.eloBand === band;
      var okCat = cat === 'all' || pz.category === cat;
      return okBand && okCat;
    });
  }

  function getActivePuzzle() {
    if (!state.puzzle.active || !state.puzzle.currentId) return null;
    var all = getAllPuzzles();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === state.puzzle.currentId) return all[i];
    }
    return null;
  }

  function findNextUnsolvedPuzzleId(preferBand) {
    var list = getFilteredPuzzles(preferBand || state.puzzle.eloFilter, state.puzzle.categoryFilter);
    if (!list.length) list = getAllPuzzles();
    for (var i = 0; i < list.length; i++) {
      if (!isPuzzleSolved(list[i].id)) return list[i].id;
    }
    return list.length ? list[0].id : null;
  }

  function openLearningHub(hubTab) {
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.botTimer);

    state.course.view = 'hub';
    if (hubTab === 'lessons' || hubTab === 'puzzles') {
      state.course.hubTab = hubTab;
    }

    document.body.classList.remove('course-view-lessons', 'course-view-puzzles');
    document.body.classList.add('course-view-hub');
    if (dom.learningHubSection) dom.learningHubSection.hidden = false;
    if (dom.courseWelcomePanel) dom.courseWelcomePanel.hidden = true;
    syncMobileChrome();
    if (dom.courseLessonPanel) dom.courseLessonPanel.hidden = true;
    if (dom.puzzlePlayPanel) dom.puzzlePlayPanel.hidden = true;

    renderCoursePanel();
    renderLearningHub();
    if (typeof global.scrollTo === 'function') global.scrollTo(0, 0);
  }

  function renderLearningHub() {
    if (!dom.learningHubSection) return;
    ensureActiveCourseDeck();

    var levels = getCourseLevels();
    var totalLessons = 0;
    var doneLessons = 0;
    var currentUnlockedLevel = levels[0] || null;
    for (var i = 0; i < levels.length; i++) {
      var pr = getCourseLevelProgress(levels[i]);
      totalLessons += pr.poolTotal;
      doneLessons += pr.poolDone;
      if (isCourseLevelUnlocked(i)) currentUnlockedLevel = levels[i];
    }

    var pzCount = countSolvedPuzzles();
    var pzRating = state.prefs.puzzleRating || 900;
    var pzStreak = state.prefs.puzzleStreak || 0;
    var pzBestStreak = state.prefs.puzzleBestStreak || 0;
    var activeTab = state.course.hubTab === 'puzzles' ? 'puzzles' : 'lessons';
    var nextLesson = findNextPendingCourseLesson();
    var nextLessonLabel = nextLesson
      ? (doneLessons > 0 ? 'Continuar lições: ' + nextLesson.lesson.title : 'Sim, começar lições: ' + nextLesson.lesson.title)
      : 'Abrir Lições no Tabuleiro';

    var bodyHtml = '';

    if (activeTab === 'lessons') {
      var levelCardsHtml = levels.map(function (lv, idx) {
        var unlocked = isCourseLevelUnlocked(idx);
        var prLv = getCourseLevelProgress(lv);
        var pctLv = prLv.poolTotal ? Math.round((prLv.poolDone / prLv.poolTotal) * 100) : 0;
        var thumbSrc = lv.topicImg || 'img/topics/level-1.svg';
        var statusTag = !unlocked
          ? '<span class="lh-pill lh-pill--locked">' + uiIcon('lock', 12) + ' Bloqueado</span>'
          : (prLv.completed
              ? '<span class="lh-pill lh-pill--done">' + uiIcon('check', 12) + ' Concluído</span>'
              : '<span class="lh-pill lh-pill--open">Disponível</span>');

        return (
          '<button type="button" class="lh-level-card' + (!unlocked ? ' is-locked' : '') + (prLv.completed ? ' is-done' : '') + '" ' +
            'data-hub-level="' + escapeHtml(lv.id) + '" data-hub-level-idx="' + idx + '">' +
            '<div class="lh-level-card__media">' +
              '<img src="' + escapeHtml(thumbSrc) + '" alt="' + escapeHtml(lv.title) + '" />' +
              '<span class="lh-level-card__elo">Nível ' + lv.number + ' • ' + escapeHtml(lv.eloRange) + '</span>' +
            '</div>' +
            '<div class="lh-level-card__body">' +
              '<div class="lh-level-card__top">' +
                '<h3>' + escapeHtml(lv.title) + '</h3>' +
                statusTag +
              '</div>' +
              '<p class="lh-level-card__desc">' + escapeHtml(unlocked ? lv.subtitle : lv.unlockRule) + '</p>' +
              '<div class="lh-progress-row">' +
                '<div class="lh-progress-bar"><span style="width:' + pctLv + '%"></span></div>' +
                '<span class="lh-progress-txt">' + prLv.poolDone + '/' + prLv.poolTotal + ' lições</span>' +
              '</div>' +
            '</div>' +
          '</button>'
        );
      }).join('');

      bodyHtml =
        '<div class="lh-prompt-card">' +
          '<div class="lh-prompt-card__copy">' +
            '<span class="lh-prompt-eyebrow">' + uiIcon('graduation', 14) + ' Trilha Progressiva • 6 Faixas de Elo</span>' +
            '<h2>Você quer fazer as lições progressivas agora?</h2>' +
            '<p>' +
              (currentUnlockedLevel
                ? 'Seu nível ativo é <strong>Nível ' + currentUnlockedLevel.number + ' (' + escapeHtml(currentUnlockedLevel.eloRange) + ' — ' + escapeHtml(currentUnlockedLevel.title) + ')</strong>. Cada lição ensina o fundamento direto ao ponto e abre o tabuleiro para você aplicar na prática.'
                : 'Domine os fundamentos que destravam cada faixa de Elo com desafios práticos no tabuleiro.') +
            '</p>' +
          '</div>' +
          '<div class="lh-prompt-card__actions">' +
            '<button type="button" class="btn btn--primary btn--lg" data-hub-action="start-lessons">' +
              uiIcon('play', 15) + ' ' + escapeHtml(nextLessonLabel) +
            '</button>' +
            '<button type="button" class="btn btn--secondary btn--md" data-hub-action="refresh-lessons">' +
              uiIcon('refresh', 14) + ' Trocar para lições inéditas' +
            '</button>' +
            '<button type="button" class="btn btn--ghost btn--md" data-hub-tab="puzzles">' +
              'Prefiro treinar Puzzles ' + uiIcon('arrowRight', 14) +
            '</button>' +
          '</div>' +
        '</div>' +
        '<div class="lh-section-head">' +
          '<h3>Escolha qualquer nível desbloqueado para abrir o tabuleiro</h3>' +
          '<span>Rodada ' + ((state.prefs.courseRefreshCount || 0) + 1) + ' • ' + doneLessons + ' de ' + totalLessons + ' concluídas</span>' +
        '</div>' +
        '<div class="lh-levels-grid">' + levelCardsHtml + '</div>';
    } else {
      var allPuzzles = getAllPuzzles();
      var eloBands = [
        { id: 'all', label: 'Todos (' + allPuzzles.length + ')' },
        { id: '550-900', label: '550–900 Elo' },
        { id: '900-1300', label: '900–1300 Elo' },
        { id: '1300-1700', label: '1300–1700 Elo' },
        { id: '1700-2200', label: '1700–2100 Elo' }
      ];
      var cats = ['all'].concat(getPuzzleCategories());
      var filteredPuzzles = getFilteredPuzzles(state.puzzle.eloFilter, state.puzzle.categoryFilter);

      var eloPillsHtml = eloBands.map(function (b) {
        var active = (state.puzzle.eloFilter || 'all') === b.id;
        return '<button type="button" class="lh-filter-pill' + (active ? ' is-active' : '') + '" data-hub-elo-filter="' + b.id + '">' + escapeHtml(b.label) + '</button>';
      }).join('');

      var catPillsHtml = cats.map(function (c) {
        var active = (state.puzzle.categoryFilter || 'all') === c;
        return '<button type="button" class="lh-filter-pill lh-filter-pill--sub' + (active ? ' is-active' : '') + '" data-hub-cat-filter="' + escapeHtml(c) + '">' + escapeHtml(c === 'all' ? 'Todos os temas' : c) + '</button>';
      }).join('');

      var puzzleCardsHtml = filteredPuzzles.length
        ? filteredPuzzles.map(function (pz) {
            var solved = isPuzzleSolved(pz.id);
            var userMovesCount = Math.ceil((pz.lineUci ? pz.lineUci.length : 1) / 2);
            var pieceImg = pz.side === 'b' ? 'img/chesspieces/bK.svg' : 'img/chesspieces/wK.svg';
            var sideText = pz.side === 'b' ? 'Jogar de Pretas' : 'Jogar de Brancas';
            var eloTierCls = pz.expectedElo >= 1700 ? 'is-master' : (pz.expectedElo >= 1300 ? 'is-advanced' : (pz.expectedElo >= 900 ? 'is-mid' : 'is-base'));

            return (
              '<button type="button" class="lh-puzzle-card' + (solved ? ' is-solved' : '') + '" data-hub-puzzle="' + escapeHtml(pz.id) + '">' +
                '<div class="lh-puzzle-card__media">' +
                  '<img src="' + escapeHtml(pz.topicImg || 'img/topics/level-2.svg') + '" alt="' + escapeHtml(pz.title) + '" />' +
                  '<span class="lh-puzzle-elo-badge ' + eloTierCls + '">Elo Esperado: ' + pz.expectedElo + '</span>' +
                  (solved ? '<span class="lh-puzzle-solved-badge">' + uiIcon('check', 12) + ' Resolvido</span>' : '') +
                '</div>' +
                '<div class="lh-puzzle-card__body">' +
                  '<div class="lh-puzzle-card__meta">' +
                    '<span class="lh-puzzle-cat">' + escapeHtml(pz.category) + '</span>' +
                    '<span class="lh-puzzle-ctx">' + escapeHtml(pz.gameContext) + '</span>' +
                  '</div>' +
                  '<h4 class="lh-puzzle-card__title">' + escapeHtml(pz.title) + '</h4>' +
                  '<div class="lh-puzzle-card__footer">' +
                    '<span class="lh-puzzle-side"><img src="' + pieceImg + '" alt="" /> ' + sideText + '</span>' +
                    '<span class="lh-puzzle-moves">' + userMovesCount + (userMovesCount === 1 ? ' lance' : ' lances') + '</span>' +
                  '</div>' +
                '</div>' +
              '</button>'
            );
          }).join('')
        : '<div class="lh-empty">Nenhum puzzle encontrado para essa combinação de Elo e tema. Limpe um filtro para ver os desafios disponíveis.</div>';

      bodyHtml =
        '<div class="lh-prompt-card lh-prompt-card--puzzles">' +
          '<div class="lh-prompt-card__copy">' +
            '<span class="lh-prompt-eyebrow">' + uiIcon('shield', 14) + ' Puzzles Realistas &amp; Blindagem Mental</span>' +
            '<h2>Treine decisões reais que acontecem sob pressão no tabuleiro</h2>' +
            '<p>Cada puzzle foi escolhido de situações práticas de abertura, meio-jogo e finais — sempre informando o <strong>Elo esperado realista</strong> para acertar e a lição de <strong>blindagem mental</strong> para não cair no piloto automático.</p>' +
            '<div class="lh-pz-kpis">' +
              '<div class="lh-pz-kpi"><span>Seu Elo Tático</span><strong>' + pzRating + '</strong></div>' +
              '<div class="lh-pz-kpi"><span>Resolvidos</span><strong>' + pzCount.done + ' / ' + pzCount.total + '</strong></div>' +
              '<div class="lh-pz-kpi"><span>Sequência atual</span><strong>' + pzStreak + ' <small>(Recorde: ' + pzBestStreak + ')</small></strong></div>' +
            '</div>' +
          '</div>' +
          '<div class="lh-prompt-card__actions">' +
            '<button type="button" class="btn btn--primary btn--lg" data-hub-action="start-next-puzzle">' +
              uiIcon('target', 15) + ' Abrir próximo puzzle no tabuleiro' +
            '</button>' +
            '<button type="button" class="btn btn--secondary btn--md" data-hub-action="start-random-puzzle">' +
              uiIcon('shuffle', 14) + ' Sortear puzzle aleatório' +
            '</button>' +
            '<button type="button" class="btn btn--ghost btn--md" data-hub-tab="lessons">' +
              'Voltar às Lições ' + uiIcon('arrowRight', 14) +
            '</button>' +
          '</div>' +
        '</div>' +
        '<div class="lh-filters-block">' +
          '<div class="lh-filter-group">' +
            '<span class="lh-filter-label">Filtrar por Elo Esperado</span>' +
            '<div class="lh-filter-row">' + eloPillsHtml + '</div>' +
          '</div>' +
          '<div class="lh-filter-group">' +
            '<span class="lh-filter-label">Tema de Blindagem</span>' +
            '<div class="lh-filter-row">' + catPillsHtml + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="lh-puzzles-grid">' + puzzleCardsHtml + '</div>';
    }

    var dailySt = loadDailyStreak();
    var streakText = dailySt.current > 0
      ? (dailySt.current + (dailySt.current === 1 ? ' dia' : ' dias') + (dailySt.todayCount > 0 ? ' • ' + dailySt.todayCount + ' hoje' : ''))
      : 'Comece hoje';

    dom.learningHubSection.innerHTML =
      '<div class="lh-shell">' +
        '<header class="lh-header">' +
          '<div class="lh-header__text">' +
            '<span class="lh-eyebrow">Central de Aprendizado</span>' +
            '<h1 class="lh-title">O que você quer treinar agora?</h1>' +
            '<p class="lh-subtitle">Escolha uma aba abaixo para abrir o tabuleiro focado exatamente no seu treino.</p>' +
          '</div>' +
          '<div class="lh-header__chips">' +
            '<div class="lh-mini-stat"><span>Lições</span><strong>' + doneLessons + '/' + totalLessons + '</strong></div>' +
            '<div class="lh-mini-stat"><span>Puzzles</span><strong>' + pzCount.done + '/' + pzCount.total + '</strong></div>' +
            '<div class="lh-mini-stat lh-mini-stat--accent"><span>Elo Tático</span><strong>' + pzRating + '</strong></div>' +
            '<div class="lh-mini-stat lh-mini-stat--streak"><span>Constância</span><strong>' + escapeHtml(streakText) + '</strong></div>' +
          '</div>' +
        '</header>' +

        '<div class="lh-tabs" role="tablist" aria-label="Escolha o modo de Aprendizado">' +
          '<button type="button" class="lh-tab' + (activeTab === 'lessons' ? ' is-active' : '') + '" data-hub-tab="lessons" role="tab" aria-selected="' + (activeTab === 'lessons') + '">' +
            '<span class="lh-tab__icon">' + uiIcon('graduation', 20) + '</span>' +
            '<span class="lh-tab__text">' +
              '<strong>Lições Progressivas</strong>' +
              '<small>Curso em 6 níveis • 400 a 1900+ Elo • ' + doneLessons + '/' + totalLessons + ' concluídas</small>' +
            '</span>' +
          '</button>' +
          '<button type="button" class="lh-tab' + (activeTab === 'puzzles' ? ' is-active' : '') + '" data-hub-tab="puzzles" role="tab" aria-selected="' + (activeTab === 'puzzles') + '">' +
            '<span class="lh-tab__icon">' + uiIcon('shield', 20) + '</span>' +
            '<span class="lh-tab__text">' +
              '<strong>Puzzles Realistas &amp; Blindagem Mental</strong>' +
              '<small>' + pzCount.total + ' posições reais de jogo • Elo esperado realista • ' + pzCount.done + '/' + pzCount.total + ' resolvidos</small>' +
            '</span>' +
          '</button>' +
        '</div>' +

        '<div class="lh-body">' + bodyHtml + '</div>' +
      '</div>';
  }

  function enterCourseLessonsView(levelId, lessonId) {
    if (state.puzzle.active) exitPuzzleMode(false);
    state.course.view = 'lessons';
    state.course.hubTab = 'lessons';
    document.body.classList.remove('course-view-hub', 'course-view-puzzles');
    document.body.classList.add('course-view-lessons');

    if (dom.learningHubSection) dom.learningHubSection.hidden = true;
    if (dom.courseLessonsSidebarWrap) dom.courseLessonsSidebarWrap.hidden = false;
    if (dom.coursePuzzlesSidebarWrap) dom.coursePuzzlesSidebarWrap.hidden = true;
    if (dom.puzzlePlayPanel) dom.puzzlePlayPanel.hidden = true;
    if (dom.btnCourseSwitchLessons) dom.btnCourseSwitchLessons.classList.add('is-active');
    if (dom.btnCourseSwitchPuzzles) dom.btnCourseSwitchPuzzles.classList.remove('is-active');

    renderCoursePanel();

    if (levelId && lessonId) {
      startCourseLesson(levelId, lessonId);
    } else if (levelId) {
      var levels = getCourseLevels();
      var targetLv = null;
      var targetIdx = -1;
      for (var i = 0; i < levels.length; i++) {
        if (levels[i].id === levelId) { targetLv = levels[i]; targetIdx = i; break; }
      }
      if (targetLv && isCourseLevelUnlocked(targetIdx)) {
        state.course.expandedLevelId = targetLv.id;
        var vis = getVisibleLessonsForLevel(targetLv);
        var chosenLesson = vis[0] || targetLv.lessons[0];
        for (var j = 0; j < vis.length; j++) {
          if (!isCourseLessonCompleted(vis[j].id)) { chosenLesson = vis[j]; break; }
        }
        if (chosenLesson) {
          startCourseLesson(targetLv.id, chosenLesson.id);
        }
      } else {
        startNextPendingCourseLesson();
      }
    } else {
      startNextPendingCourseLesson();
    }
    resizeBoardSoon();
  }

  function enterCoursePuzzlesView(puzzleId) {
    if (state.course.active) exitCourseLesson(false);
    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.botTimer);

    state.course.view = 'puzzles';
    state.course.hubTab = 'puzzles';
    document.body.classList.remove('course-view-hub', 'course-view-lessons');
    document.body.classList.add('course-view-puzzles');

    if (dom.learningHubSection) dom.learningHubSection.hidden = true;
    if (dom.courseLessonsSidebarWrap) dom.courseLessonsSidebarWrap.hidden = true;
    if (dom.coursePuzzlesSidebarWrap) dom.coursePuzzlesSidebarWrap.hidden = false;
    if (dom.courseWelcomePanel) dom.courseWelcomePanel.hidden = true;
    if (dom.courseLessonPanel) dom.courseLessonPanel.hidden = true;
    if (dom.puzzlePlayPanel) dom.puzzlePlayPanel.hidden = false;
    if (dom.btnCourseSwitchLessons) dom.btnCourseSwitchLessons.classList.remove('is-active');
    if (dom.btnCourseSwitchPuzzles) dom.btnCourseSwitchPuzzles.classList.add('is-active');

    var targetId = puzzleId || findNextUnsolvedPuzzleId();
    if (targetId) {
      startPuzzle(targetId);
    } else {
      renderPuzzleSideList();
    }
    resizeBoardSoon();
  }

  function renderPuzzleSideList() {
    if (!dom.puzzleLeftStats || !dom.puzzleSideList) return;
    var count = countSolvedPuzzles();
    var rating = state.prefs.puzzleRating || 900;
    var streak = state.prefs.puzzleStreak || 0;
    var pct = count.total ? Math.round((count.done / count.total) * 100) : 0;

    dom.puzzleLeftStats.innerHTML =
      '<div class="puzzle-stats-grid">' +
        '<div class="puzzle-stat-cell"><span>Elo Tático</span><strong>' + rating + '</strong></div>' +
        '<div class="puzzle-stat-cell"><span>Resolvidos</span><strong>' + count.done + '/' + count.total + '</strong></div>' +
        '<div class="puzzle-stat-cell"><span>Sequência</span><strong>' + streak + '</strong></div>' +
      '</div>' +
      '<div class="learn-progress-track"><div class="learn-progress-fill" style="width:' + pct + '%"></div></div>';

    if (dom.puzzleSideFilters) {
      var filterBtns = dom.puzzleSideFilters.querySelectorAll('[data-puzzle-elo]');
      for (var f = 0; f < filterBtns.length; f++) {
        filterBtns[f].classList.toggle('is-active', filterBtns[f].getAttribute('data-puzzle-elo') === (state.puzzle.eloFilter || 'all'));
      }
    }

    var filtered = getFilteredPuzzles(state.puzzle.eloFilter, 'all');
    if (!filtered.length) {
      dom.puzzleSideList.innerHTML = '<div class="puzzle-side-empty">Nenhum puzzle nessa faixa.</div>';
      return;
    }

    dom.puzzleSideList.innerHTML = filtered.map(function (pz) {
      var solved = isPuzzleSolved(pz.id);
      var active = state.puzzle.active && state.puzzle.currentId === pz.id;
      return (
        '<button type="button" class="puzzle-side-item' + (active ? ' is-active' : '') + (solved ? ' is-solved' : '') + '" data-side-puzzle="' + escapeHtml(pz.id) + '">' +
          '<span class="puzzle-side-item__status">' + (solved ? uiIcon('check', 12) : '<span class="course-lesson-dot"></span>') + '</span>' +
          '<span class="puzzle-side-item__main">' +
            '<span class="puzzle-side-item__title">' + escapeHtml(pz.title) + '</span>' +
            '<span class="puzzle-side-item__sub">' + escapeHtml(pz.category) + '</span>' +
          '</span>' +
          '<span class="puzzle-side-item__elo">' + pz.expectedElo + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function updatePuzzleStepCounter(pz) {
    if (!dom.puzzleStepCounter || !pz) return;
    var line = state.puzzle.activeLine || pz.lineUci || [];
    var totalUserMoves = Math.max(1, Math.ceil(line.length / 2));
    var currentUserMove = state.puzzle.solved
      ? totalUserMoves
      : Math.min(totalUserMoves, Math.floor(state.puzzle.stepIdx / 2) + 1);
    dom.puzzleStepCounter.textContent = state.puzzle.solved
      ? 'Concluído (' + totalUserMoves + '/' + totalUserMoves + ')'
      : 'Lance ' + currentUserMove + ' de ' + totalUserMoves;
  }

  function startPuzzle(puzzleId) {
    var all = getAllPuzzles();
    var pz = null;
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === puzzleId) { pz = all[i]; break; }
    }
    if (!pz) return;

    clearTimeout(state.puzzle.oppTimer);
    clearTimeout(state.puzzle.revealTimer);
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.botTimer);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;
    clearMoveBadgeOnBoard();

    if (state.mode !== 'study') {
      state.mode = 'study';
      syncModeButtonsUI();
    }

    state.puzzle.active = true;
    closeMobileSheets();
    syncMobileLiveBanner({
      status: 'neutral',
      badge: 'Puzzle • ~' + (pz.expectedElo || 900) + ' Elo',
      title: pz.title || 'Desafio tático',
      message: (pz.side === 'b' ? 'Pretas jogam: ' : 'Brancas jogam: ') + (pz.prompt || 'encontre a melhor continuação.'),
      bestPillText: ''
    });
    state.puzzle.currentId = pz.id;
    state.puzzle.activeLine = (pz.lineUci || []).slice();
    state.puzzle.stepIdx = 0;
    state.puzzle.solved = false;
    state.puzzle.revealing = false;
    state.puzzle.failedAttempt = false;
    state.puzzle.usedHint = false;
    state.puzzle.hintStage = 0;
    state.userSide = pz.side;

    state.game = new global.Chess(pz.fen);
    state.history = [];
    state.viewPly = 0;
    state.redoStack = [];
    state.lastDeviation = null;

    setOrientation(pz.side === 'b' ? 'black' : 'white');
    state.board.position(pz.fen, false);
    state.arrows.setSuggestions([]);
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }

    if (dom.puzzlePlayPanel) dom.puzzlePlayPanel.hidden = false;
    if (dom.courseLessonPanel) dom.courseLessonPanel.hidden = true;
    if (dom.courseWelcomePanel) dom.courseWelcomePanel.hidden = true;
    if (dom.coachCard) dom.coachCard.hidden = true;
    renderRareMoveAdvanceWarning(null);
    if (dom.chessrepsPanel) dom.chessrepsPanel.hidden = true;
    if (dom.matchupQuickStrip) dom.matchupQuickStrip.hidden = true;

    if (dom.puzzleExpectedEloBadge) {
      dom.puzzleExpectedEloBadge.textContent = 'Elo Esperado: ' + pz.expectedElo;
      dom.puzzleExpectedEloBadge.className = 'puzzle-elo-pill ' +
        (pz.expectedElo >= 1700 ? 'is-master' : (pz.expectedElo >= 1300 ? 'is-advanced' : (pz.expectedElo >= 900 ? 'is-mid' : 'is-base')));
    }
    if (dom.puzzleCategoryBadge) dom.puzzleCategoryBadge.textContent = pz.category;
    if (dom.puzzleCover && dom.puzzleCoverImg) {
      if (pz.topicImg) {
        dom.puzzleCoverImg.src = pz.topicImg;
        dom.puzzleCoverImg.alt = pz.title;
        dom.puzzleCover.hidden = false;
      } else {
        dom.puzzleCover.hidden = true;
      }
    }
    if (dom.puzzleContext) dom.puzzleContext.textContent = pz.gameContext;
    if (dom.puzzleTitle) dom.puzzleTitle.textContent = pz.title;
    if (dom.puzzleTurnPill) {
      var kingImg = pz.side === 'b' ? 'img/chesspieces/bK.svg' : 'img/chesspieces/wK.svg';
      dom.puzzleTurnPill.innerHTML =
        '<img src="' + kingImg + '" alt="" class="puzzle-turn-piece" /> Sua vez: ' + (pz.side === 'b' ? 'Pretas' : 'Brancas');
    }
    updatePuzzleStepCounter(pz);
    if (dom.puzzlePrompt) dom.puzzlePrompt.textContent = pz.prompt;
    if (dom.puzzleEloExplanation) dom.puzzleEloExplanation.textContent = pz.eloExplanation;

    if (dom.puzzleFeedbackBox) {
      dom.puzzleFeedbackBox.hidden = true;
      dom.puzzleFeedbackBox.className = 'puzzle-feedback-box';
      dom.puzzleFeedbackBox.textContent = '';
    }
    if (dom.puzzleShieldBox) dom.puzzleShieldBox.hidden = true;
    if (dom.btnPuzzleNext) dom.btnPuzzleNext.hidden = true;

    if (state.prefs.evalBar && state.engine) {
      updateEvalBar(state.engine.evaluateStatic(pz.fen));
    }

    renderPuzzleSideList();
    syncMobileChrome();
    resizeBoardSoon();
  }

  function exitPuzzleMode(returnToHub) {
    clearTimeout(state.puzzle.oppTimer);
    clearTimeout(state.puzzle.revealTimer);
    state.puzzle.active = false;
    state.puzzle.revealing = false;
    state.puzzle.solved = false;
    clearMoveBadgeOnBoard();
    if (state.arrows) state.arrows.setSuggestions([]);
    if (dom.puzzlePlayPanel) dom.puzzlePlayPanel.hidden = true;

    if (returnToHub && state.activeLeftTab === 'course') {
      openLearningHub('puzzles');
    }
  }

  function completePuzzle(wasRevealed) {
    var pz = getActivePuzzle();
    if (!pz) return;
    clearTimeout(state.puzzle.oppTimer);
    clearTimeout(state.puzzle.revealTimer);
    state.puzzle.solved = true;
    state.puzzle.revealing = false;
    updatePuzzleStepCounter(pz);

    if (!wasRevealed) {
      if (!state.prefs.solvedPuzzles) state.prefs.solvedPuzzles = {};
      var alreadySolved = !!state.prefs.solvedPuzzles[pz.id];
      var cleanSolve = !state.puzzle.failedAttempt && !state.puzzle.usedHint;
      var ratingDelta = 0;

      if (!alreadySolved && cleanSolve) {
        var curRating = state.prefs.puzzleRating || 900;
        var expectedScore = 1 / (1 + Math.pow(10, (pz.expectedElo - curRating) / 400));
        ratingDelta = Math.max(8, Math.round(28 * (1 - expectedScore)));
        state.prefs.puzzleRating = curRating + ratingDelta;
        state.prefs.puzzleStreak = (state.prefs.puzzleStreak || 0) + 1;
        if (state.prefs.puzzleStreak > (state.prefs.puzzleBestStreak || 0)) {
          state.prefs.puzzleBestStreak = state.prefs.puzzleStreak;
        }
      } else if (!alreadySolved) {
        state.prefs.puzzleStreak = 0;
      }

      state.prefs.solvedPuzzles[pz.id] = { solvedAt: Date.now(), clean: cleanSolve };
      recordDailyTraining();
      savePrefs();
      SoundFX.brilliant();
      if (cleanSolve && !alreadySolved) {
        launchConfetti();
      }

      if (dom.puzzleFeedbackBox) {
        dom.puzzleFeedbackBox.className = 'puzzle-feedback-box is-ok';
        dom.puzzleFeedbackBox.hidden = false;
        if (ratingDelta > 0) {
          dom.puzzleFeedbackBox.textContent =
            'Puzzle resolvido de primeira! +' + ratingDelta + ' Elo Tático (agora ' + state.prefs.puzzleRating + ' Elo). Leia sua lição de blindagem mental abaixo.';
        } else if (alreadySolved) {
          dom.puzzleFeedbackBox.textContent =
            'Excelente revisão! Padrão reforçado com sucesso. Avance para o próximo desafio.';
        } else {
          dom.puzzleFeedbackBox.textContent =
            'Resolvido! Boa persistência — fixe a lição de blindagem mental abaixo para reconhecer isso instantaneamente nas suas partidas.';
        }
      }
    } else if (dom.puzzleFeedbackBox) {
      dom.puzzleFeedbackBox.className = 'puzzle-feedback-box is-hint';
      dom.puzzleFeedbackBox.hidden = false;
      dom.puzzleFeedbackBox.textContent =
        'Solução demonstrada no tabuleiro. Estude a lição de blindagem abaixo e clique em Reiniciar para executar de memória.';
    }

    if (dom.puzzleMentalShield) dom.puzzleMentalShield.textContent = pz.mentalShield;
    if (dom.puzzleExplanation) dom.puzzleExplanation.textContent = pz.explanation;
    if (dom.puzzleShieldBox) dom.puzzleShieldBox.hidden = false;
    if (dom.btnPuzzleNext) dom.btnPuzzleNext.hidden = false;

    if (state.prefs.evalBar && state.engine) {
      updateEvalBar(state.engine.evaluateStatic(state.game.fen()));
    }
    renderPuzzleSideList();
  }

  function handlePuzzleUserMove(moveParams, options) {
    var pz = getActivePuzzle();
    if (!pz || state.puzzle.solved || state.puzzle.revealing) return null;
    if (state.puzzle.stepIdx % 2 !== 0) return null;

    var testSim = new global.Chess(state.game.fen());
    var testMove = testSim.move(moveParams);
    if (!testMove) return null;

    var playedUci = global.ChessUtils.moveToUci(testMove);
    var playedSanPT = global.ChessUtils.formatSanPT(testMove.san);
    var line = state.puzzle.activeLine || pz.lineUci || [];
    var expectedUci = line[state.puzzle.stepIdx];
    var matched = playedUci === expectedUci;

    // Aceita linhas alternativas equivalentes no 1º lance, se cadastradas
    if (!matched && state.puzzle.stepIdx === 0 && Array.isArray(pz.altFirstLines)) {
      for (var a = 0; a < pz.altFirstLines.length; a++) {
        if (pz.altFirstLines[a] && pz.altFirstLines[a][0] === playedUci) {
          state.puzzle.activeLine = pz.altFirstLines[a].slice();
          line = state.puzzle.activeLine;
          matched = true;
          break;
        }
      }
    }

    // Aceita qualquer xeque-mate imediato válido no último lance do puzzle
    if (!matched && state.puzzle.stepIdx === line.length - 1 && global.ChessUtils.isCheckmate(testSim)) {
      matched = true;
    }

    if (matched) {
      state.puzzle.sessionCorrect = (state.puzzle.sessionCorrect || 0) + 1;
      state.game.move(moveParams);
      clearSelection();
      clearRightMarks();
      state.arrows.setSuggestions([]);
      state.puzzle.hintStage = 0;

      if (options.syncBoard !== false) {
        state.board.position(state.game.fen(), options.animate !== false);
      }
      state.history.push({
        from: testMove.from,
        to: testMove.to,
        san: testMove.san,
        sanPT: playedSanPT,
        promotion: testMove.promotion || null,
        flags: testMove.flags,
        piece: testMove.piece,
        captured: testMove.captured || null,
        color: testMove.color,
        classification: 'best',
        fenAfter: state.game.fen()
      });
      state.viewPly = state.history.length;
      state.puzzle.stepIdx++;

      refreshBoardSquareStates();
      updatePlayerStrips();
      updateMoveHistoryUI();
      setMoveBadgeOnBoard(testMove.to, 'best');

      if (state.puzzle.stepIdx >= line.length || global.ChessUtils.isCheckmate(state.game)) {
        completePuzzle(false);
        return testMove;
      }

      playMoveSound(testMove, false, false);
      updatePuzzleStepCounter(pz);
      if (dom.puzzleFeedbackBox) {
        dom.puzzleFeedbackBox.className = 'puzzle-feedback-box is-ok';
        dom.puzzleFeedbackBox.hidden = false;
        dom.puzzleFeedbackBox.textContent = playedSanPT + ' — lance exato! Aguardando resposta do oponente...';
      }

      var expectedPuzzleId = pz.id;
      var replyIdx = state.puzzle.stepIdx;
      state.puzzle.oppTimer = setTimeout(function () {
        if (!state.puzzle.active || state.puzzle.currentId !== expectedPuzzleId || state.puzzle.solved) return;
        var curLine = state.puzzle.activeLine || pz.lineUci || [];
        var oppUci = curLine[replyIdx];
        var parts = oppUci ? global.ChessUtils.uciToParts(oppUci) : null;
        var oppMove = parts ? state.game.move(parts) : null;
        if (!oppMove) {
          completePuzzle(false);
          return;
        }
        var oppSanPT = global.ChessUtils.formatSanPT(oppMove.san);
        state.history.push({
          from: oppMove.from,
          to: oppMove.to,
          san: oppMove.san,
          sanPT: oppSanPT,
          promotion: oppMove.promotion || null,
          flags: oppMove.flags,
          piece: oppMove.piece,
          captured: oppMove.captured || null,
          color: oppMove.color,
          fenAfter: state.game.fen()
        });
        state.viewPly = state.history.length;
        state.puzzle.stepIdx++;
        clearMoveBadgeOnBoard();
        state.board.position(state.game.fen(), true);
        refreshBoardSquareStates();
        updatePlayerStrips();
        updateMoveHistoryUI();
        playMoveSound(oppMove, false, false);
        updatePuzzleStepCounter(pz);
        if (state.prefs.evalBar && state.engine) {
          updateEvalBar(state.engine.evaluateStatic(state.game.fen()));
        }

        if (state.puzzle.stepIdx >= curLine.length) {
          completePuzzle(false);
        } else if (dom.puzzleFeedbackBox) {
          dom.puzzleFeedbackBox.className = 'puzzle-feedback-box is-ok';
          dom.puzzleFeedbackBox.hidden = false;
          dom.puzzleFeedbackBox.textContent = 'Oponente respondeu ' + oppSanPT + '. Encontre a continuação vencedora!';
        }
      }, 420);

      return testMove;
    }

    // Lance incorreto -> não altera o estado do jogo, aplica feedback calmo de blindagem
    state.puzzle.sessionWrong = (state.puzzle.sessionWrong || 0) + 1;
    updateReviewAccuracyThermometer(null);
    SoundFX.error();
    clearSelection();
    if (options.syncBoard !== false) {
      state.board.position(state.game.fen(), false);
    }

    var alreadyFailed = state.puzzle.failedAttempt;
    state.puzzle.failedAttempt = true;
    if (!alreadyFailed && !isPuzzleSolved(pz.id)) {
      state.prefs.puzzleRating = Math.max(400, (state.prefs.puzzleRating || 900) - 8);
      state.prefs.puzzleStreak = 0;
      savePrefs();
      renderPuzzleSideList();
    }

    if (dom.puzzleFeedbackBox) {
      dom.puzzleFeedbackBox.className = 'puzzle-feedback-box is-wrong';
      dom.puzzleFeedbackBox.hidden = false;
      dom.puzzleFeedbackBox.textContent =
        'Você jogou ' + playedSanPT + ', mas existe um lance decisivo aqui. Respire, verifique xeques, capturas e peças sem defesa, e tente de novo (ou clique em Dica).';
    }
    return null;
  }

  function showPuzzleHint() {
    var pz = getActivePuzzle();
    if (!pz || state.puzzle.solved || state.puzzle.revealing) return;
    if (state.puzzle.stepIdx % 2 !== 0) return;

    var line = state.puzzle.activeLine || pz.lineUci || [];
    var targetUci = line[state.puzzle.stepIdx];
    if (!targetUci) return;

    state.puzzle.usedHint = true;

    if (state.puzzle.hintStage === 0) {
      state.puzzle.hintStage = 1;
      if (dom.puzzleFeedbackBox) {
        dom.puzzleFeedbackBox.className = 'puzzle-feedback-box is-hint';
        dom.puzzleFeedbackBox.hidden = false;
        dom.puzzleFeedbackBox.textContent =
          'Dica de raciocínio: ' + pz.hintText + ' (Clique em Dica novamente para ver a seta dourada no tabuleiro.)';
      }
      return;
    }

    var parts = global.ChessUtils.uciToParts(targetUci);
    if (!parts) return;
    state.puzzle.hintStage = 2;
    state.arrows.setEnabled(true);
    state.arrows.setCorrectionArrow({ from: parts.from, to: parts.to, uci: targetUci });
    if (dom.puzzleFeedbackBox) {
      dom.puzzleFeedbackBox.className = 'puzzle-feedback-box is-hint';
      dom.puzzleFeedbackBox.hidden = false;
      dom.puzzleFeedbackBox.textContent =
        'Dica visual: mova de ' + parts.from + ' para ' + parts.to + ' (destacado em dourado no tabuleiro).';
    }
  }

  function revealPuzzleSolution() {
    var pz = getActivePuzzle();
    if (!pz || state.puzzle.solved || state.puzzle.revealing) return;
    clearTimeout(state.puzzle.oppTimer);
    clearTimeout(state.puzzle.revealTimer);
    state.arrows.setSuggestions([]);
    state.puzzle.usedHint = true;
    state.puzzle.revealing = true;

    var expectedId = pz.id;
    var line = state.puzzle.activeLine || pz.lineUci || [];

    function playNextRevealStep() {
      if (!state.puzzle.active || state.puzzle.currentId !== expectedId) return;
      if (state.puzzle.stepIdx >= line.length) {
        completePuzzle(true);
        return;
      }
      var uci = line[state.puzzle.stepIdx];
      var parts = global.ChessUtils.uciToParts(uci);
      var isUserStep = state.puzzle.stepIdx % 2 === 0;
      var mv = parts ? state.game.move(parts) : null;
      if (!mv) {
        completePuzzle(true);
        return;
      }
      state.history.push({
        from: mv.from,
        to: mv.to,
        san: mv.san,
        sanPT: global.ChessUtils.formatSanPT(mv.san),
        promotion: mv.promotion || null,
        flags: mv.flags,
        piece: mv.piece,
        captured: mv.captured || null,
        color: mv.color,
        classification: isUserStep ? 'best' : null,
        fenAfter: state.game.fen()
      });
      state.viewPly = state.history.length;
      state.puzzle.stepIdx++;
      state.board.position(state.game.fen(), true);
      refreshBoardSquareStates();
      updatePlayerStrips();
      updateMoveHistoryUI();
      if (isUserStep) setMoveBadgeOnBoard(mv.to, 'best');
      else clearMoveBadgeOnBoard();
      playMoveSound(mv, false, false);
      updatePuzzleStepCounter(pz);

      if (state.puzzle.stepIdx >= line.length) {
        state.puzzle.revealTimer = setTimeout(function () {
          completePuzzle(true);
        }, 320);
      } else {
        state.puzzle.revealTimer = setTimeout(playNextRevealStep, 580);
      }
    }

    playNextRevealStep();
  }

  function goToNextPuzzle() {
    var list = getFilteredPuzzles(state.puzzle.eloFilter, 'all');
    if (!list.length) list = getAllPuzzles();
    if (!list.length) return;
    var curIdx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === state.puzzle.currentId) { curIdx = i; break; }
    }
    var nextPz = list[(curIdx + 1) % list.length];
    if (nextPz) startPuzzle(nextPz.id);
  }

  function buildStandardPgn() {
    var parts = [];
    for (var i = 0; i < state.history.length; i += 2) {
      var no = Math.floor(i / 2) + 1;
      var line = no + '. ' + state.history[i].san;
      if (state.history[i + 1]) line += ' ' + state.history[i + 1].san;
      parts.push(line);
    }
    return parts.join(' ');
  }

  // --- Eventos da Interface ---
  function bindEvents() {
    // Abas da coluna esquerda e direita
    dom.tabBtnOpenings.addEventListener('click', function () { setLeftTab('openings'); });
    if (dom.tabBtnCourse) dom.tabBtnCourse.addEventListener('click', function () { setLeftTab('course'); });
    dom.tabBtnBots.addEventListener('click', function () { setLeftTab('bots'); });
    dom.tabBtnGames.addEventListener('click', function () { setLeftTab('games'); });
    if (dom.tabBtnScan) dom.tabBtnScan.addEventListener('click', function () { setLeftTab('scan'); });
    if (dom.tabBtnChat) dom.tabBtnChat.addEventListener('click', function () { setLeftTab('chat'); });
    bindScanEvents();

    // Eventos do Curso Progressivo "Aprendizado"
    if (dom.courseLevelsList) {
      dom.courseLevelsList.addEventListener('click', function (e) {
        var lessonBtn = e.target.closest('[data-course-lesson]');
        if (lessonBtn) {
          startCourseLesson(lessonBtn.getAttribute('data-course-level'), lessonBtn.getAttribute('data-course-lesson'));
          return;
        }
        var levelHead = e.target.closest('[data-toggle-level]');
        if (levelHead) {
          var lvId = levelHead.getAttribute('data-toggle-level');
          var lvIdx = parseInt(levelHead.getAttribute('data-level-idx'), 10);
          if (!isCourseLevelUnlocked(lvIdx)) {
            var levels = getCourseLevels();
            var prevLv = levels[lvIdx - 1];
            var prevProg = prevLv ? getCourseLevelProgress(prevLv) : { done: 0, total: 4 };
            showToast('Conclua o Nível ' + (lvIdx) + ' (' + prevProg.done + '/' + prevProg.total + ') para desbloquear este nível.');
            return;
          }
          state.course.expandedLevelId = state.course.expandedLevelId === lvId ? null : lvId;
          renderCoursePanel();
        }
      });
    }
    if (dom.btnExitCourseLesson) {
      dom.btnExitCourseLesson.addEventListener('click', function () { exitCourseLesson(true); });
    }
    if (dom.btnCourseHint) {
      dom.btnCourseHint.addEventListener('click', showCourseLessonHint);
    }
    if (dom.btnCourseReset) {
      dom.btnCourseReset.addEventListener('click', function () {
        if (state.course.active) startCourseLesson(state.course.levelId, state.course.lessonId);
      });
    }
    if (dom.btnCourseNext) {
      dom.btnCourseNext.addEventListener('click', goToNextCourseLesson);
    }
    if (dom.btnCourseRefreshLessons) {
      dom.btnCourseRefreshLessons.addEventListener('click', refreshCourseLessons);
    }
    if (dom.btnStartNextCourseLesson) {
      dom.btnStartNextCourseLesson.addEventListener('click', startNextPendingCourseLesson);
    }
    if (dom.btnRefreshCourseWelcome) {
      dom.btnRefreshCourseWelcome.addEventListener('click', refreshCourseLessons);
    }
    if (dom.btnCourseBoardHint) {
      dom.btnCourseBoardHint.addEventListener('click', function () {
        if (!state.course.active) {
          startNextPendingCourseLesson();
          return;
        }
        showCourseLessonHint();
      });
    }
    if (dom.btnCourseBoardReset) {
      dom.btnCourseBoardReset.addEventListener('click', function () {
        if (state.course.active) startCourseLesson(state.course.levelId, state.course.lessonId);
        else startNextPendingCourseLesson();
      });
    }
    if (dom.btnCourseBoardFlip) {
      dom.btnCourseBoardFlip.addEventListener('click', function () {
        setOrientation(state.orientation === 'white' ? 'black' : 'white');
      });
    }

    // Eventos do Hub Inicial de Aprendizado (Abas antes do tabuleiro) & Puzzles Realistas
    if (dom.learningHubSection) {
      dom.learningHubSection.addEventListener('click', function (e) {
        var tabBtn = e.target.closest('[data-hub-tab]');
        if (tabBtn) {
          state.course.hubTab = tabBtn.getAttribute('data-hub-tab') === 'puzzles' ? 'puzzles' : 'lessons';
          renderLearningHub();
          return;
        }
        var actionBtn = e.target.closest('[data-hub-action]');
        if (actionBtn) {
          var act = actionBtn.getAttribute('data-hub-action');
          if (act === 'start-lessons') {
            enterCourseLessonsView();
          } else if (act === 'refresh-lessons') {
            refreshCourseLessons();
          } else if (act === 'start-next-puzzle') {
            enterCoursePuzzlesView(findNextUnsolvedPuzzleId());
          } else if (act === 'start-random-puzzle') {
            var pool = getFilteredPuzzles(state.puzzle.eloFilter, state.puzzle.categoryFilter);
            if (!pool.length) pool = getAllPuzzles();
            var rnd = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
            if (rnd) enterCoursePuzzlesView(rnd.id);
          }
          return;
        }
        var lvlBtn = e.target.closest('[data-hub-level]');
        if (lvlBtn) {
          var lvId = lvlBtn.getAttribute('data-hub-level');
          var lvIdx = parseInt(lvlBtn.getAttribute('data-hub-level-idx'), 10);
          if (!isCourseLevelUnlocked(lvIdx)) {
            var levels = getCourseLevels();
            var prevLv = levels[lvIdx - 1];
            var prevProg = prevLv ? getCourseLevelProgress(prevLv) : { done: 0, total: 4 };
            showToast('Conclua o Nível ' + lvIdx + ' (' + prevProg.done + '/' + prevProg.total + ') para desbloquear este nível.');
            return;
          }
          enterCourseLessonsView(lvId);
          return;
        }
        var eloFilterBtn = e.target.closest('[data-hub-elo-filter]');
        if (eloFilterBtn) {
          state.puzzle.eloFilter = eloFilterBtn.getAttribute('data-hub-elo-filter') || 'all';
          renderLearningHub();
          return;
        }
        var catFilterBtn = e.target.closest('[data-hub-cat-filter]');
        if (catFilterBtn) {
          state.puzzle.categoryFilter = catFilterBtn.getAttribute('data-hub-cat-filter') || 'all';
          renderLearningHub();
          return;
        }
        var pzCard = e.target.closest('[data-hub-puzzle]');
        if (pzCard) {
          enterCoursePuzzlesView(pzCard.getAttribute('data-hub-puzzle'));
        }
      });
    }

    if (dom.btnBackToLearningHub) {
      dom.btnBackToLearningHub.addEventListener('click', function () {
        openLearningHub(state.course.view === 'puzzles' ? 'puzzles' : 'lessons');
      });
    }
    if (dom.btnCourseSwitchLessons) {
      dom.btnCourseSwitchLessons.addEventListener('click', function () {
        enterCourseLessonsView();
      });
    }
    if (dom.btnCourseSwitchPuzzles) {
      dom.btnCourseSwitchPuzzles.addEventListener('click', function () {
        enterCoursePuzzlesView(state.puzzle.currentId || findNextUnsolvedPuzzleId());
      });
    }
    if (dom.btnExitPuzzleMode) {
      dom.btnExitPuzzleMode.addEventListener('click', function () {
        exitPuzzleMode(true);
      });
    }
    if (dom.puzzleSideFilters) {
      dom.puzzleSideFilters.addEventListener('click', function (e) {
        var fBtn = e.target.closest('[data-puzzle-elo]');
        if (!fBtn) return;
        state.puzzle.eloFilter = fBtn.getAttribute('data-puzzle-elo') || 'all';
        renderPuzzleSideList();
      });
    }
    if (dom.puzzleSideList) {
      dom.puzzleSideList.addEventListener('click', function (e) {
        var item = e.target.closest('[data-side-puzzle]');
        if (!item) return;
        startPuzzle(item.getAttribute('data-side-puzzle'));
      });
    }
    if (dom.btnPuzzleHint) dom.btnPuzzleHint.addEventListener('click', showPuzzleHint);
    if (dom.btnPuzzleBoardHint) dom.btnPuzzleBoardHint.addEventListener('click', showPuzzleHint);
    if (dom.btnPuzzleReset) {
      dom.btnPuzzleReset.addEventListener('click', function () {
        if (state.puzzle.currentId) startPuzzle(state.puzzle.currentId);
      });
    }
    if (dom.btnPuzzleBoardReset) {
      dom.btnPuzzleBoardReset.addEventListener('click', function () {
        if (state.puzzle.currentId) startPuzzle(state.puzzle.currentId);
      });
    }
    if (dom.btnPuzzleReveal) dom.btnPuzzleReveal.addEventListener('click', revealPuzzleSolution);
    if (dom.btnPuzzleBoardReveal) dom.btnPuzzleBoardReveal.addEventListener('click', revealPuzzleSolution);
    if (dom.btnPuzzleNext) dom.btnPuzzleNext.addEventListener('click', goToNextPuzzle);
    if (dom.btnPuzzleBoardNext) dom.btnPuzzleBoardNext.addEventListener('click', goToNextPuzzle);
    if (dom.btnReopenBotSetup) {
      dom.btnReopenBotSetup.addEventListener('click', function () {
        openMatchHud();
      });
    }
    if (dom.btnReconfigBotBelow) {
      dom.btnReconfigBotBelow.addEventListener('click', function () {
        closeMatchHud();
        openBotMatchSetup(state.selectedBotId);
      });
    }

    // Botão de engrenagem e Painel de Configurações da Partida (mesma área do tabuleiro, fundo borrado)
    if (dom.btnOpenMatchHud) {
      dom.btnOpenMatchHud.addEventListener('click', toggleMatchHud);
    }
    if (dom.btnMatchHudSummary) {
      dom.btnMatchHudSummary.addEventListener('click', toggleMatchHud);
    }
    if (dom.btnSuggestionsBiasBadge) {
      dom.btnSuggestionsBiasBadge.addEventListener('click', openMatchHud);
    }
    if (dom.btnCloseMatchHud) {
      dom.btnCloseMatchHud.addEventListener('click', closeMatchHud);
    }
    if (dom.btnHudDone) {
      dom.btnHudDone.addEventListener('click', closeMatchHud);
    }
    if (dom.btnHudOpenAppearance) {
      dom.btnHudOpenAppearance.addEventListener('click', function () {
        closeMatchHud();
        openSettingsModal();
      });
    }
    if (dom.matchHudOverlay) {
      dom.matchHudOverlay.addEventListener('click', function (e) {
        if (e.target === dom.matchHudOverlay) {
          closeMatchHud();
          return;
        }
        var colorBtn = e.target.closest('[data-hud-color]');
        if (colorBtn) {
          applyHudUserColor(colorBtn.getAttribute('data-hud-color'));
          return;
        }
        var fbBtn = e.target.closest('[data-hud-bot-fb]');
        if (fbBtn) {
          applyHudBotFeedback(fbBtn.getAttribute('data-hud-bot-fb'));
        }
      });
    }
    if (dom.btnHudToggleArrows) {
      dom.btnHudToggleArrows.addEventListener('click', function () {
        state.prefs.arrowsMode = state.prefs.arrowsMode === 'off' ? 'always' : 'off';
        savePrefs();
        applyAllPrefs(true);
        updateAnalysisAndArrows();
      });
    }
    if (dom.btnHudToggleEvalBar) {
      dom.btnHudToggleEvalBar.addEventListener('click', function () {
        state.prefs.evalBar = state.prefs.evalBar === false;
        savePrefs();
        applyAllPrefs(true);
      });
    }
    if (dom.btnHudToggleSound) {
      dom.btnHudToggleSound.addEventListener('click', function () {
        state.prefs.soundEnabled = state.prefs.soundEnabled === false;
        savePrefs();
        applyAllPrefs(true);
      });
    }
    if (dom.btnHudToggleCoords) {
      dom.btnHudToggleCoords.addEventListener('click', function () {
        state.prefs.squareCoords = state.prefs.squareCoords === false;
        savePrefs();
        applyAllPrefs(true);
        showToast(state.prefs.squareCoords ? 'Coordenadas ativadas em todas as casas (a1–h8).' : 'Coordenadas mantidas apenas nas bordas do tabuleiro.');
      });
    }
    if (dom.btnHudToggleXray) {
      dom.btnHudToggleXray.addEventListener('click', function () {
        toggleXrayMode();
      });
    }
    if (dom.btnHudToggleControl) {
      dom.btnHudToggleControl.addEventListener('click', function () {
        toggleControlMap();
      });
    }
    if (dom.setupClockPills) {
      dom.setupClockPills.addEventListener('click', function (e) {
        var cBtn = e.target.closest('[data-setup-clock]');
        if (!cBtn) return;
        state.clock.preset = cBtn.getAttribute('data-setup-clock') || 'none';
        var all = dom.setupClockPills.querySelectorAll('[data-setup-clock]');
        for (var ci = 0; ci < all.length; ci++) {
          all[ci].classList.toggle('is-active', all[ci] === cBtn);
        }
      });
    }
    if (dom.btnToggleXray) {
      dom.btnToggleXray.addEventListener('click', function () {
        toggleXrayMode();
      });
    }
    if (dom.btnToggleZen) {
      dom.btnToggleZen.addEventListener('click', function () {
        setZenMode(!state.zenMode);
      });
    }
    if (dom.btnExitZenFloat) {
      dom.btnExitZenFloat.addEventListener('click', function () {
        setZenMode(false);
      });
    }
    if (dom.btnOpenShortcuts) {
      dom.btnOpenShortcuts.addEventListener('click', openShortcutsModal);
    }
    if (dom.btnCloseShortcuts) {
      dom.btnCloseShortcuts.addEventListener('click', closeShortcutsModal);
    }
    if (dom.shortcutsModal) {
      dom.shortcutsModal.addEventListener('click', function (e) {
        if (e.target === dom.shortcutsModal) closeShortcutsModal();
      });
    }
    if (dom.btnGameOverClose) {
      dom.btnGameOverClose.addEventListener('click', function () {
        hideGameOverOverlay();
      });
    }
    if (dom.btnGameOverReview) {
      dom.btnGameOverReview.addEventListener('click', function () {
        hideGameOverOverlay();
        if (dom.btnReviewCurrentGame) dom.btnReviewCurrentGame.click();
      });
    }
    if (dom.btnGameOverRematch) {
      dom.btnGameOverRematch.addEventListener('click', function () {
        hideGameOverOverlay();
        if (state.mode === 'bot-w' || state.mode === 'bot-b') {
          openBotMatchSetup(state.selectedBotId);
        } else if (dom.btnReset) {
          dom.btnReset.click();
        }
      });
    }
    if (dom.hudAnalysisEngineSelect) {
      dom.hudAnalysisEngineSelect.addEventListener('change', function () {
        handleAnalysisEngineChange(this.value);
      });
    }

    // Eventos do Setup Centralizado "Você × IA" (Cor + Modo de feedback)
    if (dom.botMatchSetupOverlay) {
      dom.botMatchSetupOverlay.addEventListener('click', function (e) {
        var colorBtn = e.target.closest('[data-setup-color]');
        if (colorBtn) {
          handleBotSetupColorChoice(colorBtn.getAttribute('data-setup-color'));
          return;
        }
        var fbBtn = e.target.closest('[data-setup-feedback]');
        if (fbBtn) {
          startConfiguredBotMatch(fbBtn.getAttribute('data-setup-feedback'));
        }
      });
    }
    if (dom.btnCancelBotSetup) {
      dom.btnCancelBotSetup.addEventListener('click', function () { closeBotMatchSetup(true); });
    }
    if (dom.btnCancelBotSetup2) {
      dom.btnCancelBotSetup2.addEventListener('click', function () { closeBotMatchSetup(true); });
    }
    if (dom.btnBackBotSetup) {
      dom.btnBackBotSetup.addEventListener('click', function () {
        if (dom.setupStepFeedback) dom.setupStepFeedback.hidden = true;
        if (dom.setupStepColor) dom.setupStepColor.hidden = false;
      });
    }
    dom.rtabBtnAnalysis.addEventListener('click', function () { setRightTab('analysis'); });
    dom.rtabBtnMatchups.addEventListener('click', function () { setRightTab('matchups'); });
    dom.rtabBtnReview.addEventListener('click', function () {
      if (state.timeline && state.timeline.inBranch && state.timeline.fromReview && state.review.report) {
        returnToOriginalTimeline();
        return;
      }
      setRightTab('review');
    });
    dom.rtabBtnBasis.addEventListener('click', function () { setRightTab('basis'); });

    // Faixa rápida e cliques no painel de Contra-Aberturas (Ver linha / Treinar vs IA)
    if (dom.matchupQuickStrip) {
      dom.matchupQuickStrip.addEventListener('click', function () {
        setRightTab('matchups');
      });
    }
    if (dom.matchupsPanelContent) {
      dom.matchupsPanelContent.addEventListener('click', function (e) {
        var loadBtn = e.target.closest('[data-weapon-load]');
        if (loadBtn && state.selectedOpeningId) {
          loadOpponentWeapon(state.selectedOpeningId, loadBtn.getAttribute('data-weapon-load'), false);
          return;
        }
        var botBtn = e.target.closest('[data-weapon-bot]');
        if (botBtn && state.selectedOpeningId) {
          loadOpponentWeapon(state.selectedOpeningId, botBtn.getAttribute('data-weapon-bot'), true);
        }
      });
    }
    if (dom.btnCoachRevealNote) {
      dom.btnCoachRevealNote.addEventListener('click', function () {
        dom.coachMessage.hidden = false;
        dom.btnCoachRevealNote.hidden = true;
      });
    }
    if (dom.btnCrOpenSettings) {
      dom.btnCrOpenSettings.addEventListener('click', openSettingsModal);
    }

    // Eventos dos Treinadores & IAs de Campeões
    var botFilterBtns = document.querySelectorAll('[data-bot-filter]');
    for (var bf = 0; bf < botFilterBtns.length; bf++) {
      botFilterBtns[bf].addEventListener('click', function () {
        state.botFilter = this.getAttribute('data-bot-filter');
        for (var k = 0; k < botFilterBtns.length; k++) {
          botFilterBtns[k].classList.toggle('is-active', botFilterBtns[k] === this);
        }
        renderBotsPanel();
      });
    }
    dom.botsList.addEventListener('click', function (e) {
      var card = e.target.closest('[data-bot-id]');
      if (!card) return;
      selectBotProfile(card.getAttribute('data-bot-id'), true);
    });
    dom.botQuickSelect.addEventListener('change', function () {
      selectBotProfile(this.value, false);
    });

    // Controlador Unificado (Demo / Revisão / Partida)
    dom.btnTransportStart.addEventListener('click', transportStart);
    dom.btnTransportPrev.addEventListener('click', transportPrev);
    dom.btnTransportPlayPause.addEventListener('click', transportPlayPause);
    dom.btnTransportNext.addEventListener('click', stepDemoOrOpeningForwardOne);
    dom.btnTransportEnd.addEventListener('click', transportEnd);
    dom.transportScrubber.addEventListener('input', function () {
      transportScrubTo(parseInt(this.value, 10) || 0);
    });
    var tSpeedBtns = document.querySelectorAll('[data-tspeed]');
    for (var ts = 0; ts < tSpeedBtns.length; ts++) {
      tSpeedBtns[ts].addEventListener('click', function () {
        setGlobalPlaybackSpeed(parseInt(this.getAttribute('data-tspeed'), 10) || 680);
      });
    }

    // Botões de "Tentar acertar" dentro do Coach durante Revisão
    dom.btnCoachRetryMistake.addEventListener('click', function () {
      startReviewRetry(state.viewPly);
    });
    dom.btnCoachShowCompare.addEventListener('click', function () {
      showMoveComparisonOnBoard(state.viewPly);
    });

    // Clique nas casas do tabuleiro + bloqueio de ghost mouse events no touch Android (1-tap 100% instantâneo!)
    function blockGhostMouseAfterTouch(e) {
      if (state.lastTouchAt && (Date.now() - state.lastTouchAt) < 750) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }
    dom.chessboard.addEventListener('mousedown', blockGhostMouseAfterTouch, true);
    dom.chessboard.addEventListener('mouseup', blockGhostMouseAfterTouch, true);
    dom.chessboard.addEventListener('click', blockGhostMouseAfterTouch, true);

    dom.chessboard.addEventListener('touchstart', function (e) {
      state.lastTouchAt = Date.now();
      if (!e.touches || e.touches.length !== 1) {
        state.touchTapStart = null;
        return;
      }
      var t = e.touches[0];
      var sqEl = e.target && e.target.closest ? e.target.closest('[data-square]') : null;
      state.touchTapStart = {
        x: t.clientX,
        y: t.clientY,
        time: Date.now(),
        sq: sqEl ? sqEl.getAttribute('data-square') : null
      };
    }, { capture: true, passive: true });

    dom.chessboard.addEventListener('touchend', function (e) {
      state.lastTouchAt = Date.now();
      var st = state.touchTapStart;
      state.touchTapStart = null;
      if (!st || !e.changedTouches || !e.changedTouches.length) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - st.x;
      var dy = t.clientY - st.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      var dur = Date.now() - st.time;
      if (dist > 20 || dur > 420) return;

      var elAtPt = document.elementFromPoint(t.clientX, t.clientY);
      var sqEl = (elAtPt && elAtPt.closest) ? elAtPt.closest('[data-square]') : null;
      var sq = sqEl ? sqEl.getAttribute('data-square') : st.sq;
      if (!sq) return;

      // Se o chessboard.js já iniciou drag nessa casa, o onDrop cuida de manter a seleção;
      // se foi toque em casa vazia, peça adversária (captura!) ou peça fora de drag, executa handleSquareClick na hora!
      if (state.touchDragSource !== sq) {
        state.suppressNextClickOn = null;
        handleSquareClick(sq);
        armSuppressClick(sq, 600);
      }
    }, { passive: true });

    dom.chessboard.addEventListener('click', function (e) {
      if (e.button !== 0) return;
      var sqEl = e.target.closest('[data-square]');
      if (!sqEl) return;
      handleSquareClick(sqEl.getAttribute('data-square'));
    });

    // Navegação Mobile: Topbar pílula, Bottom Nav, Faixa ao Vivo e Sheets deslizantes
    if (dom.btnMobileMenuPill) {
      dom.btnMobileMenuPill.addEventListener('click', function () {
        if (state.mobileSheet === 'left') closeMobileSheets();
        else openMobileSheet('left');
      });
    }
    if (dom.btnCloseMobileLeftSheet) {
      dom.btnCloseMobileLeftSheet.addEventListener('click', closeMobileSheets);
    }
    if (dom.btnCloseMobileRightSheet) {
      dom.btnCloseMobileRightSheet.addEventListener('click', closeMobileSheets);
    }
    if (dom.mobileSheetBackdrop) {
      dom.mobileSheetBackdrop.addEventListener('click', closeMobileSheets);
    }
    if (dom.btnMobileOpenDetails) {
      dom.btnMobileOpenDetails.addEventListener('click', function () {
        if (state.mobileSheet === 'right') closeMobileSheets();
        else openMobileSheet('right');
      });
    }
    if (dom.btnMobileSheetDetails) {
      dom.btnMobileSheetDetails.addEventListener('click', function () {
        if (state.mobileSheet === 'right') closeMobileSheets();
        else openMobileSheet('right');
      });
    }
    if (dom.btnMobileLiveUndo) {
      dom.btnMobileLiveUndo.addEventListener('click', function () {
        if (dom.btnCoachUndo) dom.btnCoachUndo.click();
      });
    }
    if (dom.btnMobileLiveCorrect) {
      dom.btnMobileLiveCorrect.addEventListener('click', function () {
        if (dom.btnCoachShowCorrect) dom.btnCoachShowCorrect.click();
      });
    }
    if (dom.mobileBottomNav) {
      dom.mobileBottomNav.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-mobile-tab]');
        if (!btn) return;
        var tab = btn.getAttribute('data-mobile-tab');
        if (tab === 'chat' || tab === 'course' || tab === 'scan') {
          closeMobileSheets();
          setLeftTab(tab);
          syncMobileChrome();
          return;
        }
        if (state.activeLeftTab === tab && state.mobileSheet === 'left') {
          closeMobileSheets();
          return;
        }
        setLeftTab(tab);
        openMobileSheet('left');
      });
    }
    global.addEventListener('orientationchange', function () {
      setTimeout(resizeBoardSoon, 160);
    });

    // Botão direito no tabuleiro
    dom.chessboard.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    dom.chessboard.addEventListener('mousedown', function (e) {
      if (e.button !== 2) return;
      var sqEl = e.target.closest('[data-square]');
      state.rightClickStartSq = sqEl ? sqEl.getAttribute('data-square') : null;
    });
    dom.chessboard.addEventListener('mouseup', function (e) {
      if (e.button !== 2 || !state.rightClickStartSq) return;
      var sqEl = e.target.closest('[data-square]');
      var endSq = sqEl ? sqEl.getAttribute('data-square') : null;
      if (endSq) {
        if (endSq === state.rightClickStartSq) {
          state.rightMarkedSquares[endSq] = !state.rightMarkedSquares[endSq];
          refreshBoardSquareStates();
        } else {
          state.arrows.toggleUserArrow(state.rightClickStartSq, endSq);
        }
      }
      state.rightClickStartSq = null;
    });

    // Modal de promoção
    dom.promotionChoices.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-promo]');
      if (!btn || !state.pendingPromotion) return;
      var promo = btn.getAttribute('data-promo');
      var pending = state.pendingPromotion;
      closePromotionModal(false);
      commitMove({ from: pending.from, to: pending.to, promotion: promo }, { animate: !pending.viaDrag });
    });
    dom.btnCancelPromotion.addEventListener('click', function () { closePromotionModal(true); });

    // Filtro e busca de aberturas
    var filterBtns = document.querySelectorAll('.side-filter__btn');
    for (var i = 0; i < filterBtns.length; i++) {
      filterBtns[i].addEventListener('click', function () {
        state.filterSide = this.getAttribute('data-filter');
        for (var j = 0; j < filterBtns.length; j++) {
          filterBtns[j].classList.toggle('is-active', filterBtns[j] === this);
        }
        renderOpeningsList();
      });
    }

    dom.openingSearch.addEventListener('input', function () {
      state.searchQuery = this.value;
      renderOpeningsList();
    });

    dom.openingsList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-opening-id]');
      if (!btn) return;
      selectOpening(btn.getAttribute('data-opening-id'));
    });

    // Minhas Partidas do Chess.com & Importar PGN
    dom.btnRefreshGames.addEventListener('click', function () {
      if (global.ChessComSync) global.ChessComSync.refreshAll(true);
    });

    if (dom.btnCalcAllHistoryAcc) {
      dom.btnCalcAllHistoryAcc.addEventListener('click', toggleBatchHistoryAccCalculation);
    }

    dom.btnTogglePgnImport.addEventListener('click', function () {
      dom.pgnImportBox.hidden = !dom.pgnImportBox.hidden;
    });

    dom.btnAnalyzePastedPgn.addEventListener('click', function () {
      var text = (dom.pgnTextarea.value || '').trim();
      if (!text) {
        showToast('Cole um PGN antes de clicar em Revisar.');
        return;
      }
      dom.pgnImportBox.hidden = true;
      startGameReview(text, {
        sourceId: 'pasted-' + Date.now(),
        perspective: dom.pgnPerspectiveSelect.value || 'auto',
        compareOpeningId: 'auto'
      });
    });

    if (dom.btnLoadPastedPgnDirect) {
      dom.btnLoadPastedPgnDirect.addEventListener('click', function () {
        var text = (dom.pgnTextarea.value || '').trim();
        if (!text) {
          showToast('Cole um PGN antes de clicar em Explorar PGN.');
          return;
        }
        dom.pgnImportBox.hidden = true;
        loadImportedPgnDirect(text, dom.pgnPerspectiveSelect.value || 'auto');
      });
    }

    if (dom.btnAltTimelineReturn) {
      dom.btnAltTimelineReturn.addEventListener('click', returnToOriginalTimeline);
    }
    if (dom.btnMobileAltReturn) {
      dom.btnMobileAltReturn.addEventListener('click', returnToOriginalTimeline);
    }
    if (dom.btnAltTimelineRewind) {
      dom.btnAltTimelineRewind.addEventListener('click', rewindToBranchOrigin);
    }

    dom.btnLoadSampleGame.addEventListener('click', function () {
      dom.pgnTextarea.value = global.GameReviewer.SAMPLE_REVIEW_PGN;
      dom.pgnImportBox.hidden = true;
      startGameReview(global.GameReviewer.SAMPLE_REVIEW_PGN, {
        sourceId: 'sample',
        perspective: 'w',
        compareOpeningId: 'auto'
      });
    });

    var gameFilterBtns = document.querySelectorAll('[data-game-filter]');
    for (var gf = 0; gf < gameFilterBtns.length; gf++) {
      gameFilterBtns[gf].addEventListener('click', function () {
        state.gameFilter = this.getAttribute('data-game-filter');
        for (var k = 0; k < gameFilterBtns.length; k++) {
          gameFilterBtns[k].classList.toggle('is-active', gameFilterBtns[k] === this);
        }
        renderChessComGamesPanel();
      });
    }

    dom.chesscomGamesList.addEventListener('click', function (e) {
      var calcBtn = e.target.closest('[data-calc-acc-game-id]');
      if (calcBtn) {
        var cGid = calcBtn.getAttribute('data-calc-acc-game-id');
        var cGame = null;
        for (var ci = 0; ci < state.chessComGames.length; ci++) {
          if (state.chessComGames[ci].id === cGid) { cGame = state.chessComGames[ci]; break; }
        }
        if (cGame && !historyAccBatchState.running) {
          calculateSingleHistoryGameAcc(cGame, function (ok) {
            if (ok) showToast('Precisão CAPS2 (modelo Chess.com) calculada para esta partida!');
          });
        }
        return;
      }

      var btn = e.target.closest('[data-review-game-id]');
      if (!btn) return;
      var gid = btn.getAttribute('data-review-game-id');
      var targetGame = null;
      for (var idx = 0; idx < state.chessComGames.length; idx++) {
        if (state.chessComGames[idx].id === gid) {
          targetGame = state.chessComGames[idx];
          break;
        }
      }
      if (targetGame) {
        startGameReview(targetGame, {
          sourceId: targetGame.id,
          perspective: targetGame.userColor,
          compareOpeningId: 'auto'
        });
      }
    });

    // Eventos do Painel de Revisão de Partida & Gaveta do Histórico
    dom.btnExitReview.addEventListener('click', function () { exitGameReview(false); });
    dom.btnCancelReview.addEventListener('click', function () {
      exitGameReview(false);
      showToast('Análise cancelada.');
    });

    if (dom.btnToggleReviewHistory) {
      dom.btnToggleReviewHistory.addEventListener('click', function () {
        setReviewHistoryDrawer(!state.review.historyDrawerOpen);
      });
    }
    if (dom.btnCloseReviewHistory) {
      dom.btnCloseReviewHistory.addEventListener('click', function () {
        setReviewHistoryDrawer(false);
      });
    }
    if (dom.reviewDrawerBackdrop) {
      dom.reviewDrawerBackdrop.addEventListener('click', function () {
        setReviewHistoryDrawer(false);
      });
    }
    if (dom.reviewMovesList) {
      dom.reviewMovesList.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-ply]');
        if (!btn) return;
        var ply = parseInt(btn.getAttribute('data-ply'), 10);
        if (!isNaN(ply)) {
          stopReviewAutoPlay();
          loadPositionAtPly(ply, true);
          if (isMobileViewport()) closeMobileSheets();
        }
      });
    }

    dom.reviewOpeningSelect.addEventListener('change', function () {
      if (!state.review.sourceInput) return;
      startGameReview(state.review.sourceInput, {
        sourceId: state.review.sourceId,
        perspective: state.review.perspective,
        compareOpeningId: this.value,
        engineId: state.review.engineId,
        restorePly: state.review.report ? state.viewPly : (state.review.pendingRestorePly || 0)
      });
    });
    if (dom.reviewEngineSelect) {
      dom.reviewEngineSelect.addEventListener('change', function () {
        handleAnalysisEngineChange(this.value);
      });
    }
    if (dom.reviewPreEngineSelect) {
      dom.reviewPreEngineSelect.addEventListener('change', function () {
        handleAnalysisEngineChange(this.value);
      });
    }

    // Eventos do Modo Aprender (estilo Chessreps)
    dom.btnExitLearnMode.addEventListener('click', function () { exitLearnMode(true); });
    dom.crVariationSelect.addEventListener('change', function () {
      loadLearnLine(parseInt(this.value, 10) || 0);
    });
    dom.btnCrToggleDrill.addEventListener('click', function () {
      state.learn.drillMode = !state.learn.drillMode;
      dom.crModeBadge.textContent = state.learn.drillMode ? 'Praticar' : 'Aprender';
      this.textContent = state.learn.drillMode ? 'Modo Aprender' : 'Praticar (Memória)';
      advanceLearnState();
    });
    dom.btnCrHint.addEventListener('click', showLearnHint);
    dom.btnCrNextVar.addEventListener('click', function () {
      if (state.learn.lineIdx + 1 < state.learn.lines.length) {
        loadLearnLine(state.learn.lineIdx + 1);
      }
    });
    dom.btnCrPrev.addEventListener('click', function () {
      var back = Math.max(0, state.learn.stepIdx - 2);
      jumpLearnToStep(back);
    });
    dom.btnCrNext.addEventListener('click', function () {
      var line = getCurrentLearnLine();
      if (!line || state.learn.stepIdx >= line.steps.length) return;
      jumpLearnToStep(state.learn.stepIdx + 1);
    });

    // Cliques delegados no relatório de revisão (Sub-abas + Chips + Timebar + Retry + Mate Guide + Ponto de Virada + Brilhante)
    dom.reviewResults.addEventListener('click', function (e) {
      var subTabBtn = e.target.closest('[data-review-subtab]');
      if (subTabBtn) {
        setReviewSubTab(subTabBtn.getAttribute('data-review-subtab'));
        return;
      }

      var catChip = e.target.closest('[data-review-class]');
      if (catChip && !catChip.disabled) {
        openReviewCategory(catChip.getAttribute('data-review-class'));
        if (isMobileViewport()) closeMobileSheets();
        return;
      }

      var catSeg = e.target.closest('[data-cat-idx]');
      if (catSeg) {
        var targetIdx = parseInt(catSeg.getAttribute('data-cat-idx'), 10);
        if (!isNaN(targetIdx)) {
          jumpToReviewCategoryIndex(targetIdx);
          if (isMobileViewport()) closeMobileSheets();
        }
        return;
      }

      var catNav = e.target.closest('[data-cat-nav]');
      if (catNav && !catNav.disabled) {
        var action = catNav.getAttribute('data-cat-nav');
        if (action === 'prev') {
          jumpToReviewCategoryIndex((state.review.categoryIdx || 0) - 1);
        } else if (action === 'next') {
          jumpToReviewCategoryIndex((state.review.categoryIdx || 0) + 1);
        } else if (action === 'close') {
          closeReviewCategory();
        } else if (action === 'toggle-view') {
          jumpToReviewCategoryIndex(state.review.categoryIdx || 0, state.review.showingBeforeComparison);
        }
        return;
      }

      var branchBtn = e.target.closest('[data-branch-ply][data-branch-uci]');
      if (branchBtn) {
        var bPly = parseInt(branchBtn.getAttribute('data-branch-ply'), 10);
        var bUci = branchBtn.getAttribute('data-branch-uci');
        if (!isNaN(bPly) && bPly > 0 && bUci) {
          var bParts = global.ChessUtils.uciToParts(bUci);
          if (bParts) {
            enterAlternativeTimeline(bPly - 1, { wasComparingBefore: !!state.review.showingBeforeComparison });
            commitMove(bParts, { animate: true });
          }
        }
        return;
      }

      var toggleCurBtn = e.target.closest('[data-toggle-current-view]');
      if (toggleCurBtn) {
        var tPly = parseInt(toggleCurBtn.getAttribute('data-toggle-current-view'), 10);
        if (!isNaN(tPly)) {
          if (state.review.showingBeforeComparison) {
            loadPositionAtPly(tPly, true);
          } else {
            showMoveComparisonOnBoard(tPly);
          }
        }
        return;
      }

      var retryPlyBtn = e.target.closest('[data-review-retry-ply]');
      if (retryPlyBtn) {
        var rPly = parseInt(retryPlyBtn.getAttribute('data-review-retry-ply'), 10);
        if (!isNaN(rPly)) startReviewRetry(rPly);
        return;
      }

      var showCompBtn = e.target.closest('[data-review-show-compare]');
      if (showCompBtn) {
        var cPly = parseInt(showCompBtn.getAttribute('data-review-show-compare'), 10);
        if (!isNaN(cPly)) showMoveComparisonOnBoard(cPly);
        return;
      }

      var mateStepBtn = e.target.closest('[data-mate-step]');
      if (mateStepBtn && state.review.active) {
        var mEntry = getReviewEntryForActiveFocus();
        var stepNum = parseInt(mateStepBtn.getAttribute('data-mate-step'), 10);
        if (mEntry && !isNaN(stepNum)) {
          showMateGuideStep(mEntry, stepNum);
        }
        return;
      }

      var mateActBtn = e.target.closest('[data-mate-action]');
      if (mateActBtn && !mateActBtn.disabled && state.review.active) {
        var mAct = mateActBtn.getAttribute('data-mate-action');
        var mEntry2 = getReviewEntryForActiveFocus();
        if (!mEntry2 || !mEntry2.missedMate) return;
        if (mAct === 'play') {
          playMateGuideSequence(mEntry2);
        } else if (mAct === 'prev') {
          showMateGuideStep(mEntry2, (state.review.mateGuide.stepIdx || 1) - 1);
        } else if (mAct === 'next') {
          var nextSt = state.review.mateGuide.active ? (state.review.mateGuide.stepIdx + 1) : 1;
          showMateGuideStep(mEntry2, nextSt);
        } else if (mAct === 'reset') {
          stopMateGuide(false);
          showMoveComparisonOnBoard(mEntry2.ply);
        }
        return;
      }

      var brBtn = e.target.closest('[data-jump-brilliant-ply]');
      if (brBtn) {
        var bPly = parseInt(brBtn.getAttribute('data-jump-brilliant-ply'), 10);
        if (!isNaN(bPly)) {
          stopReviewAutoPlay();
          stopMateGuide(false);
          loadPositionAtPly(bPly, true);
        }
        return;
      }

      var jumpBtn = e.target.closest('[data-jump-compare-ply]');
      if (jumpBtn) {
        var ply = parseInt(jumpBtn.getAttribute('data-jump-compare-ply'), 10);
        if (!isNaN(ply)) {
          var jumpedEntry = state.review.report && state.review.report.moves[ply - 1];
          if (jumpedEntry && jumpedEntry.isUserMove && jumpedEntry.classification === 'missed_mate') {
            var mmList = getReviewMovesForCategory('missed_mate');
            var mmIdx = -1;
            for (var mi = 0; mi < mmList.length; mi++) {
              if (mmList[mi].ply === ply) { mmIdx = mi; break; }
            }
            if (mmIdx >= 0) {
              state.review.activeCategory = 'missed_mate';
              state.review.categoryIdx = mmIdx;
              jumpToReviewCategoryIndex(mmIdx);
              if (dom.reviewFocusCard) {
                dom.reviewFocusCard.scrollTop = 0;
              }
              return;
            }
          }
          showMoveComparisonOnBoard(ply);
        }
        return;
      }

      var trainBtn = e.target.closest('[data-train-opening]');
      if (trainBtn) {
        var opId = trainBtn.getAttribute('data-train-opening');
        startLearnMode(opId, 0, false);
      }
    });

    // Clique no Gráfico de Avaliação SVG -> salta exatamente para o lance clicado!
    dom.evalGraphWrap.addEventListener('click', function (e) {
      if (!state.review.active || !state.review.report) return;
      var rect = dom.evalGraphWrap.getBoundingClientRect();
      if (!rect.width) return;
      var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      var maxPly = state.review.report.evalSeries.length - 1;
      var targetPly = Math.round(ratio * maxPly);
      stopReviewAutoPlay();
      loadPositionAtPly(targetPly, true);
    });

    // Revisar a partida atual no tabuleiro
    dom.btnReviewCurrentGame.addEventListener('click', function () {
      var pgn = buildStandardPgn();
      if (!pgn) {
        showToast('Jogue pelo menos 2 lances antes de revisar a partida.');
        return;
      }
      var persp = state.mode === 'bot-b' ? 'b' : (state.orientation === 'black' ? 'b' : 'w');
      var activeUserPgn = getActiveUsername();
      var wrappedPgn =
        '[White "' + (persp === 'w' ? activeUserPgn : 'Tabuleiro') + '"]\n' +
        '[Black "' + (persp === 'b' ? activeUserPgn : 'Tabuleiro') + '"]\n\n' +
        pgn;
      startGameReview(wrappedPgn, {
        sourceId: 'board-' + Date.now(),
        perspective: persp,
        compareOpeningId: state.selectedOpeningId || 'auto'
      });
    });

    // Modos de jogo
    var modeBtns = document.querySelectorAll('.mode-btn[data-mode]');
    for (var m = 0; m < modeBtns.length; m++) {
      modeBtns[m].addEventListener('click', function () {
        setGameMode(this.getAttribute('data-mode'));
      });
    }
    if (dom.btnSwapBotSide) {
      dom.btnSwapBotSide.addEventListener('click', function () {
        if (state.mode === 'bot-b') setGameMode('bot-w');
        else if (state.mode === 'bot-w') setGameMode('bot-b');
      });
    }

    // Ações do tabuleiro
    dom.btnUndo.addEventListener('click', undoMove);
    dom.btnRedo.addEventListener('click', redoMove);
    dom.btnFlip.addEventListener('click', function () {
      setOrientation(state.orientation === 'white' ? 'black' : 'white');
    });
    dom.btnReset.addEventListener('click', resetBoard);

    // Ações do Coach (modo Estudo)
    dom.btnCoachUndo.addEventListener('click', function () {
      if (state.lastDeviation && typeof state.lastDeviation.plyBeforeDeviation === 'number') {
        stopPlayback(false);
        clearTimeout(state.botTimer);
        state.history = state.history.slice(0, state.lastDeviation.plyBeforeDeviation);
        state.redoStack = [];
        state.lastDeviation = null;
        loadPositionAtPly(state.history.length, true);
        setCoachCard({
          status: 'neutral',
          badge: 'Tente novamente',
          title: 'Lance desfeito — sua vez!',
          message: 'Experimente jogar seguindo a seta verde da linha teórica.'
        });
      } else {
        undoMove();
      }
    });

    dom.btnCoachShowCorrect.addEventListener('click', function () {
      if (!state.lastDeviation || !state.lastDeviation.expectedMove) return;
      var expected = state.lastDeviation.expectedMove;
      var targetPly = typeof state.lastDeviation.plyBeforeDeviation === 'number'
        ? state.lastDeviation.plyBeforeDeviation
        : Math.max(0, state.history.length - 1);

      stopPlayback(false);
      clearTimeout(state.botTimer);
      state.history = state.history.slice(0, targetPly);
      state.redoStack = [];
      state.lastDeviation = null;
      loadPositionAtPly(state.history.length, true, true);

      state.arrows.setCorrectionArrow(expected);
      setCoachCard({
        status: 'best',
        badge: 'Lance Correto Destacado',
        title: 'Jogue ' + expected.sanPT + ' (' + expected.from + ' → ' + expected.to + ')',
        message: expected.reason
      });
    });

    dom.btnCoachContinue.addEventListener('click', function () {
      state.lastDeviation = null;
      dom.coachActions.hidden = true;
      setCoachCard({
        status: 'offbook',
        badge: 'Fora da Teoria',
        title: 'Seguindo livremente fora da teoria',
        message: 'As setas agora indicam as melhores sugestões gerais calculadas para esta posição.'
      });
      if (isBotTurn() && !global.ChessUtils.isGameOver(state.game)) {
        scheduleBotMove(380);
      }
    });

    // Interatividade no botão Imparcial / Parcial (muda o sentido das setas na vez do adversário)
    if (dom.arrowBiasToggleBar) {
      dom.arrowBiasToggleBar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-arrow-bias]');
        if (!btn) return;
        setArrowBiasMode(btn.getAttribute('data-arrow-bias'));
      });
    }

    // Interatividade no banner de Aviso Antecipado (destaca seta no hover e permite clicar para jogar a alternativa humana!)
    if (dom.rareMoveWarningBanner) {
      dom.rareMoveWarningBanner.addEventListener('mouseover', function (e) {
        var btn = e.target.closest('[data-uci]');
        state.arrows.setHoveredUci(btn ? btn.getAttribute('data-uci') : null);
      });
      dom.rareMoveWarningBanner.addEventListener('mouseleave', function () {
        state.arrows.setHoveredUci(null);
      });
      dom.rareMoveWarningBanner.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-uci]');
        if (!btn || isBotTurn()) return;
        var uci = btn.getAttribute('data-uci');
        var parts = global.ChessUtils.uciToParts(uci);
        if (parts) {
          commitMove(parts, { animate: true });
        }
      });
    }

    // Interatividade nos cards de Melhores Lances
    dom.suggestionsList.addEventListener('mouseover', function (e) {
      var card = e.target.closest('[data-uci]');
      state.arrows.setHoveredUci(card ? card.getAttribute('data-uci') : null);
    });
    dom.suggestionsList.addEventListener('mouseleave', function () {
      state.arrows.setHoveredUci(null);
    });
    dom.suggestionsList.addEventListener('click', function (e) {
      var cmpBtn = e.target.closest('[data-compare-current-ply]');
      if (cmpBtn) {
        showMoveComparisonOnBoard(parseInt(cmpBtn.getAttribute('data-compare-current-ply'), 10));
        return;
      }
      var card = e.target.closest('[data-uci]');
      if (!card || isBotTurn()) return;
      var uci = card.getAttribute('data-uci');
      var parts = global.ChessUtils.uciToParts(uci);
      if (parts) {
        commitMove(parts, { animate: true });
      }
    });

    // Navegação no histórico (clique direto em qualquer lance; controles principais ficam unificados abaixo do tabuleiro)
    dom.moveHistory.addEventListener('click', function (e) {
      var cell = e.target.closest('[data-ply]');
      if (!cell) return;
      stopPlayback(false);
      stopReviewAutoPlay();
      clearTimeout(state.botTimer);
      loadPositionAtPly(parseInt(cell.getAttribute('data-ply'), 10), true);
    });

    dom.btnCopyPgn.addEventListener('click', function () {
      var pgn = buildStandardPgn();
      if (!pgn) {
        showToast('Ainda não há lances para copiar.');
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(pgn).then(function () {
          showToast('PGN copiado para a área de transferência!');
        }).catch(function () {
          showToast('PGN: ' + pgn);
        });
      } else {
        showToast('PGN: ' + pgn);
      }
    });

    // Controles do cabeçalho & Modal de Configurações estilo Chessreps
    function toggleGlobalSound() {
      state.prefs.soundEnabled = !state.prefs.soundEnabled;
      savePrefs();
      applyAllPrefs(true);
    }

    dom.btnToggleSound.addEventListener('click', toggleGlobalSound);
    if (dom.btnOpenSettings) dom.btnOpenSettings.addEventListener('click', openSettingsModal);
    if (dom.btnCloseSettings) dom.btnCloseSettings.addEventListener('click', closeSettingsModal);
    if (dom.btnModalSound) dom.btnModalSound.addEventListener('click', toggleGlobalSound);
    if (dom.settingsModal) {
      dom.settingsModal.addEventListener('click', function (e) {
        if (e.target === dom.settingsModal) closeSettingsModal();
      });
    }

    if (dom.btnSettingsSelectLine) {
      dom.btnSettingsSelectLine.addEventListener('click', function () {
        closeSettingsModal();
        if (state.learn.active && dom.crVariationSelect) {
          dom.crVariationSelect.focus();
        } else {
          setLeftTab('openings');
          if (dom.openingSearch) dom.openingSearch.focus();
        }
      });
    }

    // Delegação para todos os botões visuais dentro do modal de Configurações
    if (dom.settingsModal) {
      dom.settingsModal.addEventListener('click', function (e) {
        var noteBtn = e.target.closest('[data-coach-notes]');
        if (noteBtn) {
          state.prefs.coachNotes = noteBtn.getAttribute('data-coach-notes');
          savePrefs();
          applyAllPrefs(true);
          if (state.learn.active) advanceLearnState();
          return;
        }
        var arrowBtn = e.target.closest('[data-arrows-mode]');
        if (arrowBtn) {
          state.prefs.arrowsMode = arrowBtn.getAttribute('data-arrows-mode');
          savePrefs();
          applyAllPrefs(true);
          if (state.learn.active) advanceLearnState();
          else updateAnalysisAndArrows();
          return;
        }
        var themeBtn = e.target.closest('[data-board-theme]');
        if (themeBtn) {
          state.prefs.boardTheme = themeBtn.getAttribute('data-board-theme');
          savePrefs();
          applyAllPrefs(true);
          return;
        }
        var pieceBtn = e.target.closest('[data-piece-style]');
        if (pieceBtn) {
          state.prefs.pieceStyle = pieceBtn.getAttribute('data-piece-style');
          savePrefs();
          applyAllPrefs(true);
          return;
        }
        var sizeBtn = e.target.closest('[data-board-size]');
        if (sizeBtn) {
          state.prefs.boardSize = sizeBtn.getAttribute('data-board-size');
          savePrefs();
          applyAllPrefs(false);
          return;
        }
        var fontBtn = e.target.closest('[data-coach-font]');
        if (fontBtn) {
          state.prefs.coachFont = fontBtn.getAttribute('data-coach-font');
          savePrefs();
          applyAllPrefs(true);
          return;
        }
        var depthBtn = e.target.closest('[data-train-depth]');
        if (depthBtn) {
          state.prefs.trainingDepth = depthBtn.getAttribute('data-train-depth');
          savePrefs();
          applyAllPrefs(true);
          renderActiveOpeningBox();
          if (state.learn.active && state.learn.openingId) {
            startLearnMode(state.learn.openingId, 0, state.learn.drillMode);
          }
          showToast(state.prefs.trainingDepth === 'essentials' ? 'Modo Essencial ativado (linhas principais).' : 'Modo Domínio Total ativado (todas as variações).');
        }
      });
    }

    if (dom.chkEvalBar) {
      dom.chkEvalBar.addEventListener('change', function () {
        state.prefs.evalBar = !!this.checked;
        savePrefs();
        applyAllPrefs(false);
      });
    }
    if (dom.chkSquareCoords) {
      dom.chkSquareCoords.addEventListener('change', function () {
        state.prefs.squareCoords = !!this.checked;
        savePrefs();
        applyAllPrefs(true);
      });
    }
    if (dom.chkAutoFlip) {
      dom.chkAutoFlip.addEventListener('change', function () {
        state.prefs.autoFlip = !!this.checked;
        savePrefs();
      });
    }
    if (dom.chkSmartSwitch) {
      dom.chkSmartSwitch.addEventListener('change', function () {
        state.prefs.smartSwitch = !!this.checked;
        savePrefs();
      });
    }
    if (dom.chkSkipSharedStart) {
      dom.chkSkipSharedStart.addEventListener('change', function () {
        state.prefs.skipSharedStart = !!this.checked;
        savePrefs();
      });
    }
    if (dom.chkConfetti) {
      dom.chkConfetti.addEventListener('change', function () {
        state.prefs.confetti = !!this.checked;
        savePrefs();
      });
    }

    // Compartilhar posição (Abrir no Lichess / Copiar PGN / Copiar FEN)
    if (dom.btnShareLichess) {
      dom.btnShareLichess.addEventListener('click', function () {
        var fenUrl = 'https://lichess.org/analysis/' + encodeURIComponent(state.game.fen()).replace(/%20/g, '_');
        global.open(fenUrl, '_blank', 'noopener,noreferrer');
      });
    }
    if (dom.btnSharePgn) {
      dom.btnSharePgn.addEventListener('click', function () {
        var pgn = buildStandardPgn();
        copyTextToClipboard(pgn || state.game.fen(), pgn ? 'PGN copiado!' : 'Partida vazia — FEN copiado!');
      });
    }
    if (dom.btnShareFen) {
      dom.btnShareFen.addEventListener('click', function () {
        copyTextToClipboard(state.game.fen(), 'FEN da posição copiado!');
      });
    }
    if (dom.btnResetCourseProgress) {
      dom.btnResetCourseProgress.addEventListener('click', function () {
        if (state.selectedOpeningId && state.prefs.completedLines[state.selectedOpeningId]) {
          delete state.prefs.completedLines[state.selectedOpeningId];
          savePrefs();
          if (state.learn.active) startLearnMode(state.selectedOpeningId, 0, state.learn.drillMode);
          showToast('Progresso desta abertura zerado.');
        } else {
          state.prefs.completedLines = {};
          savePrefs();
          showToast('Todo o progresso dos cursos foi zerado.');
        }
        closeSettingsModal();
      });
    }

    // Esc fecha o modal de Configurações, painel da partida, setup Eu x IA ou gaveta do Histórico
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (dom.shortcutsModal && !dom.shortcutsModal.hidden) {
          closeShortcutsModal();
        } else if (dom.gameOverOverlay && !dom.gameOverOverlay.hidden) {
          hideGameOverOverlay();
        } else if (state.mobileSheet) {
          closeMobileSheets();
        } else if (dom.settingsModal && !dom.settingsModal.hidden) {
          closeSettingsModal();
        } else if (state.matchHudOpen) {
          closeMatchHud();
        } else if (state.botSetup.open) {
          closeBotMatchSetup(true);
        } else if (state.review.historyDrawerOpen) {
          setReviewHistoryDrawer(false);
        } else if (state.timeline && state.timeline.inBranch) {
          returnToOriginalTimeline();
        } else if (state.zenMode) {
          setZenMode(false);
        }
      }
    });

    // Atalhos de teclado (← → avançam/voltam demo ou partida, Espaço reproduz/pausa, F vira tabuleiro, X Raio-X, Z Zen)
    document.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }
      if (state.botSetup.open || state.matchHudOpen) return;
      if (e.key === 'ArrowLeft') {
        if (!state.course.active && !state.puzzle.active) transportPrev();
      } else if (e.key === 'ArrowRight') {
        if (!state.course.active && !state.puzzle.active) stepDemoOrOpeningForwardOne();
      } else if (e.key === ' ') {
        if (!state.course.active && !state.puzzle.active && (state.playback.active || (state.review.active && state.review.report) || state.selectedOpeningId || state.history.length > 0)) {
          e.preventDefault();
          transportPlayPause();
        }
      } else if (e.key === 'f' || e.key === 'F') {
        setOrientation(state.orientation === 'white' ? 'black' : 'white');
      } else if (e.key === 'x' || e.key === 'X') {
        toggleXrayMode();
      } else if (e.key === 'c' || e.key === 'C') {
        toggleControlMap();
      } else if (e.key === 'z' || e.key === 'Z') {
        setZenMode(!state.zenMode);
      } else if (e.key === '?') {
        if (dom.shortcutsModal && dom.shortcutsModal.hidden) openShortcutsModal();
        else closeShortcutsModal();
      }
    });

    // Redimensionamento responsivo do tabuleiro e do overlay SVG
    var resizeTimer = null;
    function handleResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (state.board) {
          state.board.resize();
          refreshBoardSquareStates();
          if (state.selectedSquare) {
            selectSquare(state.selectedSquare);
          }
          syncOverlayToBoard();
          renderMoveBadgeOnBoard();
        }
      }, 60);
    }

    global.addEventListener('resize', handleResize);
    if (typeof ResizeObserver === 'function') {
      var ro = new ResizeObserver(handleResize);
      ro.observe(dom.boardFrame);
    }
  }

  // ==========================================================================
  // LEITOR DE PRINT DE TABULEIRO (SEM PGN — CTRL+V, CROP E ANÁLISE AO VIVO)
  // ==========================================================================

  function setScanBrush(brush) {
    state.scan.brush = brush || 'play';
    var isEditing = state.scan.brush !== 'play';
    document.body.classList.toggle('scan-edit-mode', isEditing);

    if (dom.btnScanModePlay) {
      dom.btnScanModePlay.classList.toggle('is-active', !isEditing);
    }
    if (dom.btnScanBrushErase) {
      dom.btnScanBrushErase.classList.toggle('is-active', state.scan.brush === 'erase');
    }
    if (dom.scanPaletteGrid) {
      var btns = dom.scanPaletteGrid.querySelectorAll('[data-scan-brush]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('is-active', btns[i].getAttribute('data-scan-brush') === state.scan.brush);
      }
    }
  }

  function populateScanStyleSelects() {
    if (!global.BoardScanner || typeof global.BoardScanner.getAvailablePieceStyles !== 'function') return;
    var styles = global.BoardScanner.getAvailablePieceStyles();
    var det = state.scan.lastResult && state.scan.lastResult.detectedStyle;
    var curVal = state.scan.pieceStyleId || 'auto';
    var autoLabel = det
      ? ('Automático (detectado: ' + det.name + ')')
      : ('Automático (' + styles.length + ' estilos Chess.com)');

    var html = '<option value="auto"' + (curVal === 'auto' ? ' selected' : '') + '>' + escapeHtml(autoLabel) + '</option>' +
      styles.map(function (st) {
        var sel = curVal === st.id ? ' selected' : '';
        return '<option value="' + escapeHtml(st.id) + '"' + sel + '>' + escapeHtml(st.name) + '</option>';
      }).join('');

    if (dom.scanPreStyleSelect) dom.scanPreStyleSelect.innerHTML = html;
    if (dom.scanSideStyleSelect) dom.scanSideStyleSelect.innerHTML = html;
  }

  function populateScanPreBots() {
    if (!dom.scanPreBotSelect) return;
    var bots = getAllBotProfiles();
    var targetId = state.scan.preBotId || state.selectedBotId;
    dom.scanPreBotSelect.innerHTML = bots.map(function (b) {
      var grp = b.category === 'gm' ? 'Campeão' : 'Bot';
      var sel = b.id === targetId ? ' selected' : '';
      return '<option value="' + escapeHtml(b.id) + '"' + sel + '>' +
        escapeHtml(b.name + ' (' + formatBotEloLabel(b) + ' • ' + grp + ')') +
      '</option>';
    }).join('');
    state.scan.preBotId = dom.scanPreBotSelect.value || targetId;
  }

  function syncScanPreConfigUI() {
    var isBot = state.scan.preMode === 'bot';
    var fb = state.scan.preBotFeedback || 'arrows';
    var isPartial = state.scan.preArrowBias === 'partial';
    var showBias = !isBot || fb === 'arrows';

    if (dom.btnScanPreModeStudy) {
      dom.btnScanPreModeStudy.classList.toggle('is-selected', !isBot);
      dom.btnScanPreModeStudy.setAttribute('aria-pressed', String(!isBot));
    }
    if (dom.btnScanPreModeBot) {
      dom.btnScanPreModeBot.classList.toggle('is-selected', isBot);
      dom.btnScanPreModeBot.setAttribute('aria-pressed', String(isBot));
    }
    if (dom.scanPreBotBlock) dom.scanPreBotBlock.hidden = !isBot;
    if (dom.scanPreExtrasHeading) {
      dom.scanPreExtrasHeading.textContent = isBot
        ? '4. Setas e recursos do tabuleiro'
        : '3. Setas e recursos do tabuleiro';
    }

    if (dom.btnScanPreColorW) dom.btnScanPreColorW.classList.toggle('is-active', state.scan.userColor === 'w');
    if (dom.btnScanPreColorB) dom.btnScanPreColorB.classList.toggle('is-active', state.scan.userColor === 'b');
    if (dom.btnScanPreTurnW) dom.btnScanPreTurnW.classList.toggle('is-active', state.scan.turn === 'w');
    if (dom.btnScanPreTurnB) dom.btnScanPreTurnB.classList.toggle('is-active', state.scan.turn === 'b');

    if (dom.scanPreFbGroup) {
      var fBtns = dom.scanPreFbGroup.querySelectorAll('[data-pre-bot-fb]');
      for (var i = 0; i < fBtns.length; i++) {
        fBtns[i].classList.toggle('is-active', fBtns[i].getAttribute('data-pre-bot-fb') === fb);
      }
    }

    if (dom.scanPreBiasRow) dom.scanPreBiasRow.hidden = !showBias;
    if (dom.scanPreBiasGroup) {
      var bBtns = dom.scanPreBiasGroup.querySelectorAll('[data-pre-bias]');
      for (var j = 0; j < bBtns.length; j++) {
        var bv = bBtns[j].getAttribute('data-pre-bias');
        bBtns[j].classList.toggle('is-active', (bv === 'partial') === isPartial);
      }
    }
    if (dom.scanPreBiasHint) {
      dom.scanPreBiasHint.textContent = isPartial
        ? 'Parcial: na vez do adversário mostra lances reais, imprecisos e ruins + punição.'
        : 'Imparcial: mostra sempre as melhores jogadas para os dois lados.';
    }

    if (dom.btnScanPreToggleArrows) {
      dom.btnScanPreToggleArrows.hidden = isBot;
      dom.btnScanPreToggleArrows.classList.toggle('is-on', !!state.scan.preArrowsOn);
      dom.btnScanPreToggleArrows.setAttribute('aria-pressed', String(!!state.scan.preArrowsOn));
    }
    if (dom.btnScanPreToggleEval) {
      dom.btnScanPreToggleEval.classList.toggle('is-on', !!state.scan.preEvalBar);
      dom.btnScanPreToggleEval.setAttribute('aria-pressed', String(!!state.scan.preEvalBar));
    }
    if (dom.btnScanPreToggleSound) {
      dom.btnScanPreToggleSound.classList.toggle('is-on', !!state.scan.preSoundOn);
      dom.btnScanPreToggleSound.setAttribute('aria-pressed', String(!!state.scan.preSoundOn));
    }

    var pieceTotal = Object.keys(state.scan.boardMap || {}).length;
    var kings = checkBoardMapKings(state.scan.boardMap);
    var res = state.scan.lastResult;
    var detStyle = res && res.detectedStyle ? res.detectedStyle : null;
    populateScanStyleSelects();
    if (dom.scanPreStatusPill) {
      if (kings.valid) {
        dom.scanPreStatusPill.textContent =
          (detStyle ? ('Estilo ' + detStyle.name + ' • ') : '') +
          pieceTotal + ' peças' + (res ? ' • ' + res.confidence + '% conf.' : '');
        dom.scanPreStatusPill.classList.remove('is-warn');
      } else {
        dom.scanPreStatusPill.textContent =
          (detStyle ? (detStyle.name + ' • ') : '') +
          'Ajuste de Rei recomendado • ' + pieceTotal + ' peças';
        dom.scanPreStatusPill.classList.add('is-warn');
      }
    }
    if (dom.scanPreWarnBanner) {
      if (!kings.valid) {
        dom.scanPreWarnBanner.hidden = false;
        dom.scanPreWarnBanner.textContent =
          (!kings.wK && !kings.bK ? 'Os dois Reis não foram identificados com clareza no print. ' : (!kings.wK ? 'O Rei Branco não foi detectado com clareza. ' : 'O Rei Preto não foi detectado com clareza. ')) +
          'Ajuste a moldura verde na prévia e clique em "Reler recorte", ou clique em "Ajustar peças no tabuleiro antes".';
      } else {
        dom.scanPreWarnBanner.hidden = true;
      }
    }

    if (dom.btnScanPreStart) {
      if (isBot) {
        var botList = getAllBotProfiles();
        var chosenBot = null;
        for (var k = 0; k < botList.length; k++) {
          if (botList[k].id === state.scan.preBotId) { chosenBot = botList[k]; break; }
        }
        chosenBot = chosenBot || getSelectedBotProfile();
        dom.btnScanPreStart.textContent = 'Iniciar Partida contra ' + chosenBot.shortName;
      } else {
        dom.btnScanPreStart.textContent = 'Abrir Tabuleiro (Modo de Estudo)';
      }
    }
  }

  function setScanViewMode(viewMode) {
    if (viewMode === 'board') {
      state.scan.boardRevealed = true;
      document.body.classList.remove('scan-view-setup');
      document.body.classList.add('scan-view-board');
      if (dom.scanSetupSection) dom.scanSetupSection.hidden = true;
    } else {
      state.scan.boardRevealed = false;
      document.body.classList.remove('scan-view-board');
      document.body.classList.add('scan-view-setup');
      if (dom.scanSetupSection) dom.scanSetupSection.hidden = false;
      var hasPrint = !!(state.scan.srcCanvas || Object.keys(state.scan.boardMap || {}).length > 0);
      if (dom.scanPreDropStage) dom.scanPreDropStage.hidden = hasPrint;
      if (dom.scanPreConfigStage) dom.scanPreConfigStage.hidden = !hasPrint;
      if (hasPrint) {
        populateScanPreBots();
        drawScanPreviewOn(dom.scanPreCanvas, 340, 320);
        syncScanPreConfigUI();
      }
    }
  }

  function syncScanButtonsUI() {
    if (dom.btnScanUserW) dom.btnScanUserW.classList.toggle('is-active', state.scan.userColor === 'w');
    if (dom.btnScanUserB) dom.btnScanUserB.classList.toggle('is-active', state.scan.userColor === 'b');
    if (dom.btnScanTurnW) dom.btnScanTurnW.classList.toggle('is-active', state.scan.turn === 'w');
    if (dom.btnScanTurnB) dom.btnScanTurnB.classList.toggle('is-active', state.scan.turn === 'b');
    syncScanPreConfigUI();
  }

  function getScanPreviewScaleFor(canvas) {
    if (!state.scan.srcCanvas || !canvas) return 1;
    return canvas.width / state.scan.srcCanvas.width;
  }

  function drawScanPreviewOn(canvas, maxW, maxH) {
    if (!state.scan.srcCanvas || !canvas) return;
    var src = state.scan.srcCanvas;
    var scale = Math.min((maxW || 310) / src.width, (maxH || 220) / src.height, 1);
    var dw = Math.max(120, Math.round(src.width * scale));
    var dh = Math.max(90, Math.round(src.height * scale));
    if (canvas.width !== dw || canvas.height !== dh) {
      canvas.width = dw;
      canvas.height = dh;
    }

    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, dw, dh);
    ctx.drawImage(src, 0, 0, dw, dh);

    var r = state.scan.rect;
    if (!r) return;

    var rx = r.x * scale;
    var ry = r.y * scale;
    var rs = r.size * scale;

    // Máscara escura fora do tabuleiro detectado
    ctx.fillStyle = 'rgba(7, 9, 14, 0.54)';
    ctx.fillRect(0, 0, dw, Math.max(0, ry));
    ctx.fillRect(0, ry + rs, dw, Math.max(0, dh - (ry + rs)));
    ctx.fillRect(0, ry, Math.max(0, rx), rs);
    ctx.fillRect(rx + rs, ry, Math.max(0, dw - (rx + rs)), rs);

    // Grade 8x8 sutil dentro do recorte
    ctx.strokeStyle = 'rgba(149, 203, 93, 0.45)';
    ctx.lineWidth = 1;
    for (var k = 1; k < 8; k++) {
      var gx = Math.round(rx + (rs * k) / 8) + 0.5;
      var gy = Math.round(ry + (rs * k) / 8) + 0.5;
      ctx.beginPath();
      ctx.moveTo(gx, ry);
      ctx.lineTo(gx, ry + rs);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx, gy);
      ctx.lineTo(rx + rs, gy);
      ctx.stroke();
    }

    // Moldura externa verde vibrante + 4 alças de redimensionamento nos cantos
    ctx.strokeStyle = '#95cb5d';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(rx + 1, ry + 1, Math.max(1, rs - 2), Math.max(1, rs - 2));

    var hs = 7;
    var corners = [
      [rx, ry],
      [rx + rs, ry],
      [rx, ry + rs],
      [rx + rs, ry + rs]
    ];
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#6da338';
    ctx.lineWidth = 2;
    for (var ci = 0; ci < corners.length; ci++) {
      ctx.fillRect(corners[ci][0] - hs * 0.5, corners[ci][1] - hs * 0.5, hs, hs);
      ctx.strokeRect(corners[ci][0] - hs * 0.5, corners[ci][1] - hs * 0.5, hs, hs);
    }
  }

  function drawScanPreview() {
    drawScanPreviewOn(dom.scanPreviewCanvas, 310, 220);
    if (!state.scan.boardRevealed) {
      drawScanPreviewOn(dom.scanPreCanvas, 340, 320);
    }
  }

  function checkBoardMapKings(boardMap) {
    var wK = 0, bK = 0;
    var keys = Object.keys(boardMap || {});
    for (var i = 0; i < keys.length; i++) {
      if (boardMap[keys[i]] === 'wK') wK++;
      if (boardMap[keys[i]] === 'bK') bK++;
    }
    return { wK: wK, bK: bK, valid: wK === 1 && bK === 1 };
  }

  function loadBoardMapToGame(boardMap, userColor, turn, metaNote, loadOpts) {
    if (!global.BoardScanner) return;
    loadOpts = loadOpts || {};
    state.scan.boardMap = Object.assign({}, boardMap);
    state.scan.userColor = userColor === 'b' ? 'b' : 'w';
    state.scan.turn = turn === 'b' ? 'b' : 'w';
    syncScanButtonsUI();

    if (state.review.active) exitGameReview(false);
    clearTimelineState();
    if (state.learn.active) exitLearnMode(false);
    if (state.course.active) exitCourseLesson(false);
    if (state.puzzle.active) exitPuzzleMode(false);
    if (state.botSetup.open) closeBotMatchSetup(false);
    closeMatchHud();
    closeMobileSheets();
    clearMoveBadgeOnBoard();
    cancelPendingAnalysis();
    stopPlayback(false);
    clearTimeout(state.botTimer);
    clearTimeout(state.openingLockedTimer);
    clearSelection();
    clearRightMarks();
    state.lockedWrongAttempts = 0;

    var desiredMode = loadOpts.targetMode || 'study';
    state.mode = desiredMode;
    if (loadOpts.botFeedbackMode) {
      state.botFeedbackMode = loadOpts.botFeedbackMode;
    }
    state.selectedOpeningId = null;
    state.userSide = state.scan.userColor;
    setOrientation(state.scan.userColor === 'b' ? 'black' : 'white');

    var fen = global.BoardScanner.rebuildFenFromBoardMap(state.scan.boardMap, state.scan.turn);
    var kings = checkBoardMapKings(state.scan.boardMap);
    var tempGame = new global.Chess();
    var loadedOk = kings.valid && tempGame.load(fen);

    if (dom.evalBar) {
      dom.evalBar.hidden = loadOpts.respectEvalBarPref ? (state.prefs.evalBar === false) : false;
    }

    if (!loadedOk) {
      // Ainda exibe as peças detectadas para correção de 1 clique no tabuleiro!
      state.mode = 'study';
      state.customStartFen = null;
      state.history = [];
      state.viewPly = 0;
      state.redoStack = [];
      state.board.position(state.scan.boardMap, false);
      state.arrows.setSuggestions([]);
      refreshBoardSquareStates();
      updatePlayerStrips();
      updateMoveHistoryUI();
      syncModeButtonsUI();

      var missMsg = !kings.wK && !kings.bK
        ? 'Os dois Reis não foram identificados com clareza.'
        : (!kings.wK ? 'Faltou o Rei Branco na posição.' : (!kings.bK ? 'Faltou o Rei Preto na posição.' : 'A posição precisa de ajuste rápido (ex.: um Rei em xeque fora da vez).'));

      if (dom.scanStatusPill) {
        dom.scanStatusPill.textContent = 'Ajuste necessário';
        dom.scanStatusPill.className = 'scan-status-pill is-warn';
      }
      if (dom.scanSummaryText) {
        dom.scanSummaryText.textContent = missMsg + ' Clique na peça na paleta abaixo e toque na casa correspondente no tabuleiro.';
      }
      setCoachCard({
        status: 'inaccuracy',
        badge: 'Posição Incompleta',
        title: 'Ajuste a posição para calcular os melhores lances',
        message: missMsg + ' Use a paleta de peças à esquerda (1 clique) ou arraste a moldura verde na prévia e clique em "Reler".'
      });
      if (dom.suggestionsList) {
        renderRareMoveAdvanceWarning(null);
        dom.suggestionsList.innerHTML = '<div class="suggestions-empty">Adicione/ajuste as peças faltantes para liberar a análise completa.</div>';
      }
      return;
    }

    state.game = tempGame;
    state.customStartFen = fen;
    state.history = [];
    state.viewPly = 0;
    state.redoStack = [];
    state.lastDeviation = null;
    state.board.position(fen, false);

    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
    syncModeButtonsUI();
    updateBotMatchStatusBar();

    var isVsBotNow = state.mode === 'bot-w' || state.mode === 'bot-b';
    var hideSpoilers = !!loadOpts.skipAnalysis || (isVsBotNow && state.botFeedbackMode !== 'arrows');

    var evalCp = state.engine ? state.engine.evaluatePosition(fen) : 0;
    if (state.prefs.evalBar !== false) {
      updateEvalBar(evalCp);
    }

    if (hideSpoilers) {
      if (state.arrows) {
        state.arrows.setEnabled(false);
        state.arrows.setSuggestions([]);
      }
      if (dom.suggestionsList) {
        renderRareMoveAdvanceWarning(null);
        dom.suggestionsList.innerHTML = loadOpts.skipAnalysis
          ? '<div class="suggestions-empty">Modo de ajuste de peças ativo. Clique em "Jogar lances" quando terminar.</div>'
          : '<div class="suggestions-empty">Setas ocultas neste modo de auxílio contra a IA. Jogue diretamente no tabuleiro!</div>';
      }
    } else {
      if (state.arrows) state.arrows.setEnabled(state.prefs.arrowsMode !== 'off');
      updateAnalysisAndArrows();
    }

    var pieceTotal = Object.keys(state.scan.boardMap).length;
    var userPt = state.scan.userColor === 'b' ? 'Pretas' : 'Brancas';
    var turnPt = state.scan.turn === 'b' ? 'Pretas' : 'Brancas';

    if (dom.scanStatusPill) {
      var stTag = (state.scan.lastResult && state.scan.lastResult.detectedStyle) ? (state.scan.lastResult.detectedStyle.name + ' • ') : '';
      var confTxt = state.scan.lastResult ? state.scan.lastResult.confidence + '% conf.' : 'Posição válida';
      dom.scanStatusPill.textContent = stTag + pieceTotal + ' peças • ' + confTxt;
      dom.scanStatusPill.className = 'scan-status-pill is-ok';
    }
    if (dom.scanSummaryText) {
      dom.scanSummaryText.textContent =
        'Você joga de ' + userPt + ' • Vez das ' + turnPt +
        (metaNote ? ' (' + metaNote + ')' : '') +
        '. Jogue lances livremente ou use a paleta abaixo para ajustar qualquer peça.';
    }

    var evalStr = (evalCp > 0 ? '+' : '') + (evalCp / 100).toFixed(1);
    if (isVsBotNow) {
      var botActive = getSelectedBotProfile();
      var fbNames = { arrows: 'Setas', badge: 'Classificação do lance', none: 'Nenhum' };
      setCoachCard({
        status: 'best',
        badge: 'Print vs ' + botActive.shortName + ' • ' + (fbNames[state.botFeedbackMode] || 'Setas'),
        title: 'Você (' + userPt + ') × ' + botActive.name,
        message: isBotTurn()
          ? botActive.name + ' está preparando o lance a partir desta posição do print...'
          : 'Sua vez de jogar de ' + userPt + '! Partida iniciada direto da posição do print.'
      });
    } else if (loadOpts.skipAnalysis) {
      setCoachCard({
        status: 'neutral',
        badge: 'Ajustar Posição',
        title: 'Revise ou corrija peças antes de jogar',
        message: 'Clique em uma peça na paleta à esquerda e toque na casa do tabuleiro. Quando terminar, clique em "Jogar lances" ou "Jogar esta posição vs IA".'
      });
    } else {
      setCoachCard({
        status: 'best',
        badge: 'Print Carregado • ' + userPt,
        title: 'Vez das ' + turnPt + ' • Avaliação ' + evalStr,
        message: 'Posição carregada direto do print! Veja as setas dourada (melhor), azul (ótima) e verde (aceitável) no tabuleiro e os detalhes abaixo.'
      });
    }
  }

  function applyScanResultToBoard(res) {
    state.scan.active = true;
    state.scan.lastResult = res;
    state.scan.rect = { x: res.rect.x, y: res.rect.y, size: res.rect.size };

    if (dom.scanDropZone) dom.scanDropZone.hidden = true;
    if (dom.scanPreviewWrap) dom.scanPreviewWrap.hidden = false;
    if (dom.scanMetaBox) dom.scanMetaBox.hidden = false;
    if (dom.scanPaletteBox) dom.scanPaletteBox.hidden = false;
    if (dom.scanActionsBox) dom.scanActionsBox.hidden = false;

    drawScanPreview();
    setScanBrush('play');

    var turnHint = res.turnDetectedFromHighlight ? 'vez detectada pelo último lance destacado' : 'confirme de quem é a vez acima';
    loadBoardMapToGame(res.boardMap, res.bottomColor, res.turn, turnHint, { respectEvalBarPref: true });
  }

  function runBoardScanPreOnly(useCurrentRect, forcedBottomColor, forcedTurn, resetPreChoices) {
    if (!state.scan.srcCanvas || !global.BoardScanner) return;
    if (resetPreChoices) {
      state.scan.pieceStyleId = 'auto';
    }
    var opts = {
      forcedStyleId: state.scan.pieceStyleId || 'auto'
    };
    if (useCurrentRect && state.scan.rect) {
      opts.rect = state.scan.rect;
    }
    if (forcedBottomColor) opts.forcedBottomColor = forcedBottomColor;
    if (forcedTurn) opts.forcedTurn = forcedTurn;

    var res = global.BoardScanner.scanCanvas(state.scan.srcCanvas, opts);
    state.scan.active = true;
    state.scan.lastResult = res;
    state.scan.rect = { x: res.rect.x, y: res.rect.y, size: res.rect.size };
    state.scan.boardMap = Object.assign({}, res.boardMap);
    state.scan.userColor = res.bottomColor === 'b' ? 'b' : 'w';
    state.scan.turn = res.turn === 'b' ? 'b' : 'w';

    if (resetPreChoices) {
      state.scan.preMode = 'study';
      state.scan.preBotId = state.selectedBotId;
      state.scan.preBotFeedback = state.botFeedbackMode || 'arrows';
      state.scan.preArrowBias = state.prefs.arrowBias || 'impartial';
      state.scan.preArrowsOn = state.prefs.arrowsMode !== 'off';
      state.scan.preEvalBar = state.prefs.evalBar !== false;
      state.scan.preSoundOn = state.prefs.soundEnabled !== false;
    }

    setScanViewMode('setup');
  }

  function runBoardScan(useCurrentRect, forcedBottomColor, forcedTurn) {
    if (!state.scan.srcCanvas || !global.BoardScanner) return;
    if (!state.scan.boardRevealed) {
      runBoardScanPreOnly(useCurrentRect, forcedBottomColor, forcedTurn, false);
      return;
    }
    var opts = {
      forcedStyleId: state.scan.pieceStyleId || 'auto'
    };
    if (useCurrentRect && state.scan.rect) {
      opts.rect = state.scan.rect;
    }
    if (forcedBottomColor) opts.forcedBottomColor = forcedBottomColor;
    if (forcedTurn) opts.forcedTurn = forcedTurn;

    var res = global.BoardScanner.scanCanvas(state.scan.srcCanvas, opts);
    applyScanResultToBoard(res);
  }

  function commitScanSetupAndRevealBoard(editFirst) {
    var kings = checkBoardMapKings(state.scan.boardMap);
    if (!editFirst && state.scan.preMode === 'bot' && !kings.valid) {
      showToast('Faltou identificar um dos Reis. Ajuste a moldura ou clique em "Ajustar peças no tabuleiro antes".');
      return;
    }

    // 1. Aplica todas as preferências escolhidas ANTES de revelar o tabuleiro
    state.prefs.arrowBias = state.scan.preArrowBias === 'partial' ? 'partial' : 'impartial';
    state.prefs.evalBar = !!state.scan.preEvalBar;
    state.prefs.soundEnabled = !!state.scan.preSoundOn;
    if (state.scan.preMode === 'study') {
      state.prefs.arrowsMode = state.scan.preArrowsOn ? 'always' : 'off';
    }
    savePrefs();
    applyAllPrefs(true);
    syncArrowBiasUI(false);

    if (state.scan.preMode === 'bot') {
      if (state.scan.preBotId) {
        state.selectedBotId = state.scan.preBotId;
        if (dom.botQuickSelect) dom.botQuickSelect.value = state.selectedBotId;
      }
      state.botFeedbackMode = state.scan.preBotFeedback || 'arrows';
    }

    // 2. Prepara a barra lateral esquerda do Ler Print
    if (dom.scanDropZone) dom.scanDropZone.hidden = true;
    if (dom.scanPreviewWrap) dom.scanPreviewWrap.hidden = !state.scan.srcCanvas;
    if (dom.scanMetaBox) dom.scanMetaBox.hidden = false;
    if (dom.scanPaletteBox) dom.scanPaletteBox.hidden = false;
    if (dom.scanActionsBox) dom.scanActionsBox.hidden = false;

    // 3. Revela o tabuleiro já no modo exato escolhido (ZERO spoilers!)
    setScanViewMode('board');
    if (state.scan.srcCanvas) drawScanPreview();

    var targetMode = editFirst
      ? 'study'
      : (state.scan.preMode === 'bot' ? (state.scan.userColor === 'b' ? 'bot-b' : 'bot-w') : 'study');
    var turnHint = (state.scan.lastResult && state.scan.lastResult.turnDetectedFromHighlight)
      ? 'vez detectada pelo último lance'
      : 'configurado antes da partida';

    loadBoardMapToGame(state.scan.boardMap, state.scan.userColor, state.scan.turn, turnHint, {
      targetMode: targetMode,
      botFeedbackMode: state.botFeedbackMode,
      skipAnalysis: !!editFirst,
      respectEvalBarPref: true
    });

    if (editFirst) {
      setScanBrush(!kings.wK ? 'wK' : (!kings.bK ? 'bK' : 'wQ'));
    } else {
      setScanBrush('play');
    }

    // Garante redimensionamento imediato do chessboard.js após exibir .studio-layout
    if (state.board) {
      state.board.resize();
      refreshBoardSquareStates();
      syncOverlayToBoard();
    }
    setTimeout(function () {
      if (state.board) {
        state.board.resize();
        refreshBoardSquareStates();
        syncOverlayToBoard();
      }
    }, 60);

    updateReviewAccuracyThermometer(null);
    syncMatchHudUI();

    if (editFirst) {
      showToast('Ajuste as peças com 1 clique e depois clique em "Jogar lances" ou "Jogar esta posição vs IA".');
    } else if (state.scan.preMode === 'bot') {
      var bot = getSelectedBotProfile();
      showToast('Partida iniciada a partir do print contra ' + bot.name + '!');
      if (isBotTurn() && state.customStartFen) {
        scheduleBotMove(520);
      }
    } else {
      showToast('Tabuleiro aberto no Modo de Estudo!');
    }
  }

  function loadScanImageElement(img) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    if (!w || !h) {
      showToast('Não foi possível ler essa imagem.');
      return;
    }
    var maxSide = 1400;
    var scale = Math.min(1, maxSide / Math.max(w, h));
    var c = document.createElement('canvas');
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    var ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, c.width, c.height);

    state.scan.srcCanvas = c;
    state.scan.rect = null;
    state.scan.boardRevealed = false;
    closeMatchHud();
    if (state.botSetup.open) closeBotMatchSetup(false);

    // Muda para a aba Ler Print na tela pré-tabuleiro (sem mostrar o tabuleiro antes de configurar!)
    setLeftTab('scan', { scanView: 'setup' });
    runBoardScanPreOnly(false, null, null, true);
  }

  function handleScanFile(file) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) {
      showToast('Selecione ou cole uma imagem válida (PNG, JPG ou print da tela).');
      return;
    }
    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        loadScanImageElement(img);
      };
      img.onerror = function () {
        showToast('Erro ao abrir a imagem.');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function applyScanBrushToSquare(sq) {
    var map = Object.assign({}, state.scan.boardMap || {});
    // Sincroniza com o estado atual do jogo se o usuário já moveu peças após o scan
    if (state.history.length > 0 && state.game) {
      map = {};
      var grid = state.game.board();
      var files = 'abcdefgh';
      for (var r = 0; r < 8; r++) {
        for (var c = 0; c < 8; c++) {
          var p = grid[r][c];
          if (p) map[files[c] + (8 - r)] = p.color + p.type.toUpperCase();
        }
      }
    }

    var brush = state.scan.brush;
    if (brush === 'erase' || map[sq] === brush) {
      delete map[sq];
    } else {
      // Garante no máximo 1 Rei de cada cor
      if (brush === 'wK' || brush === 'bK') {
        Object.keys(map).forEach(function (k) {
          if (map[k] === brush) delete map[k];
        });
      }
      map[sq] = brush;
    }

    SoundFX.move();
    loadBoardMapToGame(map, state.scan.userColor, state.scan.turn, 'posição ajustada manualmente', { respectEvalBarPref: true });
  }

  function resetScanUploadView() {
    state.scan.srcCanvas = null;
    state.scan.rect = null;
    state.scan.lastResult = null;
    state.scan.boardMap = {};
    state.scan.active = false;
    state.scan.boardRevealed = false;
    setScanBrush('play');
    if (dom.scanDropZone) dom.scanDropZone.hidden = false;
    if (dom.scanPreviewWrap) dom.scanPreviewWrap.hidden = true;
    if (dom.scanMetaBox) dom.scanMetaBox.hidden = true;
    if (dom.scanPaletteBox) dom.scanPaletteBox.hidden = true;
    if (dom.scanActionsBox) dom.scanActionsBox.hidden = true;
    if (state.activeLeftTab === 'scan') {
      setScanViewMode('setup');
    }
  }

  function bindScanEvents() {
    if (!dom.tabPanelScan) return;

    function triggerClipboardPaste() {
      if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
        navigator.clipboard.read().then(function (items) {
          for (var i = 0; i < items.length; i++) {
            for (var j = 0; j < items[i].types.length; j++) {
              var tp = items[i].types[j];
              if (tp.indexOf('image/') === 0) {
                items[i].getType(tp).then(handleScanFile);
                return;
              }
            }
          }
          showToast('Nenhuma imagem encontrada na área de transferência. Copie o print e aperte Ctrl + V.');
        }).catch(function () {
          showToast('Aperte Ctrl + V nesta tela para colar o print diretamente.');
        });
      } else {
        showToast('Aperte Ctrl + V nesta tela para colar o print diretamente.');
      }
    }

    // 1. Ctrl+V global para colar prints direto da área de transferência (em qualquer aba, fora de inputs!)
    document.addEventListener('paste', function (e) {
      var targetTag = e.target && e.target.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
      var clip = e.clipboardData || global.clipboardData;
      if (!clip || !clip.items) return;
      for (var i = 0; i < clip.items.length; i++) {
        var it = clip.items[i];
        if (it.type && it.type.indexOf('image/') === 0) {
          var blob = it.getAsFile();
          if (blob) {
            e.preventDefault();
            handleScanFile(blob);
            return;
          }
        }
      }
    });

    // 2. Botões "Colar print" e "Escolher arquivo" (tanto na tela pré-tabuleiro quanto na barra lateral)
    if (dom.btnScanPasteClipboard) {
      dom.btnScanPasteClipboard.addEventListener('click', function (e) { e.stopPropagation(); triggerClipboardPaste(); });
    }
    if (dom.btnScanPrePaste) {
      dom.btnScanPrePaste.addEventListener('click', function (e) { e.stopPropagation(); triggerClipboardPaste(); });
    }
    if (dom.btnScanPickFile && dom.scanFileInput) {
      dom.btnScanPickFile.addEventListener('click', function (e) { e.stopPropagation(); dom.scanFileInput.click(); });
    }
    if (dom.btnScanPrePick && dom.scanFileInput) {
      dom.btnScanPrePick.addEventListener('click', function (e) { e.stopPropagation(); dom.scanFileInput.click(); });
    }

    function wireDropZone(el) {
      if (!el || !dom.scanFileInput) return;
      el.addEventListener('click', function () { dom.scanFileInput.click(); });
      el.addEventListener('dragover', function (e) {
        e.preventDefault();
        el.classList.add('is-dragover');
      });
      el.addEventListener('dragleave', function () {
        el.classList.remove('is-dragover');
      });
      el.addEventListener('drop', function (e) {
        e.preventDefault();
        el.classList.remove('is-dragover');
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) handleScanFile(f);
      });
    }
    wireDropZone(dom.scanDropZone);
    wireDropZone(dom.scanPreDropZone);

    if (dom.scanFileInput) {
      dom.scanFileInput.addEventListener('change', function () {
        var f = this.files && this.files[0];
        if (f) handleScanFile(f);
        this.value = '';
      });
    }

    // 3. Botões de prévia (Reler / Trocar) em ambas as telas
    if (dom.btnScanRescan) {
      dom.btnScanRescan.addEventListener('click', function () {
        runBoardScan(true);
        showToast('Tabuleiro relido no recorte ajustado.');
      });
    }
    if (dom.btnScanPreRescan) {
      dom.btnScanPreRescan.addEventListener('click', function () {
        runBoardScanPreOnly(true, state.scan.userColor, state.scan.turn, false);
        showToast('Recorte relido! Confira a contagem de peças.');
      });
    }
    if (dom.btnScanNewImage) {
      dom.btnScanNewImage.addEventListener('click', resetScanUploadView);
    }
    if (dom.btnScanPreChange) {
      dom.btnScanPreChange.addEventListener('click', resetScanUploadView);
    }

    // 4. Ajuste interativo da moldura verde 8x8 em AMBOS os canvases (pré-tabuleiro e barra lateral)
    function bindInteractiveCropCanvas(canvasEl) {
      if (!canvasEl) return;
      function getCanvasPoint(evt) {
        var bcr = canvasEl.getBoundingClientRect();
        var sx = canvasEl.width / Math.max(1, bcr.width);
        var sy = canvasEl.height / Math.max(1, bcr.height);
        return {
          x: (evt.clientX - bcr.left) * sx,
          y: (evt.clientY - bcr.top) * sy
        };
      }

      canvasEl.addEventListener('mousedown', function (e) {
        if (!state.scan.srcCanvas || !state.scan.rect) return;
        var pt = getCanvasPoint(e);
        var sc = getScanPreviewScaleFor(canvasEl);
        var r = state.scan.rect;
        var rx = r.x * sc, ry = r.y * sc, rs = r.size * sc;
        var hit = 13;

        var mode = null;
        if (Math.abs(pt.x - rx) <= hit && Math.abs(pt.y - ry) <= hit) mode = 'nw';
        else if (Math.abs(pt.x - (rx + rs)) <= hit && Math.abs(pt.y - ry) <= hit) mode = 'ne';
        else if (Math.abs(pt.x - rx) <= hit && Math.abs(pt.y - (ry + rs)) <= hit) mode = 'sw';
        else if (Math.abs(pt.x - (rx + rs)) <= hit && Math.abs(pt.y - (ry + rs)) <= hit) mode = 'se';
        else if (pt.x >= rx && pt.x <= rx + rs && pt.y >= ry && pt.y <= ry + rs) mode = 'move';

        if (!mode) return;
        e.preventDefault();
        state.scan.drag = {
          canvasEl: canvasEl,
          mode: mode,
          startX: pt.x,
          startY: pt.y,
          origRect: { x: r.x, y: r.y, size: r.size }
        };
      });

      window.addEventListener('mousemove', function (e) {
        if (!state.scan.drag || state.scan.drag.canvasEl !== canvasEl || !state.scan.srcCanvas) return;
        var pt = getCanvasPoint(e);
        var sc = getScanPreviewScaleFor(canvasEl);
        var dx = (pt.x - state.scan.drag.startX) / sc;
        var dy = (pt.y - state.scan.drag.startY) / sc;
        var o = state.scan.drag.origRect;
        var maxW = state.scan.srcCanvas.width;
        var maxH = state.scan.srcCanvas.height;
        var minSz = 64;
        var nx = o.x, ny = o.y, ns = o.size;
        var m = state.scan.drag.mode;

        if (m === 'move') {
          nx = Math.max(0, Math.min(maxW - o.size, Math.round(o.x + dx)));
          ny = Math.max(0, Math.min(maxH - o.size, Math.round(o.y + dy)));
        } else if (m === 'se') {
          var deltaSE = Math.round((dx + dy) * 0.5);
          ns = Math.max(minSz, Math.min(Math.min(maxW - o.x, maxH - o.y), o.size + deltaSE));
        } else if (m === 'nw') {
          var deltaNW = Math.round((-dx - dy) * 0.5);
          ns = Math.max(minSz, Math.min(Math.min(o.x + o.size, o.y + o.size), o.size + deltaNW));
          nx = o.x + o.size - ns;
          ny = o.y + o.size - ns;
        } else if (m === 'ne') {
          var deltaNE = Math.round((dx - dy) * 0.5);
          ns = Math.max(minSz, Math.min(Math.min(maxW - o.x, o.y + o.size), o.size + deltaNE));
          ny = o.y + o.size - ns;
        } else if (m === 'sw') {
          var deltaSW = Math.round((-dx + dy) * 0.5);
          ns = Math.max(minSz, Math.min(Math.min(o.x + o.size, maxH - o.y), o.size + deltaSW));
          nx = o.x + o.size - ns;
        }

        state.scan.rect = { x: Math.max(0, nx), y: Math.max(0, ny), size: ns };
        drawScanPreview();
      });

      window.addEventListener('mouseup', function () {
        if (!state.scan.drag || state.scan.drag.canvasEl !== canvasEl) return;
        state.scan.drag = null;
        if (state.scan.boardRevealed) {
          runBoardScan(true);
        } else {
          runBoardScanPreOnly(true, state.scan.userColor, state.scan.turn, false);
        }
      });
    }
    bindInteractiveCropCanvas(dom.scanPreviewCanvas);
    bindInteractiveCropCanvas(dom.scanPreCanvas);

    // 5. Botões do Configurador Pré-Tabuleiro (Estudo vs IA, Cor, Vez, Bot, Feedback, Imparcial/Parcial, Toggles)
    if (dom.btnScanPreModeStudy) {
      dom.btnScanPreModeStudy.addEventListener('click', function () {
        state.scan.preMode = 'study';
        syncScanPreConfigUI();
      });
    }
    if (dom.btnScanPreModeBot) {
      dom.btnScanPreModeBot.addEventListener('click', function () {
        state.scan.preMode = 'bot';
        populateScanPreBots();
        syncScanPreConfigUI();
      });
    }
    if (dom.btnScanPreColorW) {
      dom.btnScanPreColorW.addEventListener('click', function () {
        state.scan.userColor = 'w';
        if (state.scan.srcCanvas && state.scan.rect) {
          runBoardScanPreOnly(true, 'w', state.scan.turn, false);
        } else {
          syncScanPreConfigUI();
        }
      });
    }
    if (dom.btnScanPreColorB) {
      dom.btnScanPreColorB.addEventListener('click', function () {
        state.scan.userColor = 'b';
        if (state.scan.srcCanvas && state.scan.rect) {
          runBoardScanPreOnly(true, 'b', state.scan.turn, false);
        } else {
          syncScanPreConfigUI();
        }
      });
    }
    if (dom.btnScanPreTurnW) {
      dom.btnScanPreTurnW.addEventListener('click', function () {
        state.scan.turn = 'w';
        syncScanPreConfigUI();
      });
    }
    if (dom.btnScanPreTurnB) {
      dom.btnScanPreTurnB.addEventListener('click', function () {
        state.scan.turn = 'b';
        syncScanPreConfigUI();
      });
    }
    if (dom.scanPreBotSelect) {
      dom.scanPreBotSelect.addEventListener('change', function () {
        state.scan.preBotId = this.value;
        syncScanPreConfigUI();
      });
    }
    if (dom.scanPreFbGroup) {
      dom.scanPreFbGroup.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-pre-bot-fb]');
        if (!btn) return;
        state.scan.preBotFeedback = btn.getAttribute('data-pre-bot-fb') || 'arrows';
        syncScanPreConfigUI();
      });
    }
    if (dom.scanPreBiasGroup) {
      dom.scanPreBiasGroup.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-pre-bias]');
        if (!btn) return;
        state.scan.preArrowBias = btn.getAttribute('data-pre-bias') === 'partial' ? 'partial' : 'impartial';
        syncScanPreConfigUI();
      });
    }
    if (dom.btnScanPreToggleArrows) {
      dom.btnScanPreToggleArrows.addEventListener('click', function () {
        state.scan.preArrowsOn = !state.scan.preArrowsOn;
        syncScanPreConfigUI();
      });
    }
    if (dom.btnScanPreToggleEval) {
      dom.btnScanPreToggleEval.addEventListener('click', function () {
        state.scan.preEvalBar = !state.scan.preEvalBar;
        syncScanPreConfigUI();
      });
    }
    if (dom.btnScanPreToggleSound) {
      dom.btnScanPreToggleSound.addEventListener('click', function () {
        state.scan.preSoundOn = !state.scan.preSoundOn;
        syncScanPreConfigUI();
      });
    }
    if (dom.btnScanPreEditFirst) {
      dom.btnScanPreEditFirst.addEventListener('click', function () {
        commitScanSetupAndRevealBoard(true);
      });
    }
    if (dom.btnScanPreStart) {
      dom.btnScanPreStart.addEventListener('click', function () {
        commitScanSetupAndRevealBoard(false);
      });
    }

    function onPieceStyleChange(newStyleId) {
      state.scan.pieceStyleId = newStyleId || 'auto';
      if (!state.scan.srcCanvas) return;
      if (state.scan.boardRevealed) {
        runBoardScan(true, state.scan.userColor, state.scan.turn);
      } else {
        runBoardScanPreOnly(true, state.scan.userColor, state.scan.turn, false);
      }
      var det = state.scan.lastResult && state.scan.lastResult.detectedStyle;
      showToast('Print relido com estilo ' + (det ? det.name : state.scan.pieceStyleId) + '.');
    }
    if (dom.scanPreStyleSelect) {
      dom.scanPreStyleSelect.addEventListener('change', function () {
        onPieceStyleChange(this.value);
      });
    }
    if (dom.scanSideStyleSelect) {
      dom.scanSideStyleSelect.addEventListener('change', function () {
        onPieceStyleChange(this.value);
      });
    }

    // 6. Botões da barra lateral após o tabuleiro estar aberto ("Você joga de", "Vez de jogar", Paleta, Jogar vs IA, FEN)
    function onUserColorToggle(col) {
      if (state.scan.srcCanvas && state.scan.rect) {
        runBoardScan(true, col, state.scan.turn);
      } else {
        loadBoardMapToGame(state.scan.boardMap, col, state.scan.turn, 'cor ajustada', { respectEvalBarPref: true });
      }
    }
    if (dom.btnScanUserW) dom.btnScanUserW.addEventListener('click', function () { onUserColorToggle('w'); });
    if (dom.btnScanUserB) dom.btnScanUserB.addEventListener('click', function () { onUserColorToggle('b'); });

    function onTurnToggle(t) {
      loadBoardMapToGame(state.scan.boardMap, state.scan.userColor, t, 'vez ajustada', { respectEvalBarPref: true });
    }
    if (dom.btnScanTurnW) dom.btnScanTurnW.addEventListener('click', function () { onTurnToggle('w'); });
    if (dom.btnScanTurnB) dom.btnScanTurnB.addEventListener('click', function () { onTurnToggle('b'); });

    if (dom.scanPaletteBox) {
      dom.scanPaletteBox.addEventListener('click', function (e) {
        var bBtn = e.target.closest('[data-scan-brush]');
        if (bBtn) {
          setScanBrush(bBtn.getAttribute('data-scan-brush'));
        }
      });
    }
    if (dom.btnScanClearBoard) {
      dom.btnScanClearBoard.addEventListener('click', function () {
        loadBoardMapToGame({}, state.scan.userColor, state.scan.turn, 'tabuleiro limpo', { respectEvalBarPref: true });
        setScanBrush('wK');
      });
    }

    if (dom.btnScanPlayVsBot) {
      dom.btnScanPlayVsBot.addEventListener('click', function () {
        state.scan.preMode = 'bot';
        state.scan.preBotId = state.selectedBotId;
        state.scan.preBotFeedback = state.botFeedbackMode || 'arrows';
        state.scan.preArrowBias = state.prefs.arrowBias || 'impartial';
        state.scan.preEvalBar = state.prefs.evalBar !== false;
        state.scan.preSoundOn = state.prefs.soundEnabled !== false;
        setScanViewMode('setup');
      });
    }
    if (dom.btnScanCopyFen) {
      dom.btnScanCopyFen.addEventListener('click', function () {
        var curFen = state.game ? state.game.fen() : (state.customStartFen || '');
        if (curFen) copyTextToClipboard(curFen, 'FEN da posição copiado!');
      });
    }
  }

  function getActiveUsername() {
    if (global.ChessComSync && typeof global.ChessComSync.getUsername === 'function') {
      return global.ChessComSync.getUsername();
    }
    return (global.ChessComSync && global.ChessComSync.USERNAME) || 'miguelmendessi';
  }

  function getUserEloStorageKey() {
    return 'xadrez_user_elo_' + getActiveUsername().toLowerCase() + '_v1';
  }

  function syncAccountLabelsInDom() {
    var uname = getActiveUsername();
    try {
      document.title = 'Escaque — Ateliê de Xadrez | ' + uname;
    } catch (e) { /* ignore */ }
    var profEl = document.getElementById('chesscomProfile');
    if (profEl) profEl.setAttribute('aria-label', 'Perfil do Chess.com de ' + uname);
    var dashEl = document.getElementById('profileDashboardSection');
    if (dashEl) dashEl.setAttribute('aria-label', 'Central do Perfil e Evolução de ' + uname);
    if (dom.pgnPerspectiveSelect) {
      var autoOpt = dom.pgnPerspectiveSelect.querySelector('option[value="auto"]');
      if (autoOpt) autoOpt.textContent = 'Auto (' + uname + ')';
    }
    if (state.game) {
      updatePlayerStrips();
    }
  }

  function switchChessComAccount(rawUsername) {
    if (!global.ChessComSync || typeof global.ChessComSync.setUsername !== 'function') {
      return Promise.resolve({ ok: false, error: 'Módulo de perfil indisponível.' });
    }
    if (historyAccBatchState.cancelHandle && typeof historyAccBatchState.cancelHandle.cancel === 'function') {
      historyAccBatchState.cancelHandle.cancel();
      historyAccBatchState.cancelHandle = null;
    }
    historyAccBatchState.running = false;
    historyAccBatchState.calcGameId = null;

    if (state.review.active) {
      exitGameReview(false);
    }

    return global.ChessComSync.setUsername(rawUsername).then(function (res) {
      if (res && res.ok) {
        syncAccountLabelsInDom();
        showToast('Conta alterada para @' + res.username + ' (' + (res.gamesCount || 0) + ' partida(s)).');
      } else if (res && res.error && !res.superseded) {
        showToast(res.error);
      }
      return res;
    });
  }

  function extractPrimaryUserElo(stats, games) {
    if (stats && typeof stats === 'object') {
      var order = ['chess_rapid', 'chess_blitz', 'chess_bullet', 'chess_daily'];
      for (var i = 0; i < order.length; i++) {
        var cat = stats[order[i]];
        if (cat && cat.last && typeof cat.last.rating === 'number' && cat.last.rating >= 200) {
          return Math.round(cat.last.rating);
        }
      }
    }
    if (Array.isArray(games) && games.length) {
      for (var g = 0; g < games.length; g++) {
        if (typeof games[g].userElo === 'number' && games[g].userElo >= 200) {
          return Math.round(games[g].userElo);
        }
      }
    }
    try {
      var saved = global.localStorage && parseInt(global.localStorage.getItem(getUserEloStorageKey()), 10);
      if (saved && !isNaN(saved) && saved >= 200) return saved;
    } catch (e) { /* ignore */ }
    return 700;
  }

  function syncEngineUserElo(reanalyzeBoard) {
    var elo = extractPrimaryUserElo(state.chessComStats, state.chessComGames);
    var changed = Math.abs((state.userElo || 700) - elo) >= 20;
    state.userElo = elo;
    try {
      if (global.localStorage && (state.chessComStats || (state.chessComGames && state.chessComGames.length))) {
        global.localStorage.setItem(getUserEloStorageKey(), String(elo));
      }
    } catch (e) { /* ignore */ }
    if (state.engine && typeof state.engine.setUserRating === 'function') {
      state.engine.setUserRating(elo);
    }
    if (reanalyzeBoard && changed && state.board && !state.review.active && !state.learn.active && !state.course.active && !state.puzzle.active) {
      scheduleAnalysisAndArrows(40);
    }
  }

  // --- Inicialização ---
  function init() {
    cacheDom();
    syncAccountLabelsInDom();

    // Sincroniza perfil, Elo e histórico de partidas da conta ativa do Chess.com
    if (global.ChessComSync) {
      global.ChessComSync.init({
        profileContainerId: 'chesscomProfile',
        onOpenProfileDashboard: function () {
          openProfileDashboard();
        },
        onAccountChanged: function () {
          state.chessComGames = [];
          state.chessComStats = null;
          state.chessComFailed = false;
          syncAccountLabelsInDom();
          syncEngineUserElo(false);
          renderChessComGamesPanel();
          if (global.CoachChat) global.CoachChat.refreshContext();
        },
        onLoadingChanged: function (isLoading) {
          if (dom.btnRefreshGames) {
            dom.btnRefreshGames.disabled = isLoading;
            dom.btnRefreshGames.classList.toggle('is-loading', isLoading);
          }
        },
        onDataUpdated: function (payload) {
          state.chessComGames = payload.games || [];
          state.chessComStats = payload.stats || null;
          state.chessComFailed = !!payload.failed;
          syncAccountLabelsInDom();
          syncEngineUserElo(true);
          renderChessComGamesPanel();
          if (global.ProfileDashboard) {
            global.ProfileDashboard.updateData({
              profile: payload.profile,
              stats: payload.stats,
              games: state.chessComGames
            });
          }
          if (global.CoachChat) {
            global.CoachChat.refreshContext();
          }

          if (payload.manual) {
            if (payload.notFound) {
              showToast('Conta "' + getActiveUsername() + '" não encontrada no Chess.com.');
            } else if (payload.failed) {
              showToast('Não foi possível conectar ao Chess.com agora.');
            } else {
              showToast('Perfil @' + getActiveUsername() + ', Elo e ' + state.chessComGames.length + ' partida(s) atualizados!');
            }
          }
        }
      });
    }

    if (typeof global.Chess !== 'function' || typeof global.Chessboard !== 'function' || typeof global.jQuery !== 'function') {
      dom.cdnErrorBanner.hidden = false;
      return;
    }

    state.game = new global.Chess();
    state.engine = new global.ChessStudyEngine(global.OPENINGS_DATA || []);
    syncEngineUserElo(false);
    state.arrows = new global.BoardArrows(dom.arrowOverlay);

    if (global.ProfileDashboard) {
      global.ProfileDashboard.init({
        containerId: 'profileDashboardSection',
        engine: state.engine,
        callbacks: {
          onClose: closeProfileDashboard,
          onSync: function () {
            if (global.ChessComSync) global.ChessComSync.refreshAll(true);
          },
          onSwitchAccount: switchChessComAccount,
          onOpenCourse: function () {
            setLeftTab('course');
          },
          onOpenOpening: function (openingId) {
            setLeftTab('openings');
            selectOpening(openingId);
          },
          onTrainWeapon: function (openingId, weaponId) {
            setLeftTab('openings');
            state.selectedOpeningId = openingId;
            renderOpeningsList();
            renderActiveOpeningBox();
            loadOpponentWeapon(openingId, weaponId, true);
          },
          onReviewGame: function (gameId) {
            var target = null;
            for (var gi = 0; gi < state.chessComGames.length; gi++) {
              if (state.chessComGames[gi].id === gameId) {
                target = state.chessComGames[gi];
                break;
              }
            }
            if (target) {
              startGameReview(target, {
                sourceId: target.id,
                perspective: target.userColor,
                compareOpeningId: 'auto'
              });
            }
          },
          onToast: showToast
        }
      });
      if (global.ChessComSync) {
        var curSync = global.ChessComSync.getState();
        if (curSync && (curSync.profile || curSync.stats || (curSync.games && curSync.games.length))) {
          global.ProfileDashboard.updateData({
            profile: curSync.profile,
            stats: curSync.stats,
            games: curSync.games || []
          });
        }
      }
    }

    if (global.CoachChat) {
      global.CoachChat.init({
        containerId: 'coachChatSection',
        getContext: function () {
          return {
            stats: state.chessComStats,
            games: state.chessComGames,
            fen: state.game ? state.game.fen() : null,
            turn: state.game ? state.game.turn() : 'w',
            moveCount: state.history ? state.history.length : 0,
            selectedOpeningId: state.selectedOpeningId,
            reviewActive: state.review.active,
            reviewReport: state.review.report,
            engine: state.engine
          };
        },
        onOpenOpening: function (openingId, showMatchups) {
          setLeftTab('openings');
          selectOpening(openingId);
          if (showMatchups) setRightTab('matchups');
        },
        onOpenCourse: function (levelId) {
          setLeftTab('course', { courseView: 'lessons', levelId: levelId });
        },
        onOpenPuzzles: function () {
          setLeftTab('course', { courseView: 'puzzles' });
        },
        onOpenProfile: function () {
          openProfileDashboard();
        },
        onOpenGames: function () {
          setLeftTab('games');
        },
        onGotoBoard: function () {
          setLeftTab(state.review.active ? 'games' : 'openings');
        }
      });
    }

    state.board = global.Chessboard('chessboard', {
      draggable: true,
      position: 'start',
      orientation: 'white',
      showNotation: true,
      pieceTheme: 'img/chesspieces/{piece}.svg',
      moveSpeed: 170,
      snapbackSpeed: 20,
      snapSpeed: 30,
      appearSpeed: 140,
      onDragStart: onDragStart,
      onDrop: onDrop,
      onSnapEnd: onSnapEnd,
      onSnapbackEnd: onSnapEnd
    });

    populateReviewOpeningDropdown();
    populateBotQuickSelect();
    loadPrefs();
    ensureActiveCourseDeck();
    hydrateBotPhotos();
    // Expande automaticamente o nível mais alto desbloqueado ainda em progresso
    (function pickInitialCourseLevel() {
      var levels = getCourseLevels();
      if (!levels.length) return;
      var chosen = levels[0].id;
      for (var ci = 0; ci < levels.length; ci++) {
        if (isCourseLevelUnlocked(ci)) {
          chosen = levels[ci].id;
          if (!getCourseLevelProgress(levels[ci]).completed) break;
        }
      }
      state.course.expandedLevelId = chosen;
    })();
    applyAllPrefs(true);
    if (state.board) state.board.resize();
    syncOverlayToBoard();
    setTimeout(function () {
      if (state.board) state.board.resize();
      refreshBoardSquareStates();
      syncOverlayToBoard();
    }, 180);
    bindEvents();
    renderOpeningsList();
    renderActiveOpeningBox();
    renderCoursePanel();
    renderBotsPanel();
    renderChessComGamesPanel();
    updateBotMatchStatusBar();
    setLeftTab('openings');
    syncModeButtonsUI();
    refreshBoardSquareStates();
    updatePlayerStrips();
    updateMoveHistoryUI();
    if (state.timeline && state.timeline.inBranch) {
      syncAltTimelineUI();
    }
    updateReviewAccuracyThermometer(null);
    syncArrowBiasUI(isPartialOpponentViewActive());
    syncMatchHudUI();
    syncMobileChrome();
    updateAnalysisAndArrows();

    if (global.AppUpdater && typeof global.AppUpdater.init === 'function') {
      global.AppUpdater.init({ onToast: showToast });
    }
  }

  // Ponte para o botão Voltar nativo do Android (fecha modais/modos antes de sair do app)
  global.handleAndroidBackPress = function () {
    if (dom.shortcutsModal && !dom.shortcutsModal.hidden) {
      closeShortcutsModal();
      return true;
    }
    if (dom.gameOverOverlay && !dom.gameOverOverlay.hidden) {
      hideGameOverOverlay();
      return true;
    }
    if (state.zenMode) {
      setZenMode(false);
      return true;
    }
    if (state.mobileSheet) {
      closeMobileSheets();
      return true;
    }
    if (dom.settingsModal && !dom.settingsModal.hidden) {
      closeSettingsModal();
      return true;
    }
    if (dom.promotionModal && !dom.promotionModal.hidden) {
      closePromotionModal(true);
      return true;
    }
    if (dom.matchHudOverlay && !dom.matchHudOverlay.hidden) {
      closeMatchHud();
      return true;
    }
    if (state.botSetup && state.botSetup.open) {
      closeBotMatchSetup(true);
      return true;
    }
    if (document.body.classList.contains('section-profile')) {
      closeProfileDashboard();
      return true;
    }
    if (state.timeline && state.timeline.inBranch) {
      returnToOriginalTimeline();
      return true;
    }
    if (state.review && state.review.active) {
      if (state.review.historyDrawerOpen) {
        setReviewHistoryDrawer(false);
        return true;
      }
      exitGameReview(true);
      return true;
    }
    if (state.learn && state.learn.active) {
      exitLearnMode(true);
      return true;
    }
    if (state.course && state.course.active) {
      exitCourseLesson(true);
      return true;
    }
    if (state.puzzle && state.puzzle.active) {
      exitPuzzleMode(true);
      return true;
    }
    if (state.activeLeftTab && state.activeLeftTab !== 'openings') {
      setLeftTab('openings');
      return true;
    }
    return false;
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
