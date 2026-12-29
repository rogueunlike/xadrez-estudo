/**
 * ============================================================================
 * CHAT DE XADREZ & CONSULTOR DE REPERTÓRIO (100% LOCAL — SEM BACKEND)
 * ============================================================================
 * Combina:
 * - Base real das 16 aberturas de Campeonatos Mundiais (OPENINGS_DATA)
 * - Estatísticas de contra-aberturas e winrates reais (OPENING_MATCHUPS)
 * - Catálogo expandido de repertório clássico (Eslava, QGD, Holandesa, Benoni, etc.)
 * - Análise ao vivo das partidas sincronizadas do Chess.com (ProfileAnalytics)
 * - Avaliação real da posição atual no tabuleiro (ChessEngine / FastEngine 0x88)
 * - Memória de contexto da conversa + histórico salvo em localStorage
 */

(function (global) {
  'use strict';

  var STORAGE_KEY = 'xadrez_coach_chat_v1';
  var EVO_STORAGE_KEY = 'xadrez_opening_evolution_v1';
  var GEMINI_STORAGE_KEY = 'xadrez_gemini_config_v1';

  var GEMINI_MODELS = [
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Rápido e Inteligente)' },
    { id: 'gemini-2.5-pro',   label: 'Gemini 2.5 Pro (Análise Profunda)' },
    { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (Alternativo)' }
  ];

  // Catálogo unificado de aberturas (16 do site + clássicas essenciais de repertório)
  var OPENING_CATALOG = [
    // --- BRANCAS ---
    {
      id: 'london-system', siteId: 'london-system', name: 'Sistema de Londres', shortName: 'Sistema de Londres',
      side: 'w', slot: 'white_d4', style: 'system', eco: 'D02',
      keyMoves: '1. d4 d5 2. Bf4 Cf6 3. e3 e6 4. Cd2',
      aliases: ['sistema de londres', 'sistema londres', 'londres', 'london system', 'london'],
      whyWin: 'Esquema universal contra quase qualquer defesa das Pretas: estrutura sólida com pirâmide c3-d4-e3, ataque direto na ala do rei (Ce5, Df3, Dh3) e baixíssima chance de cair em armadilhas na abertura.'
    },
    {
      id: 'queens-gambit', siteId: 'queens-gambit', name: 'Gambito da Dama', shortName: 'Gambito da Dama',
      side: 'w', slot: 'white_d4', style: 'classical', eco: 'D37',
      keyMoves: '1. d4 d5 2. c4 e6 3. Cc3 Cf6 4. Bg5',
      aliases: ['gambito da dama', 'gambito dama', 'queens gambit', 'queen gambit', 'qgd branca'],
      whyWin: 'Pressiona o centro desde o lance 2 com c4, conquista espaço e oferece uma das maiores taxas de vitória das Brancas de 600 a 2800 Elo.'
    },
    {
      id: 'catalan-opening', siteId: 'catalan-opening', name: 'Abertura Catalã', shortName: 'Catalã',
      side: 'w', slot: 'white_d4', style: 'positional', eco: 'E06',
      keyMoves: '1. d4 Cf6 2. c4 e6 3. g3 d5 4. Bg2',
      aliases: ['abertura catala', 'catala', 'catalan'],
      whyWin: 'Arma favorita de Carlsen e Kramnik: combina o centro de peão da dama com o bispo monstro em g2 exercendo pressão sufocante de longo prazo.'
    },
    {
      id: 'italian-game', siteId: 'italian-game', name: 'Abertura Italiana', shortName: 'Italiana',
      side: 'w', slot: 'white_e4', style: 'classical', eco: 'C54',
      keyMoves: '1. e4 e5 2. Cf3 Cc6 3. Bc4 Bc5 4. c3',
      aliases: ['abertura italiana', 'italiana', 'italian game', 'italian', 'giuoco piano'],
      whyWin: 'Desenvolvimento natural, roque rápido e ataque direto ao ponto mais fraco das Pretas (f7), com planos claros tanto calmos (c3-d4) quanto agressivos.'
    },
    {
      id: 'ruy-lopez', siteId: 'ruy-lopez', name: 'Abertura Espanhola (Ruy López)', shortName: 'Abertura Espanhola',
      side: 'w', slot: 'white_e4', style: 'classical', eco: 'C88',
      keyMoves: '1. e4 e5 2. Cf3 Cc6 3. Bb5 a6 4. Ba4 Cf6 5. O-O',
      aliases: ['ruy lopez', 'espanhola', 'abertura espanhola', 'spanish'],
      whyWin: 'A abertura mais testada de Campeonatos Mundiais: cria pressão duradoura no centro e ensina todos os fundamentos de manobra de peças.'
    },
    {
      id: 'english-opening', siteId: 'english-opening', name: 'Abertura Inglesa', shortName: 'Inglesa',
      side: 'w', slot: 'white_c4', style: 'positional', eco: 'A28',
      keyMoves: '1. c4 e5 2. Cc3 Cf6 3. Cf3 Cc6 4. g3',
      aliases: ['abertura inglesa', 'inglesa', 'english opening', 'english', '1.c4', '1 c4'],
      whyWin: 'Tira jogadores de clube do piloto automático desde o lance 1, controlando d5 pelo flanco com uma Siciliana invertida com tempo extra.'
    },
    {
      id: 'kings-gambit', siteId: 'kings-gambit', name: 'Gambito do Rei', shortName: 'Gambito do Rei',
      side: 'w', slot: 'white_e4', style: 'sharp', eco: 'C37',
      keyMoves: '1. e4 e5 2. f4 exf4 3. Cf3',
      aliases: ['gambito do rei', 'gambito rei', 'kings gambit'],
      whyWin: 'Abre a coluna f imediatamente para ataque direto ao rei adversário; letal em ritmo rápido contra quem não conhece a defesa exata.'
    },
    {
      id: 'ext-vienna', siteId: null, name: 'Abertura Vienense', shortName: 'Vienense',
      side: 'w', slot: 'white_e4', style: 'sharp', eco: 'C25',
      keyMoves: '1. e4 e5 2. Cc3 Cf6 3. f4',
      aliases: ['vienense', 'abertura vienense', 'vienna', 'vienna game'],
      whyWin: 'Prepara f4 com segurança (sem levar Dh4+), gerando ataques rápidos muito eficientes em partidas online.'
    },
    {
      id: 'ext-scotch', siteId: null, name: 'Abertura Escocesa', shortName: 'Escocesa',
      side: 'w', slot: 'white_e4', style: 'direct', eco: 'C45',
      keyMoves: '1. e4 e5 2. Cf3 Cc6 3. d4 exd4 4. Cxd4',
      aliases: ['escocesa', 'abertura escocesa', 'scotch'],
      whyWin: 'Abre o centro no lance 3 evitando a teoria densa da Espanhola e da Italiana.'
    },

    // --- PRETAS CONTRA 1.e4 ---
    {
      id: 'caro-kann', siteId: 'caro-kann', name: 'Defesa Caro-Kann', shortName: 'Caro-Kann',
      side: 'b', slot: 'black_vs_e4', style: 'solid', eco: 'B18',
      keyMoves: '1. e4 c6 2. d4 d5',
      aliases: ['defesa caro-kann', 'caro-kann', 'caro kann', 'carokann', 'caro kan', 'carokan'],
      whyWin: 'Estrutura quase indestrutível contra 1.e4, bispo de casas claras livre (Bf5/Bg4) e finais muito superiores para as Pretas.'
    },
    {
      id: 'sicilian-defense', siteId: 'sicilian-defense', name: 'Defesa Siciliana', shortName: 'Siciliana',
      side: 'b', slot: 'black_vs_e4', style: 'sharp', eco: 'B90',
      keyMoves: '1. e4 c5 2. Cf3 d6 3. d4 cxd4 4. Cxd4 Cf6 5. Cc3',
      aliases: ['defesa siciliana', 'siciliana', 'sisciliana', 'sicilian', 'najdorf', 'dragao'],
      whyWin: 'A defesa com maior taxa de vitória das Pretas contra 1.e4 na história: cria assimetria imediata e coluna c semiaberta para contra-ataque.'
    },
    {
      id: 'french-defense', siteId: 'french-defense', name: 'Defesa Francesa', shortName: 'Francesa',
      side: 'b', slot: 'black_vs_e4', style: 'positional', eco: 'C11',
      keyMoves: '1. e4 e6 2. d4 d5',
      aliases: ['defesa francesa', 'francesa', 'fancesa', 'french defense', 'french'],
      whyWin: 'Desafia o centro de e4 com contra-golpe imediato em ...c5 na ala da dama, excelente para lutas estruturais.'
    },
    {
      id: 'petrov-defense', siteId: 'petrov-defense', name: 'Defesa Petrov (Russa)', shortName: 'Petrov',
      side: 'b', slot: 'black_vs_e4', style: 'solid', eco: 'C42',
      keyMoves: '1. e4 e5 2. Cf3 Cf6',
      aliases: ['defesa petrov', 'petrov', 'petroff', 'defesa russa'],
      whyWin: 'Neutraliza a Abertura Italiana e a Abertura Espanhola logo no lance 2 contra-atacando e4 imediatamente.'
    },
    {
      id: 'scandinavian-defense', siteId: 'scandinavian-defense', name: 'Defesa Escandinava', shortName: 'Escandinava',
      side: 'b', slot: 'black_vs_e4', style: 'direct', eco: 'B01',
      keyMoves: '1. e4 d5 2. exd5 Dxd5 3. Cc3 Da5',
      aliases: ['defesa escandinava', 'escandinava', 'scandinavian'],
      whyWin: 'Força o tipo de partida no lance 1 com pouquíssima teoria; estrutura muito parecida com a Caro-Kann após ...c6 e ...Bf5.'
    },
    {
      id: 'pirc-defense', siteId: 'pirc-defense', name: 'Defesa Pirc', shortName: 'Pirc',
      side: 'b', slot: 'black_vs_e4', style: 'sharp', eco: 'B08',
      keyMoves: '1. e4 d6 2. d4 Cf6 3. Cc3 g6',
      aliases: ['defesa pirc', 'pirc', 'moderna', 'defesa moderna'],
      whyWin: 'Esquema hipermoderno com fianqueto em g7 que compartilha quase os mesmos planos da Índia do Rei.'
    },

    // --- PRETAS CONTRA 1.d4 / 1.c4 / 1.Cf3 ---
    {
      id: 'ext-slav', siteId: null, name: 'Defesa Eslava / Semi-Eslava', shortName: 'Defesa Eslava',
      side: 'b', slot: 'black_vs_d4', style: 'solid', eco: 'D15',
      keyMoves: '1. d4 d5 2. c4 c6 3. Cf3 Cf6 4. Cc3 dxc4 (ou 4...Bf5)',
      aliases: ['defesa eslava', 'eslava', 'semi-eslava', 'semieslava', 'slav', 'semi slav'],
      whyWin: 'É literalmente a "Caro-Kann contra 1.d4": usa o mesmo triângulo c6-d5, mantém o bispo de c8 livre para sair em f5 ou g4 e também funciona contra 1.c4 (Inglesa) e 1.Cf3.'
    },
    {
      id: 'kings-indian', siteId: 'kings-indian', name: 'Defesa Índia do Rei', shortName: 'Índia do Rei',
      side: 'b', slot: 'black_vs_d4', style: 'sharp', eco: 'E97',
      keyMoves: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. e4 d6 5. Cf3 O-O',
      aliases: ['defesa india do rei', 'india do rei', 'kings indian', 'king indian', 'kid'],
      whyWin: 'Funciona como o "Sistema de Londres das Pretas": você monta o mesmo setup (...Cf6, ...g6, ...Bg7, ...O-O, ...d6) contra 1.d4, 1.c4 (Inglesa), 1.Cf3 (Réti) e Londres — e parte para ataque feroz com ...e5 e ...f5, com alta taxa de vitória!'
    },
    {
      id: 'nimzo-indian', siteId: 'nimzo-indian', name: 'Defesa Nimzo-Índia', shortName: 'Nimzo-Índia',
      side: 'b', slot: 'black_vs_d4', style: 'positional', eco: 'E32',
      keyMoves: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4',
      aliases: ['defesa nimzoindia', 'nimzoindia', 'nimzo-india', 'nimzo india', 'ninzoindia', 'ninzo'],
      whyWin: 'Uma das defesas mais respeitadas e eficientes contra 1.d4 da história: crava c3, controla e4, dobra os peões brancos e permite jogar pela vitória com controle posicional total.'
    },
    {
      id: 'grunfeld-defense', siteId: 'grunfeld-defense', name: 'Defesa Grünfeld', shortName: 'Grünfeld',
      side: 'b', slot: 'black_vs_d4', style: 'sharp', eco: 'D85',
      keyMoves: '1. d4 Cf6 2. c4 g6 3. Cc3 d5 4. cxd5 Cxd5 5. e4 Cxc3',
      aliases: ['defesa grunfeld', 'grunfeld', 'gruenfeld'],
      whyWin: 'Destrói o centro de 1.d4 à distância com o bispo em g7 e ...c5; usada por Kasparov, Fischer e Nepomniachtchi.'
    },
    {
      id: 'ext-qgd', siteId: null, name: 'Gambito da Dama Recusado', shortName: 'Gambito da Dama Recusado',
      side: 'b', slot: 'black_vs_d4', style: 'solid', eco: 'D35',
      keyMoves: '1. d4 d5 2. c4 e6 3. Cc3 Cf6 4. Bg5 Be7',
      aliases: ['gambito da dama recusado', 'qgd', 'dama recusado', 'ortodoxa'],
      whyWin: 'A rocha clássica contra 1.d4: desenvolvimento simples, roque rápido e contra-jogo limpo com ...c5 ou ...c6, além de transpor fácil contra 1.c4 e 1.Cf3.'
    },
    {
      id: 'ext-dutch', siteId: null, name: 'Defesa Holandesa (Leningrado / Stonewall)', shortName: 'Holandesa',
      side: 'b', slot: 'black_vs_d4', style: 'sharp', eco: 'A80',
      keyMoves: '1. d4 f5',
      aliases: ['defesa holandesa', 'holandesa', 'dutch', 'stonewall', 'leningrado'],
      whyWin: 'Luta por vitória desde o lance 1 desequilibrando contra 1.d4, 1.c4 e 1.Cf3 com ataque direto na ala do rei.'
    },
    {
      id: 'ext-benoni', siteId: null, name: 'Defesa Benoni / Gambito Benko', shortName: 'Benoni / Benko',
      side: 'b', slot: 'black_vs_d4', style: 'sharp', eco: 'A60',
      keyMoves: '1. d4 Cf6 2. c4 c5 3. d5 e6 (ou 3...b5)',
      aliases: ['benoni', 'benko', 'gambito benko'],
      whyWin: 'Cria desequilíbrio imediato contra 1.d4 com ataque na ala da dama e bispo forte em g7.'
    }
  ];

  // Perguntas prontas para 1 clique na barra lateral do Chat
  var QUICK_PROMPTS = [
    {
      group: 'Repertório & Vitórias',
      items: [
        { label: 'Caro-Kann + Londres: qual abertura de Pretas aprender?', text: 'Se eu jogo com Caro-Kann e Sistema de Londres, qual abertura de pretas eu preciso aprender a jogar para melhorar meu leque de aberturas e conseguir ter maior chance de vitória contra outras aberturas da branca?' },
        { label: 'O que jogar de Pretas contra 1.d4?', text: 'O que devo jogar de Pretas contra 1.d4 (Gambito da Dama, Londres e Catalã)?' },
        { label: 'Como vencer o Sistema de Londres de Pretas?', text: 'Como enfrentar e vencer o Sistema de Londres jogando de Pretas?' },
        { label: 'Caro-Kann vs Francesa vs Siciliana', text: 'Qual a diferença entre Caro-Kann, Defesa Francesa e Siciliana? Qual tem mais chance de vitória?' }
      ]
    },
    {
      group: 'Seu Perfil & Tabuleiro',
      items: [
        { label: 'Analise meus jogos recentes do Chess.com', text: 'Analise meus últimos jogos do Chess.com e me diga exatamente onde estou perdendo pontos e o que melhorar.' },
        { label: 'Avalie a posição atual do tabuleiro', text: 'O que fazer na posição atual do tabuleiro? Qual é o melhor lance agora?' },
        { label: 'Plano prático para subir meu Elo', text: 'Qual plano prático devo seguir para subir de Elo mais rápido saindo da minha faixa atual?' },
        { label: 'Como parar de cometer erros graves (blunders)?', text: 'Como parar de pendurar peças e cometer erros graves nas minhas partidas?' }
      ]
    }
  ];

  var chatState = {
    container: null,
    messages: [],
    isTyping: false,
    typingLabel: 'Consultando Gemini...',
    callbacks: {},
    gemini: {
      apiKey: '',
      model: 'gemini-2.5-flash',
      configOpen: false,
      statusMsg: '',
      statusType: ''
    },
    memory: {
      lastMentionedIds: [],
      lastRecommendedIds: [],
      lastTopic: null,
      lastAskedSide: null
    }
  };

  function loadGeminiConfig() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(GEMINI_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          chatState.gemini.apiKey = String(parsed.apiKey || '').trim();
          if (parsed.model) chatState.gemini.model = String(parsed.model);
        }
      }
    } catch (e) { /* ignore */ }
  }

  function saveGeminiConfig() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(GEMINI_STORAGE_KEY, JSON.stringify({
          apiKey: chatState.gemini.apiKey,
          model: chatState.gemini.model
        }));
      }
    } catch (e) { /* ignore */ }
  }

  function hasGeminiKey() {
    return !!(chatState.gemini && chatState.gemini.apiKey && chatState.gemini.apiKey.length >= 16);
  }

  function getGeminiModelLabel(modelId) {
    for (var i = 0; i < GEMINI_MODELS.length; i++) {
      if (GEMINI_MODELS[i].id === modelId) return GEMINI_MODELS[i].id;
    }
    return modelId || 'gemini-2.5-flash';
  }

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

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w\s.\-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatInlineRich(text) {
    var safe = escapeHtml(text);
    // Transforma `codigo` em tag <code> limpa (lances como 1.d4 d5)
    safe = safe.replace(/`([^`]+)`/g, '<code class="chat-code">$1</code>');
    // Transforma **negrito** em <strong>
    safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    return safe;
  }

  function getOpeningById(id) {
    for (var i = 0; i < OPENING_CATALOG.length; i++) {
      if (OPENING_CATALOG[i].id === id) return OPENING_CATALOG[i];
    }
    return null;
  }

  function getSiteOpening(siteId) {
    if (!siteId || !Array.isArray(global.OPENINGS_DATA)) return null;
    for (var i = 0; i < global.OPENINGS_DATA.length; i++) {
      if (global.OPENINGS_DATA[i].id === siteId) return global.OPENINGS_DATA[i];
    }
    return null;
  }

  function findMentionedOpenings(normText) {
    var found = [];
    var seen = {};
    for (var i = 0; i < OPENING_CATALOG.length; i++) {
      var op = OPENING_CATALOG[i];
      for (var j = 0; j < op.aliases.length; j++) {
        var alias = op.aliases[j];
        var rx = new RegExp('(^|\\s)' + alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|\\s)');
        if (rx.test(normText)) {
          if (!seen[op.id]) {
            seen[op.id] = true;
            found.push(op);
          }
          break;
        }
      }
    }
    return found;
  }

  function loadEvolutionRatings() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(EVO_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.ratings) return parsed.ratings;
      }
    } catch (e) { /* ignore */ }
    return {};
  }

  function getLiveContext() {
    var ctx = chatState.callbacks.getContext ? chatState.callbacks.getContext() : {};
    ctx.evolutionRatings = loadEvolutionRatings();

    // Descobre o Elo principal do usuário
    var rapid = ctx.stats && ctx.stats.chess_rapid && ctx.stats.chess_rapid.last ? ctx.stats.chess_rapid.last.rating : null;
    var blitz = ctx.stats && ctx.stats.chess_blitz && ctx.stats.chess_blitz.last ? ctx.stats.chess_blitz.last.rating : null;
    var bullet = ctx.stats && ctx.stats.chess_bullet && ctx.stats.chess_bullet.last ? ctx.stats.chess_bullet.last.rating : null;
    ctx.primaryElo = rapid || blitz || bullet || null;
    ctx.rapidElo = rapid;
    ctx.blitzElo = blitz;

    // Detecta aberturas dominadas/praticadas no perfil + jogos reais
    var knownIds = [];
    var knownMap = {};
    var ratings = ctx.evolutionRatings || {};
    Object.keys(ratings).forEach(function (k) {
      if (ratings[k] >= 2) {
        var cat = getOpeningById(k);
        if (cat && !knownMap[cat.id]) {
          knownMap[cat.id] = true;
          knownIds.push(cat);
        }
      }
    });

    // Complementa com os jogos sincronizados do Chess.com
    ctx.profileReport = null;
    if (Array.isArray(ctx.games) && ctx.games.length > 0 && global.ProfileAnalytics) {
      try {
        ctx.profileReport = global.ProfileAnalytics.analyzeGames(ctx.games, ctx.stats, global.OPENINGS_DATA || []);
      } catch (e) { /* ignore */ }
    }
    ctx.knownOpenings = knownIds;
    return ctx;
  }

  function inferStylePreference(openingsList, normText) {
    var wantsWin = /(vitoria|vencer|ganhar|agressiv|ataque|atacar|desequilibr|complicar|punir)/.test(normText);
    var wantsSolid = /(solida|segura|facil|simples|menos teoria|sem decorar|calma|posicional)/.test(normText);

    var solidCount = 0;
    var sharpCount = 0;
    for (var i = 0; i < openingsList.length; i++) {
      var st = openingsList[i].style;
      if (st === 'solid' || st === 'system' || st === 'positional') solidCount++;
      if (st === 'sharp' || st === 'direct') sharpCount++;
    }
    return {
      wantsWin: wantsWin,
      wantsSolid: wantsSolid,
      playsSolidBase: solidCount >= sharpCount && solidCount > 0,
      playsSharpBase: sharpCount > solidCount
    };
  }

  function buildRepertoireGapAnswer(mentioned, normText, ctx) {
    var combined = mentioned.slice();
    var seen = {};
    for (var i = 0; i < combined.length; i++) seen[combined[i].id] = true;

    // Se o usuário não citou nenhuma abertura, usa o que está marcado no Perfil
    if (combined.length === 0 && ctx.knownOpenings && ctx.knownOpenings.length > 0) {
      for (var k = 0; k < ctx.knownOpenings.length; k++) {
        if (!seen[ctx.knownOpenings[k].id]) {
          seen[ctx.knownOpenings[k].id] = true;
          combined.push(ctx.knownOpenings[k]);
        }
      }
    }

    var whiteOps = combined.filter(function (o) { return o.side === 'w'; });
    var blackE4 = combined.filter(function (o) { return o.slot === 'black_vs_e4'; });
    var blackD4 = combined.filter(function (o) { return o.slot === 'black_vs_d4'; });

    var asksBlack = /(de pretas|com as pretas|com pretas|abertura de preta|aberturas de preta|defesa de preta|contra.*branca|outras aberturas da branca)/.test(normText);
    var asksWhite = /(de brancas|com as brancas|com brancas|abertura de branca|aberturas de branca)/.test(normText);
    var stylePref = inferStylePreference(combined, normText);

    var eloNote = '';
    if (ctx.primaryElo) {
      if (ctx.primaryElo < 900) {
        eloNote = 'No seu Elo atual (**' + ctx.primaryElo + '**), o que mais aumenta sua taxa de vitória não é decorar 15 lances, e sim ter **planos automáticos claros** e evitar cair fora da zona de conforto logo no lance 2.';
      } else if (ctx.primaryElo < 1400) {
        eloNote = 'No seu Elo atual (**' + ctx.primaryElo + '**), fechar todos os buracos do repertório com sistemas coerentes faz sua precisão subir muito contra adversários que improvisam após o lance 4.';
      } else {
        eloNote = 'No seu Elo (**' + ctx.primaryElo + '**), combinar coerência estrutural com chances reais de desequilíbrio é o caminho mais eficiente para converter de Pretas.';
      }
    }

    // CENÁRIO 1: Tem abertura de Pretas vs 1.e4 (ex.: Caro-Kann), mas FALTA resposta contra 1.d4 / 1.c4 / 1.Cf3!
    if ((asksBlack || !asksWhite) && blackD4.length === 0) {
      var hasCaro = !!seen['caro-kann'];
      var hasLondon = !!seen['london-system'];
      var hasFrench = !!seen['french-defense'];
      var hasSicilian = !!seen['sicilian-defense'];

      var currentSummary = [];
      if (whiteOps.length) {
        currentSummary.push('**De Brancas:** ' + whiteOps.map(function (o) { return o.shortName + ' (`' + o.keyMoves.split(' ').slice(0, 2).join(' ') + '`)'; }).join(', ') + ' — já cobre 100% das suas partidas de Brancas.');
      }
      if (blackE4.length) {
        currentSummary.push('**De Pretas contra `1.e4`:** ' + blackE4.map(function (o) { return o.shortName; }).join(', ') + ' — cobre cerca de ~48% das partidas em que o adversário abre com `1.e4`.');
      }
      currentSummary.push('**Buraco atual no seu leque:** você ainda **não tem uma defesa definida de Pretas contra `1.d4`** (Gambito da Dama, Sistema de Londres, Catalã) **nem contra `1.c4` (Inglesa) e `1.Cf3` (Réti)** — que juntas somam mais de **45% das partidas** que você enfrenta de Pretas!');

      var cards = [];
      var actions = [];
      var recIds = [];

      if (hasCaro || hasLondon || stylePref.playsSolidBase) {
        // Caso exato de Caro-Kann + Sistema de Londres (ou estilo sólido/sistema)!
        if (stylePref.wantsWin) {
          // Prioriza: 1) Índia do Rei (sistema universal + ataque vencedor) OU 2) Defesa Eslava (irmã da Caro-Kann) OU 3) Nimzo-Índia (elite posicional)
          cards.push({
            rank: '1ª Opção • Melhor para vencer & cobrir TUDO (1.d4, 1.c4, 1.Cf3 e Londres)',
            title: 'Defesa Índia do Rei',
            moves: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. e4 d6 5. Cf3 O-O',
            tone: 'gold',
            text: 'É o **"Sistema de Londres das Pretas"**: você monta praticamente o mesmo setup (`...Cf6`, `...g6`, `...Bg7`, `...O-O`, `...d6`) contra **1.d4, 1.c4 (Inglesa), 1.Cf3 (Réti) e até contra o Londres**. Como ela gera ataque direto no rei branco com `...e5` e `...f5`, entrega uma das **maiores taxas de vitória de Pretas** em partidas práticas (em vez de empates secos).'
          });
          cards.push({
            rank: '2ª Opção • Encaixe 100% natural com a Caro-Kann',
            title: 'Defesa Eslava / Semi-Eslava',
            moves: '1. d4 d5 2. c4 c6 3. Cf3 Cf6 4. Cc3 dxc4 (ou Bf5)',
            tone: 'blue',
            text: 'É literalmente a **irmã gêmea da Caro-Kann contra `1.d4`**. Você usa a mesma estrutura `c6-d5`, desenvolve o bispo de casas claras para `f5` antes de jogar `...e6` (exatamente como na Caro-Kann!) e ainda usa a mesma base (`1...c6` + `2...d5`) contra a Abertura Inglesa (`1.c4`) e o Sistema de Londres (`2...c5` ou `...Bf5`).'
          });
          cards.push({
            rank: '3ª Opção • Mais forte posicionalmente (Campeões Mundiais)',
            title: 'Defesa Nimzo-Índia',
            moves: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4',
            tone: 'green',
            text: 'Favorita de Carlsen e Karpov contra `1.d4 + 2.c4`: dobra os peões brancos, domina as casas escuras e pune qualquer imprecisão das Brancas. Contra o Sistema de Londres (`1.d4 Cf6 2.Bf4`), você complementa com `2...c5!` ou `2...d5 + ...c5`, atacando o centro de imediato.'
          });
          recIds = ['kings-indian', 'ext-slav', 'nimzo-indian'];
        } else {
          cards.push({
            rank: '1ª Opção • Encaixe mais natural com a Caro-Kann',
            title: 'Defesa Eslava',
            moves: '1. d4 d5 2. c4 c6 3. Cf3 Cf6',
            tone: 'gold',
            text: 'É literalmente a **"Caro-Kann contra `1.d4`"**: mesma estrutura `c6-d5`, bispo de casas claras ativo fora da cadeia (`...Bf5`) e proteção total contra `1.d4`, `1.c4` e `1.Cf3` sem precisar memorizar teoria caótica.'
          });
          cards.push({
            rank: '2ª Opção • Esquema único + maior potencial de vitória',
            title: 'Defesa Índia do Rei',
            moves: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. e4 d6 5. Cf3 O-O',
            tone: 'blue',
            text: 'Se você gosta de ter um sistema fixo igual ao Sistema de Londres, a Índia do Rei resolve `1.d4`, `1.c4` e `1.Cf3` com o mesmo setup e oferece ataque muito perigoso na ala do rei (`...e5`, `...f5`).'
          });
          cards.push({
            rank: '3ª Opção • Controle posicional de elite',
            title: 'Defesa Nimzo-Índia',
            moves: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4',
            tone: 'green',
            text: 'Crava o cavalo em c3 e luta pelo domínio de e4; altíssima eficiência prática contra jogadores de Gambito da Dama.'
          });
          recIds = ['ext-slav', 'kings-indian', 'nimzo-indian'];
        }

        actions.push({ type: 'open-opening', id: 'kings-indian', label: 'Estudar Índia do Rei' });
        actions.push({ type: 'open-opening', id: 'nimzo-indian', label: 'Estudar Nimzo-Índia' });
        if (hasLondon) actions.push({ type: 'open-matchups', id: 'london-system', label: 'Ver como bater o Londres' });
        if (hasCaro) actions.push({ type: 'open-matchups', id: 'caro-kann', label: 'Respostas da Caro-Kann' });
      } else if (hasSicilian || stylePref.playsSharpBase) {
        cards.push({
          rank: '1ª Opção • Máxima agressividade contra 1.d4, 1.c4 e 1.Cf3',
          title: 'Defesa Índia do Rei',
          moves: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. e4 d6 5. Cf3 O-O',
          tone: 'gold',
          text: 'O par clássico da Siciliana (usado por Fischer e Kasparov): desequilíbrio imediato, ataque violento na ala do rei com `...e5`/`...f5` e funciona contra `1.d4`, `1.c4` e `1.Cf3`.'
        });
        cards.push({
          rank: '2ª Opção • Contra-ataque central hipermoderno',
          title: 'Defesa Grünfeld',
          moves: '1. d4 Cf6 2. c4 g6 3. Cc3 d5',
          tone: 'blue',
          text: 'Explode o centro branco imediatamente com `...d5` e `...c5`, com o bispo de g7 varrendo a grande diagonal.'
        });
        cards.push({
          rank: '3ª Opção • Sólida e dinâmica',
          title: 'Defesa Nimzo-Índia',
          moves: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4',
          tone: 'green',
          text: 'Mais segura contra preparações teóricas, mas cheia de veneno tático e estrutural.'
        });
        recIds = ['kings-indian', 'grunfeld-defense', 'nimzo-indian'];
        actions.push({ type: 'open-opening', id: 'kings-indian', label: 'Estudar Índia do Rei' });
        actions.push({ type: 'open-opening', id: 'grunfeld-defense', label: 'Estudar Grünfeld' });
        actions.push({ type: 'open-opening', id: 'nimzo-indian', label: 'Estudar Nimzo-Índia' });
      } else if (hasFrench) {
        cards.push({
          rank: '1ª Opção • Harmonia total com a Defesa Francesa',
          title: 'Gambito da Dama Recusado + Nimzo-Índia',
          moves: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4 (ou 1.d4 d5 2.c4 e6)',
          tone: 'gold',
          text: 'Como você já conhece estruturas com `...e6` e rupturas em `...c5` da Francesa, jogar `1...Cf6 + 2...e6` (Nimzo-Índia / QGD) aproveita 100% do seu entendimento posicional.'
        });
        cards.push({
          rank: '2ª Opção • Cobertura universal com ataque',
          title: 'Defesa Índia do Rei',
          moves: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. e4 d6',
          tone: 'blue',
          text: 'Se quiser variar para partidas mais abertas e de ataque direto contra `1.d4`, `1.c4` e `1.Cf3`.'
        });
        recIds = ['nimzo-indian', 'ext-qgd', 'kings-indian'];
        actions.push({ type: 'open-opening', id: 'nimzo-indian', label: 'Estudar Nimzo-Índia' });
        actions.push({ type: 'open-opening', id: 'kings-indian', label: 'Estudar Índia do Rei' });
      } else {
        // Não tem nem vs 1.e4 nem vs 1.d4 definidos
        cards.push({
          rank: 'Contra 1.e4 • Sólida e confiável',
          title: 'Defesa Caro-Kann',
          moves: '1. e4 c6 2. d4 d5',
          tone: 'gold',
          text: 'Cobre quase metade das partidas de Pretas com poucas armadilhas e finais excelentes.'
        });
        cards.push({
          rank: 'Contra 1.d4 / 1.c4 / 1.Cf3 • Sistema único + vitórias',
          title: 'Defesa Índia do Rei',
          moves: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. e4 d6 5. Cf3 O-O',
          tone: 'blue',
          text: 'Resolve todos os outros primeiros lances das Brancas com um único plano claro de ataque.'
        });
        cards.push({
          rank: 'Alternativa posicional contra 1.d4',
          title: 'Defesa Nimzo-Índia',
          moves: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4',
          tone: 'green',
          text: 'Opção posicional de elite se você prefere controle de casas centrais a ataques arriscados.'
        });
        recIds = ['caro-kann', 'kings-indian', 'nimzo-indian'];
        actions.push({ type: 'open-opening', id: 'caro-kann', label: 'Estudar Caro-Kann' });
        actions.push({ type: 'open-opening', id: 'kings-indian', label: 'Estudar Índia do Rei' });
        actions.push({ type: 'open-opening', id: 'nimzo-indian', label: 'Estudar Nimzo-Índia' });
      }

      var verdictBullets = [
        '**Se você quer o caminho mais rápido para ganhar mais partidas cobrindo 1.d4, 1.c4, 1.Cf3 e Londres de uma vez só:** aprenda a **Defesa Índia do Rei** (mesma filosofia de "sistema fixo" do seu Londres, mas com ataque real de Pretas!).',
        '**Se você prefere manter a segurança e o estilo da Caro-Kann:** escolha **Defesa Eslava** (`1.d4 d5 2.c4 c6`) ou **Nimzo-Índia** (`1.d4 Cf6 2.c4 e6 3.Cc3 Bb4`), e contra o Londres espelhado ataque cedo com `...c5!` e `...Db6`.',
        '**Regra de ouro do leque enxuto:** você só precisa de **3 aberturas bem treinadas** (1 de Brancas + 1 de Pretas vs `1.e4` + 1 de Pretas vs `1.d4/1.c4`) para cobrir 100% do xadrez sem dispersar estudo.'
      ];
      if (eloNote) verdictBullets.push(eloNote);

      chatState.memory.lastMentionedIds = combined.map(function (o) { return o.id; });
      chatState.memory.lastRecommendedIds = recIds;
      chatState.memory.lastTopic = 'repertoire_black_d4';
      chatState.memory.lastAskedSide = 'b';

      return {
        badge: 'Análise de Repertório',
        headline: hasCaro && hasLondon
          ? 'Seu repertório (Londres + Caro-Kann) precisa de 1 defesa contra 1.d4 / 1.c4'
          : 'O que falta no seu leque de Pretas para vencer mais',
        paragraphs: currentSummary,
        cards: cards,
        bullets: verdictBullets,
        actions: actions
      };
    }

    // CENÁRIO 2: Falta defesa de Pretas contra 1.e4!
    if ((asksBlack || !asksWhite) && blackE4.length === 0) {
      var cardsE4 = [
        {
          rank: '1ª Opção • Sólida, estrutural e prática',
          title: 'Defesa Caro-Kann',
          moves: '1. e4 c6 2. d4 d5',
          tone: 'gold',
          text: 'Estrutura firme, bispo livre em `f5` e pouquíssimas armadilhas mortais contra `1.e4`.'
        },
        {
          rank: '2ª Opção • Maior taxa de vitória desequilibrando',
          title: 'Defesa Siciliana',
          moves: '1. e4 c5 2. Cf3 d6 3. d4 cxd4',
          tone: 'blue',
          text: 'Ideal se você gosta de posições assimétricas e contra-ataque forte na coluna `c`.'
        },
        {
          rank: '3ª Opção • Simples e direta',
          title: 'Defesa Escandinava',
          moves: '1. e4 d5 2. exd5 Dxd5 3. Cc3 Da5',
          tone: 'green',
          text: 'Corta 90% da teoria de `1.e4` logo no lance 1 e leva a estruturas parecidas com a Caro-Kann.'
        }
      ];
      chatState.memory.lastRecommendedIds = ['caro-kann', 'sicilian-defense', 'scandinavian-defense'];
      chatState.memory.lastTopic = 'repertoire_black_e4';
      return {
        badge: 'Análise de Repertório',
        headline: 'Você já tem defesa contra 1.d4 — agora feche o buraco contra 1.e4',
        paragraphs: [
          'Cerca de metade das suas partidas de Pretas começam com `1.e4`. Escolher uma defesa fixa contra `1.e4` fecha 100% do seu repertório de Pretas!'
        ],
        cards: cardsE4,
        bullets: eloNote ? [eloNote] : ['Combine sua defesa de `1.d4` com **Caro-Kann** (para solidez) ou **Siciliana** (para máxima agressividade).'],
        actions: [
          { type: 'open-opening', id: 'caro-kann', label: 'Estudar Caro-Kann' },
          { type: 'open-opening', id: 'sicilian-defense', label: 'Estudar Siciliana' },
          { type: 'open-opening', id: 'scandinavian-defense', label: 'Estudar Escandinava' }
        ]
      };
    }

    // CENÁRIO 3: Quer expandir ou escolher abertura de BRANCAS!
    if (asksWhite || (blackE4.length > 0 && blackD4.length > 0 && whiteOps.length === 0)) {
      var cardsW = [
        {
          rank: '1ª Opção • Esquema universal e direto',
          title: 'Sistema de Londres',
          moves: '1. d4 d5 2. Bf4 Cf6 3. e3',
          tone: 'gold',
          text: 'Fácil de dominar, sólido contra qualquer resposta das Pretas e cheio de ataques práticos com `Ce5` e `Df3`.'
        },
        {
          rank: '2ª Opção • Mais pressão central e vitórias em 1.d4',
          title: 'Gambito da Dama',
          moves: '1. d4 d5 2. c4',
          tone: 'blue',
          text: 'A evolução natural de quem já joga `1.d4` (ou Londres) e quer punir passividade das Pretas desde o lance 2.'
        },
        {
          rank: '3ª Opção • Clássica de ataque rápido com 1.e4',
          title: 'Abertura Italiana',
          moves: '1. e4 e5 2. Cf3 Cc6 3. Bc4',
          tone: 'green',
          text: 'Se quiser variar para `1.e4`, a Italiana desenvolve rápido, mira `f7` e oferece ótimas chances táticas.'
        }
      ];
      chatState.memory.lastRecommendedIds = ['london-system', 'queens-gambit', 'italian-game'];
      chatState.memory.lastTopic = 'repertoire_white';
      return {
        badge: 'Repertório de Brancas',
        headline: 'Melhores escolhas de Brancas para aumentar sua taxa de vitória',
        paragraphs: [
          'De Brancas você decide o primeiro lance — então o segredo é dominar **uma arma principal** (e conhecer as respostas contra as 3 defesas mais comuns).'
        ],
        cards: cardsW,
        bullets: [
          'Se você já joga o **Sistema de Londres** e quer mais agressividade com `1.d4`, migrar ou alternar com o **Gambito da Dama** (`2.c4`) aumenta muito a pressão sobre o centro adversário.',
          'Se preferir partidas mais abertas e táticas, a **Italiana** é o melhor ponto de entrada em `1.e4`.'
        ],
        actions: [
          { type: 'open-opening', id: 'london-system', label: 'Estudar Londres' },
          { type: 'open-opening', id: 'queens-gambit', label: 'Estudar Gambito da Dama' },
          { type: 'open-opening', id: 'italian-game', label: 'Estudar Italiana' }
        ]
      };
    }

    // CENÁRIO 4: Usuário JÁ tem cobertura completa (Brancas + Pretas vs e4 + Pretas vs d4)!
    return {
      badge: 'Repertório Completo',
      headline: 'Seu leque já cobre as 3 frentes principais!',
      paragraphs: [
        'Você já tem cobertura de **Brancas** (' + whiteOps.map(function (o) { return o.shortName; }).join(', ') + '), **Pretas contra `1.e4`** (' + blackE4.map(function (o) { return o.shortName; }).join(', ') + ') e **Pretas contra `1.d4`** (' + blackD4.map(function (o) { return o.shortName; }).join(', ') + ').'
      ],
      bullets: [
        'Nesse estágio, **aprofundar suas variações** (ex.: Variante do Avanço na Caro-Kann e contra-golpe `...c5` contra `1.d4`) dá muito mais Elo do que adicionar uma 4ª ou 5ª abertura.',
        'Use a aba **Contra** dentro das aberturas para treinar exatamente as respostas mais chatas que seus adversários jogam contra você.'
      ],
      actions: [
        { type: 'open-opening', id: blackE4[0].siteId || 'caro-kann', label: 'Aprofundar ' + blackE4[0].shortName },
        { type: 'open-puzzles', label: 'Treinar Puzzles Realistas' }
      ]
    };
  }

  function buildBoardPositionAnswer(ctx) {
    if (!ctx.fen || !ctx.engine) {
      return {
        badge: 'Análise do Tabuleiro',
        headline: 'Abra uma posição no tabuleiro para analisar',
        paragraphs: ['Ainda não há lances no tabuleiro. Selecione uma abertura ou abra uma partida no Histórico e volte aqui para perguntar sobre qualquer posição!'],
        actions: [{ type: 'open-opening', id: 'caro-kann', label: 'Ir para Aberturas' }]
      };
    }

    var evalCp = ctx.engine.evaluatePosition(ctx.fen);
    var analysis = ctx.engine.analyzePosition(ctx.fen, ctx.selectedOpeningId);
    var turnLabel = ctx.turn === 'b' ? 'Pretas' : 'Brancas';
    var scoreVal = (evalCp / 100).toFixed(1);
    if (evalCp > 0) scoreVal = '+' + scoreVal;

    var statusText = 'Posição equilibrada (`' + scoreVal + '`).';
    if (evalCp >= 150) statusText = 'As **Brancas têm vantagem clara** (`' + scoreVal + '`).';
    else if (evalCp >= 55) statusText = 'As **Brancas têm leve vantagem** (`' + scoreVal + '`).';
    else if (evalCp <= -150) statusText = 'As **Pretas têm vantagem clara** (`' + scoreVal + '`).';
    else if (evalCp <= -55) statusText = 'As **Pretas têm leve vantagem** (`' + scoreVal + '`).';

    var cards = [];
    var sugs = (analysis && analysis.suggestions) ? analysis.suggestions.slice(0, 3) : [];
    var tierLabel = { best: 'Melhor jogada (Dourado)', good: 'Jogada ótima (Azul)', acceptable: 'Aceitável (Verde)' };
    var tierTone = { best: 'gold', good: 'blue', acceptable: 'green' };

    for (var i = 0; i < sugs.length; i++) {
      var s = sugs[i];
      cards.push({
        rank: tierLabel[s.tier] || 'Candidata',
        title: s.sanPT + ' (' + s.from + ' → ' + s.to + ')',
        moves: '',
        tone: tierTone[s.tier] || 'blue',
        text: s.reason || 'Desenvolve com atividade mantendo segurança do rei.'
      });
    }

    var sourceNote = analysis && analysis.inTheory && analysis.opening
      ? 'A posição ainda está **dentro da teoria** de **' + analysis.opening.name + '**.'
      : 'Posição **fora do livro teórico** — sugestões calculadas ao vivo pelo motor 0x88.';

    return {
      badge: 'Tabuleiro ao Vivo • Vez das ' + turnLabel,
      headline: 'Avaliação da posição atual (' + scoreVal + ')',
      paragraphs: [statusText + ' ' + sourceNote],
      cards: cards,
      bullets: [
        'Sempre antes de jogar, verifique o **Checklist CCA**: Cheques, Capturas e Ameaças do adversário.',
        'Você pode voltar ao tabuleiro para ver essas mesmas setas desenhadas em dourado, azul e verde.'
      ],
      actions: [{ type: 'goto-board', label: 'Voltar ao Tabuleiro' }]
    };
  }

  function buildProfileDiagnosisAnswer(ctx) {
    var rep = ctx.profileReport;
    var activeUser = (global.ChessComSync && typeof global.ChessComSync.getUsername === 'function')
      ? global.ChessComSync.getUsername()
      : 'miguelmendessi';
    if (!rep || !rep.totalGames) {
      return {
        badge: 'Seu Perfil Chess.com',
        headline: 'Sincronize suas partidas do Chess.com primeiro',
        paragraphs: [
          'Ainda não encontrei partidas sincronizadas em memória. Clique em **Atualizar** no seu perfil no topo da página ou abra a aba **Histórico** para puxar seus últimos 25 jogos de **' + activeUser + '**.'
        ],
        actions: [
          { type: 'open-profile', label: 'Abrir Central do Perfil' },
          { type: 'open-games', label: 'Ir para Histórico' }
        ]
      };
    }

    var topOp = rep.openings && rep.openings.length ? rep.openings[0] : null;
    var worstOp = null;
    if (rep.openings && rep.openings.length > 1) {
      var sortedW = rep.openings.filter(function (o) { return o.games >= 2; }).sort(function (a, b) { return a.winRate - b.winRate; });
      if (sortedW.length) worstOp = sortedW[0];
    }

    var paras = [
      'Analisei seus últimos **' + rep.totalGames + ' jogos** no Chess.com (**' + rep.wins + 'V / ' + rep.draws + 'E / ' + rep.losses + 'D** — aproveitamento de **' + rep.winRate + '%**).' +
      (ctx.primaryElo ? ' Seu Elo atual principal é **' + ctx.primaryElo + '**.' : '')
    ];

    var cards = [];
    if (rep.whiteStats && rep.blackStats) {
      cards.push({
        rank: 'Desempenho por Cor',
        title: 'Brancas: ' + rep.whiteStats.winRate + '% vitórias  |  Pretas: ' + rep.blackStats.winRate + '% vitórias',
        moves: rep.whiteStats.games + ' jogos de Brancas • ' + rep.blackStats.games + ' jogos de Pretas',
        tone: rep.blackStats.winRate < rep.whiteStats.winRate ? 'blue' : 'gold',
        text: rep.blackStats.winRate + 6 < rep.whiteStats.winRate
          ? 'Você pontua melhor de Brancas do que de Pretas — reforçar seu repertório de Pretas (especialmente contra `1.d4`) traz ganho rápido de Elo.'
          : (rep.whiteStats.winRate + 6 < rep.blackStats.winRate
              ? 'Você está pontuando melhor de Pretas! Vale refinar seus planos de meio-jogo de Brancas.'
              : 'Seu desempenho está bem equilibrado entre Brancas e Pretas.')
      });
    }

    if (topOp) {
      cards.push({
        rank: 'Abertura mais jogada nos últimos 25 jogos',
        title: topOp.name + ' (' + topOp.games + ' jogos • ' + topOp.winRate + '% vitórias)',
        moves: topOp.wins + 'V / ' + topOp.draws + 'E / ' + topOp.losses + 'D',
        tone: topOp.winRate >= 50 ? 'green' : 'gold',
        text: worstOp && worstOp.name !== topOp.name
          ? 'Atenção também à **' + worstOp.name + '** (' + worstOp.winRate + '% em ' + worstOp.games + ' jogos), onde você mais perdeu pontos recentemente.'
          : 'Revisar 2 ou 3 derrotas nessa abertura vai eliminar os mesmos padrões repetidos.'
      });
    }

    if (rep.closestGm) {
      cards.push({
        rank: 'Afinidade de Estilo com Grande Mestre',
        title: rep.closestGm.name + ' (' + rep.closestGm.similarity + '% de afinidade)',
        moves: rep.closestGm.archetype,
        tone: 'blue',
        text: rep.closestGm.styleSummary
      });
    }

    var bullets = [];
    if (rep.fundamentals && Array.isArray(rep.fundamentals.items)) {
      var leaks = rep.fundamentals.items.slice().sort(function (a, b) { return a.userScore - b.userScore; }).slice(0, 2);
      for (var i = 0; i < leaks.length; i++) {
        bullets.push('**Ponto prioritário (' + leaks[i].label + ' — ' + leaks[i].userScore + '%):** ' + leaks[i].advice);
      }
    }
    if (!bullets.length) {
      bullets.push('Faça a **Revisão de Partida** das suas últimas 3 derrotas e filtre pela categoria **Graves** para ver qual erro mais se repete.');
    }

    return {
      badge: 'Raio-X dos Seus 25 Jogos',
      headline: 'Diagnóstico ao vivo do perfil ' + activeUser,
      paragraphs: paras,
      cards: cards,
      bullets: bullets,
      actions: [
        { type: 'open-profile', label: 'Abrir Relatório Completo' },
        { type: 'open-games', label: 'Revisar Última Derrota' },
        { type: 'open-puzzles', label: 'Blindagem Tática (Puzzles)' }
      ]
    };
  }

  function buildComparisonAnswer(ops, ctx) {
    var a = ops[0];
    var b = ops[1];
    var siteA = getSiteOpening(a.siteId);
    var siteB = getSiteOpening(b.siteId);

    var cards = ops.slice(0, 3).map(function (op, idx) {
      var sOp = getSiteOpening(op.siteId);
      var wdlText = sOp && sOp.studyBasis && sOp.studyBasis.winDrawLoss
        ? 'Masters: ' + sOp.studyBasis.winDrawLoss.w + '% B / ' + sOp.studyBasis.winDrawLoss.d + '% E / ' + sOp.studyBasis.winDrawLoss.b + '% P'
        : 'ECO ' + op.eco;
      var gms = sOp && sOp.studyBasis && sOp.studyBasis.notablePlayers
        ? 'GMs: ' + sOp.studyBasis.notablePlayers.slice(0, 3).join(', ')
        : '';
      return {
        rank: (op.side === 'w' ? 'Brancas' : 'Pretas') + ' • ' + wdlText,
        title: op.name,
        moves: op.keyMoves,
        tone: idx === 0 ? 'gold' : (idx === 1 ? 'blue' : 'green'),
        text: op.whyWin + (gms ? ' (' + gms + ')' : '')
      };
    });

    var verdict = [];
    if (a.slot !== b.slot && a.side === b.side) {
      verdict.push('**Detalhe importante:** **' + a.shortName + '** e **' + b.shortName + '** não concorrem entre si! Uma responde a `1.e4` e a outra a `1.d4` — você pode (e deve!) usar **as duas juntas** no mesmo repertório.');
    } else {
      verdict.push('Escolha **' + a.shortName + '** se prefere estilo **' + translateStyle(a.style) + '** (`' + a.keyMoves + '`).');
      verdict.push('Escolha **' + b.shortName + '** se prefere estilo **' + translateStyle(b.style) + '** (`' + b.keyMoves + '`).');
    }
    if (siteA && siteB && siteA.studyBasis && siteB.studyBasis) {
      var bWinA = a.side === 'b' ? siteA.studyBasis.winDrawLoss.b : siteA.studyBasis.winDrawLoss.w;
      var bWinB = b.side === 'b' ? siteB.studyBasis.winDrawLoss.b : siteB.studyBasis.winDrawLoss.w;
      if (bWinA !== bWinB) {
        var higher = bWinA > bWinB ? a : b;
        verdict.push('Em taxa pura de vitória nos bancos Masters, **' + higher.shortName + '** leva leve vantagem (' + Math.max(bWinA, bWinB) + '% vs ' + Math.min(bWinA, bWinB) + '%), embora até ~1500 Elo o fator decisivo seja conhecer melhor os planos do meio-jogo.');
      }
    }

    var actions = [];
    ops.slice(0, 3).forEach(function (op) {
      if (op.siteId) actions.push({ type: 'open-opening', id: op.siteId, label: 'Estudar ' + op.shortName });
    });

    chatState.memory.lastMentionedIds = ops.map(function (o) { return o.id; });
    chatState.memory.lastTopic = 'compare';

    return {
      badge: 'Comparativo Técnico',
      headline: ops.slice(0, 3).map(function (o) { return o.shortName; }).join(' vs '),
      paragraphs: ['Veja lado a lado o perfil prático, os lances-chave e o potencial de vitória de cada uma:'],
      cards: cards,
      bullets: verdict,
      actions: actions
    };
  }

  function translateStyle(st) {
    var map = {
      solid: 'sólido e estrutural',
      positional: 'posicional e de controle',
      sharp: 'agressivo e de contra-ataque',
      system: 'de esquema fixo e planos automáticos',
      classical: 'clássico e central',
      direct: 'direto e com pouca teoria'
    };
    return map[st] || 'equilibrado';
  }

  function buildCounterOpeningAnswer(mentioned, normText, ctx) {
    // 1. Armadilhas clássicas de clube (Mate Pastor / Dama cedo / Fegatello)
    if (/(mate pastor|pastorzinho|scholar|dama cedo|dh5|df3|wayward)/.test(normText)) {
      return {
        badge: 'Anti-Armadilha',
        headline: 'Como punir o Mate Pastor / Dama saindo cedo (`2.Dh5` ou `2.Bc4`)',
        paragraphs: [
          'Quem tenta Mate Pastor perde vários tempos movendo a Dama enquanto você desenvolve todo o seu exército com ganho de tempo!'
        ],
        cards: [
          {
            rank: 'Contra 1.e4 e5 2.Dh5',
            title: 'Defenda e5 primeiro, expulse a Dama depois!',
            moves: '2... Cc6! 3. Bc4 g6! 4. Df3 Cf6!',
            tone: 'gold',
            text: '**Nunca jogue `2...g6?` antes de defender `e5`** (senão leva `3.Dxe5+` perdendo a torre em h8!). Primeiro `2...Cc6!`, depois `3...g6!` e `4...Cf6!` — suas peças saem voando e a Dama branca vira alvo.'
          },
          {
            rank: 'Se você joga Caro-Kann (1.e4 c6)',
            title: 'O Mate Pastor simplesmente não funciona!',
            moves: '1. e4 c6 2. Dh5 Cf6! ou 2. Bc4 d5!',
            tone: 'green',
            text: 'Na Caro-Kann, `2...d5!` já ataca o bispo de c4 imediatamente ganhando o centro e anulando qualquer ataque em f7.'
          }
        ],
        bullets: [
          'Sempre proteja `e5` antes de atacar a Dama em `h5`.',
          'Depois de `4...Cf6`, faça o roque rápido (`...Bg7`, `...O-O`) e jogue `...Cd4!` atacando `c2` e a Dama ao mesmo tempo.'
        ],
        actions: [{ type: 'open-puzzles', label: 'Treinar Defesa contra Armadilhas' }]
      };
    }

    // 2. Contra Sistema de Londres jogando de Pretas
    if (mentioned.some(function (o) { return o.id === 'london-system'; }) || /contra.*londres/.test(normText)) {
      var londonMatchups = global.OPENING_MATCHUPS && global.OPENING_MATCHUPS['london-system'];
      var cards = [
        {
          rank: 'Arma nº 1 • Melhor resposta prática de Pretas',
          title: 'Golpe imediato com `...c5!` e `...Db6` (ataca b2 e d4)',
          moves: '1. d4 d5 2. Bf4 Cf6 3. e3 c5! 4. c3 Cc6 5. Cd2 Db6',
          tone: 'gold',
          text: 'Como o bispo branco saiu de `c1`, o peão de **b2 ficou sem defesa**! Atacar o centro com `...c5!` e colocar a Dama em `b6` obriga as Brancas a saírem do piloto automático e cria forte pressão.'
        },
        {
          rank: 'Arma nº 2 • Se você joga Índia do Rei',
          title: 'Fianqueto `...g6 + ...Bg7 + ...d6` e ruptura `...e5!`',
          moves: '1. d4 Cf6 2. Bf4 g6 3. e3 Bg7 4. Cf3 O-O 5. h3 d6 6. Be2 Cbd7',
          tone: 'blue',
          text: 'Bloqueia o bispo de f4, neutraliza `Ce5` e golpeia o centro branco com `...c5` ou `...e5!`, lutando por vitória ativa.'
        },
        {
          rank: 'Arma nº 3 • Se você joga Eslava / Caro-Kann',
          title: 'Troca do bispo bom com `...Bd6` (ou `...Bf5`)',
          moves: '1. d4 d5 2. Bf4 Cf6 3. e3 e6 4. Cf3 Bd6! 5. Bg3 O-O',
          tone: 'green',
          text: 'Oferecer a troca do famoso bispo de f4 com `...Bd6` ou `...c5` esvazia o ataque branco na ala do rei.'
        }
      ];
      return {
        badge: 'Anti-Londres (Jogando de Pretas)',
        headline: 'Como enfrentar e vencer o Sistema de Londres de Pretas',
        paragraphs: [
          londonMatchups ? londonMatchups.bestCounterSummary : 'O segredo contra o Sistema de Londres é não jogar passivo: ataque a base central `d4` com `...c5!` e explore a fraqueza de `b2` deixada pelo bispo de c1.'
        ],
        cards: cards,
        bullets: [
          'Evite jogar `...e6` cedo sem plano se prender seu bispo de `c8` — priorize `...c5!` ou `...Bf5` primeiro.',
          'Se as Brancas deixarem o bispo em `f4` e você jogar `...Bd6`, após `Bxd6 cxd6` sua estrutura reforça o centro para empurrar `...e5!`.'
        ],
        actions: [
          { type: 'open-matchups', id: 'london-system', label: 'Ver Todas as Armas vs Londres' },
          { type: 'open-opening', id: 'kings-indian', label: 'Estudar Índia do Rei' }
        ]
      };
    }

    // 3. Contra abertura específica do site (usa OPENING_MATCHUPS ao vivo!)
    if (mentioned.length > 0 && mentioned[0].siteId && global.OPENING_MATCHUPS && global.OPENING_MATCHUPS[mentioned[0].siteId]) {
      var op = mentioned[0];
      var mData = global.OPENING_MATCHUPS[op.siteId];
      var topWeapons = (mData.weapons || []).slice(0, 3);
      var wCards = topWeapons.map(function (w, idx) {
        return {
          rank: (w.badge || 'Linha') + ' • Winrate: ' + w.wdl.w + '% B / ' + w.wdl.d + '% E / ' + w.wdl.b + '% P (' + w.evalTag + ')',
          title: w.name,
          moves: w.movesSan,
          tone: idx === 0 ? 'gold' : (idx === 1 ? 'blue' : 'green'),
          text: '**Ideia:** ' + w.opponentIdea + ' **Como responder:** ' + w.yourCounter
        };
      });

      chatState.memory.lastMentionedIds = [op.id];
      chatState.memory.lastTopic = 'counter_' + op.id;

      return {
        badge: 'Contra-Aberturas & Winrates Masters',
        headline: mData.headline,
        paragraphs: [mData.bestCounterSummary],
        cards: wCards,
        bullets: ['Você pode testar cada uma dessas linhas direto no tabuleiro clicando no botão abaixo.'],
        actions: [
          { type: 'open-matchups', id: op.siteId, label: 'Abrir Tabela de Winrate (' + op.shortName + ')' },
          { type: 'open-opening', id: op.siteId, label: 'Treinar ' + op.shortName }
        ]
      };
    }

    // 4. Contra 1.d4 genérico
    if (/(1\.?\s*d4|contra\s+d4\b|peao da dama|peao de d4)/.test(normText)) {
      return buildRepertoireGapAnswer([getOpeningById('caro-kann')], 'de pretas contra 1.d4 vencer', ctx || getLiveContext());
    }

    // 4.5. Contra 1.e4 genérico
    if (/(1\.?\s*e4|contra\s+e4\b|peao do rei|peao de e4)/.test(normText)) {
      return buildRepertoireGapAnswer([getOpeningById('kings-indian')], 'de pretas contra 1.e4', ctx || getLiveContext());
    }

    // 5. Contra 1.c4 (Inglesa) ou 1.Cf3 (Réti)
    if (/(1\.?\s*c4|contra\s+c4\b|1\.?\s*cf3|1\.?\s*nf3|reti|flanco)/.test(normText)) {
      return {
        badge: 'Contra Aberturas de Flanco (`1.c4` / `1.Cf3`)',
        headline: 'Como responder a `1.c4` (Inglesa) e `1.Cf3` (Réti) sem estudar teoria extra',
        paragraphs: [
          'Você **não precisa** decorar uma abertura separada contra `1.c4` e `1.Cf3`! Basta reaproveitar o seu esquema de Pretas:'
        ],
        cards: [
          {
            rank: 'Se você joga Caro-Kann / Eslava',
            title: 'Responda com `1...c6` + `2...d5`!',
            moves: '1. c4 c6 2. d4 d5 (transpõe para Eslava) ou 1. c4 e5',
            tone: 'gold',
            text: 'Simples, sólido e sem surpresas: você cai na mesma família estrutural que já domina.'
          },
          {
            rank: 'Se você joga Índia do Rei',
            title: 'Responda com `1...Cf6`, `2...g6`, `3...Bg7`, `4...O-O`!',
            moves: '1. c4 Cf6 2. Cc3 g6 3. g3 Bg7 4. Bg2 O-O 5. Cf3 d6',
            tone: 'blue',
            text: 'Monta exatamente o mesmo fianqueto e contra-ataca no centro com `...e5` ou `...c5`.'
          }
        ],
        actions: [
          { type: 'open-opening', id: 'kings-indian', label: 'Estudar Índia do Rei' },
          { type: 'open-opening', id: 'english-opening', label: 'Ver planos da Inglesa' }
        ]
      };
    }

    return null;
  }

  function buildSingleOpeningGuide(op) {
    var sOp = getSiteOpening(op.siteId);
    var mData = op.siteId && global.OPENING_MATCHUPS ? global.OPENING_MATCHUPS[op.siteId] : null;

    var paras = [];
    if (sOp && sOp.summary) paras.push(sOp.summary);
    else paras.push(op.whyWin);

    var cards = [
      {
        rank: (op.side === 'w' ? 'Abertura de Brancas' : 'Defesa de Pretas') + ' • ECO ' + op.eco,
        title: 'Sequência base: ' + op.shortName,
        moves: op.keyMoves,
        tone: 'gold',
        text: (sOp && sOp.studyBasis && sOp.studyBasis.whyItsReal) ? sOp.studyBasis.whyItsReal : op.whyWin
      }
    ];

    if (sOp && sOp.studyBasis && sOp.studyBasis.mainPlans) {
      cards.push({
        rank: 'Planos Reais de Meio-Jogo',
        title: 'O que cada lado busca após a abertura',
        moves: '',
        tone: 'blue',
        text: '**Brancas:** ' + sOp.studyBasis.mainPlans.w + ' **Pretas:** ' + sOp.studyBasis.mainPlans.b
      });
    }

    if (mData && mData.weapons && mData.weapons.length) {
      var bestThreat = mData.weapons[0];
      cards.push({
        rank: 'Principal resposta do adversário (' + bestThreat.freqPct + '% freq.)',
        title: bestThreat.name,
        moves: bestThreat.movesSan,
        tone: 'green',
        text: '**Como reagir:** ' + bestThreat.yourCounter
      });
    }

    var bullets = [];
    if (sOp && sOp.studyBasis) {
      if (sOp.studyBasis.winDrawLoss) {
        var wdl = sOp.studyBasis.winDrawLoss;
        bullets.push('**Estatística Masters:** ' + wdl.w + '% vitórias Brancas • ' + wdl.d + '% empates • ' + wdl.b + '% vitórias Pretas.');
      }
      if (sOp.studyBasis.notablePlayers) {
        bullets.push('**Grandes Mestres referência:** ' + sOp.studyBasis.notablePlayers.join(', ') + '.');
      }
    }

    var actions = [];
    if (op.siteId) {
      actions.push({ type: 'open-opening', id: op.siteId, label: 'Estudar ' + op.shortName + ' no Tabuleiro' });
      actions.push({ type: 'open-matchups', id: op.siteId, label: 'Ver Contra-Aberturas & Winrate' });
    }

    chatState.memory.lastMentionedIds = [op.id];
    chatState.memory.lastTopic = 'opening_' + op.id;

    return {
      badge: 'Guia da Abertura',
      headline: op.name + ' (' + op.eco + ')',
      paragraphs: paras,
      cards: cards,
      bullets: bullets,
      actions: actions
    };
  }

  function buildEloRoadmapAnswer(normText, ctx) {
    var eloMatch = normText.match(/\b(400|500|600|700|800|900|1000|1100|1200|1300|1400|1500|1600|1700|1800|1900|2000)\b/);
    var refElo = eloMatch ? parseInt(eloMatch[1], 10) : (ctx.primaryElo || 650);

    var band, levelId, pillars, targetElo;
    if (refElo < 850) {
      band = '400 – 850 Elo';
      targetElo = '1000 Elo';
      levelId = 'level-1';
      pillars = [
        { rank: 'Prioridade 1 (60% do ganho)', title: 'Zerar entregas de peça em 1 lance', moves: 'Regra: antes de soltar, cheque onde o rival pode capturar', tone: 'gold', text: 'Nessa faixa, 8 em cada 10 partidas são decididas por peças soltas ou garfos simples. 10 minutos por dia de Puzzles Realistas valem +200 Elo.' },
        { rank: 'Prioridade 2 (25% do ganho)', title: '3 Regras da Abertura + Repertório enxuto (3 linhas)', moves: 'Centro + Cavalos/Bispos + Roque até o lance 8', tone: 'blue', text: 'Use sempre o mesmo trio (ex.: Londres de Brancas, Caro-Kann vs `1.e4` e Eslava ou Índia do Rei vs `1.d4`). Nunca mova a mesma peça 3x sem rocar.' },
        { rank: 'Prioridade 3 (15% do ganho)', title: 'Mates básicos e finais de Rei + Peão', moves: 'Mate de Dama + Torre, Mate de Dama + Rei, Regra do Quadrado', tone: 'green', text: 'Converter uma vantagem material de +3 ou +5 sem afogar o rei adversário garante vitórias limpas.' }
      ];
    } else if (refElo < 1250) {
      band = '850 – 1250 Elo';
      targetElo = '1400 Elo';
      levelId = 'level-2';
      pillars = [
        { rank: 'Prioridade 1', title: 'Tática de 2 a 3 lances (Garfo, Cravada, Descoberto)', moves: 'Checklist CCA: Cheques → Capturas → Ameaças', tone: 'gold', text: 'Treine reconhecer peças indefesas ("peças soltas caem") para castigar erros dos adversários imediatamente.' },
        { rank: 'Prioridade 2', title: 'Atividade de Torres e Cavalos no Centro', moves: 'Colunas abertas + 7ª fileira + evitar cavalo na lateral', tone: 'blue', text: 'Depois do roque, conecte as torres e leve-as para colunas centrais ou abertas.' },
        { rank: 'Prioridade 3', title: 'Rever cada derrota focando no Ponto de Virada', moves: 'Histórico → Revisar → filtrar Graves e Mates Perdidos', tone: 'green', text: 'Revise 1 partida rápida (10+0) por dia no módulo de Revisão — corrigir 1 hábito recorrente sobe seu Elo muito rápido.' }
      ];
    } else {
      band = '1250+ Elo';
      targetElo = (refElo + 250) + ' Elo';
      levelId = refElo >= 1550 ? 'level-5' : 'level-4';
      pillars = [
        { rank: 'Prioridade 1', title: 'Planos por Estrutura de Peões & Rupturas', moves: 'Cadeias de peões, casas fracas e ataque de minoria', tone: 'gold', text: 'Aprenda os planos típicos da sua abertura (ex.: ruptura `...c5` na Caro-Kann e `...e5`/`...f5` na Índia do Rei).' },
        { rank: 'Prioridade 2', title: 'Cálculo de variantes forçadas & Profilaxia', moves: 'Pergunte sempre: "O que meu adversário quer fazer?"', tone: 'blue', text: 'Antecipar o plano do adversário antes de executar o seu é o que separa jogadores de 1300 dos de 1700+.' },
        { rank: 'Prioridade 3', title: 'Finais técnicos de Torres e Peças Menores', moves: 'Lucena, Philidor, Rei ativo, Torre atrás do peão passado', tone: 'green', text: 'Transforme posições iguais em vitórias técnicas no final.' }
      ];
    }

    return {
      badge: 'Plano de Evolução • Faixa ' + band,
      headline: 'Roteiro prático para sair dos ' + refElo + ' rumo aos ' + targetElo,
      paragraphs: [
        'Jogue preferencialmente partidas **Rápidas (10+0 ou 15+10)** para dar tempo real de cálculo, e divida seu estudo nestes 3 pilares:'
      ],
      cards: pillars,
      bullets: [
        'Rotina realista (25 min/dia): **10 min Puzzles Realistas** + **1 partida Rápida 10+0** + **5 min revisando os Graves/Erros** aqui no site.'
      ],
      actions: [
        { type: 'open-course', levelId: levelId, label: 'Abrir Lições do meu Nível' },
        { type: 'open-puzzles', label: 'Fazer Puzzles Realistas' },
        { type: 'open-profile', label: 'Ver Meu Plano no Perfil' }
      ]
    };
  }

  function buildTacticsAndBlunderAnswer() {
    return {
      badge: 'Blindagem Tática Anti-Erro Grave',
      headline: 'Como parar de pendurar peças e cometer erros graves (blunders)',
      paragraphs: [
        'Quase todo erro grave acontece por jogar no **impulso** sem olhar o que o adversário ameaçou no último lance ou o que sua peça deixou de defender.'
      ],
      cards: [
        {
          rank: 'Hábito 1 • Antes de pensar no seu ataque',
          title: 'Pergunta de 3 segundos: "O que o lance dele acabou de atacar?"',
          moves: 'Ameaça direta • Peça indefesa • Descoberto • Mate',
          tone: 'gold',
          text: 'Todo lance do adversário abre uma diagonal, libera uma peça ou ataca algo. Nunca jogue o seu plano antes de responder a essa pergunta.'
        },
        {
          rank: 'Hábito 2 • Checklist CCA',
          title: 'Calcule sempre: Cheques → Capturas → Ameaças',
          moves: '1º Cheques  •  2º Capturas  •  3º Ameaças diretas',
          tone: 'blue',
          text: 'Use o CCA primeiro para os seus lances (encontra golpes e mates perdidos!) e depois para as **respostas do adversário** ao lance que você quer fazer.'
        },
        {
          rank: 'Hábito 3 • Checagem da casa de destino',
          title: 'A casa para onde vou está segura? E o que deixei desprotegido?',
          moves: 'Conte atacantes vs defensores antes de soltar',
          tone: 'green',
          text: 'Muita capivarada nasce de mover uma peça que era a **única defensora** de outra peça ou da casa de mate na 1ª fileira.'
        }
      ],
      bullets: [
        'Na aba **Histórico → Revisar**, clique no chip **Graves** e use o botão **"Tentar acertar este lance no tabuleiro"** para treinar seu cérebro a corrigir o erro real.'
      ],
      actions: [
        { type: 'open-puzzles', label: 'Treinar Puzzles de Blindagem' },
        { type: 'open-games', label: 'Revisar Meus Erros Graves' }
      ]
    };
  }

  function buildEndgameAnswer() {
    return {
      badge: 'Fundamentos de Finais',
      headline: 'As 5 regras de ouro que vencem a maioria dos finais',
      paragraphs: ['No final de partida as regras mudam completamente: o Rei deixa de se esconder e vira uma peça de combate!'],
      cards: [
        {
          rank: 'Regra 1', title: 'Ative seu Rei imediatamente para o centro',
          moves: 'No final, o Rei vale ~4 pontos de força', tone: 'gold',
          text: 'Assim que as Damas saem do tabuleiro, traga seu Rei para `e3/d3` ou `e6/d6` para capturar peões e escoltar seu peão passado.'
        },
        {
          rank: 'Regra 2', title: 'Torre sempre ATRÁS do peão passado',
          moves: 'Tanto atrás do seu peão quanto atrás do peão inimigo', tone: 'blue',
          text: 'Uma torre atrás do peão passado ganha mais alcance a cada avanço; na frente, ela fica passiva e presa.'
        },
        {
          rank: 'Regra 3', title: 'Oposição e Regra do Quadrado em finais de peões',
          moves: 'Rei à frente do seu peão = vitória quase garantida', tone: 'green',
          text: 'Sempre coloque seu Rei **na frente** do peão que quer promover e busque deixar o Rei adversário na fila oposta tendo que ceder passagem.'
        }
      ],
      bullets: [
        'Crie um **peão passado afastado** para distrair o Rei adversário enquanto seu Rei invade o outro lado.',
        'Quando estiver com vantagem material grande (ex.: Dama vs Rei), confira sempre se o Rei adversário ainda tem uma casa legal antes de mover — evite o **afogamento**!'
      ],
      actions: [{ type: 'open-course', levelId: 'level-3', label: 'Abrir Lições de Finais' }]
    };
  }

  function buildMiddlegameAnswer() {
    return {
      badge: 'Estratégia & Meio-Jogo',
      headline: 'Como encontrar um plano sólido no meio-jogo (sem ficar perdido)',
      paragraphs: ['Quando a abertura acaba e você não vê uma tática imediata, use este método em 3 passos que Grandes Mestres aplicam em toda partida:'],
      cards: [
        {
          rank: 'Passo 1 • Melhore sua pior peça',
          title: 'Encontre qual peça sua está "dormindo" e ative-a',
          moves: 'Torre em a1/a8 → coluna aberta • Cavalo na borda → centro', tone: 'gold',
          text: 'Um cavalo na lateral (`a/h`) controla apenas 4 casas (no centro controla 8). Torres inativas na 1ª fileira são como jogar com peça a menos.'
        },
        {
          rank: 'Passo 2 • Golpeie o centro com ruptura de peão',
          title: 'Procure a ruptura típica da sua estrutura',
          moves: 'Caro-Kann: ...c5  •  Índia do Rei: ...e5 / ...f5  •  Londres: e4 ou Ce5', tone: 'blue',
          text: 'Sem rupturas de peões, suas torres e bispos não têm linhas abertas para atacar.'
        },
        {
          rank: 'Passo 3 • Crie e ataque alvos fracos',
          title: 'Peões isolados, dobrados, atrasados ou Rei sem roque',
          moves: 'Concentre 2+ peças no mesmo alvo', tone: 'green',
          text: 'Troque peças quando estiver com vantagem material ou espaço apertado; evite trocas quando estiver atacando o Rei inimigo.'
        }
      ],
      actions: [{ type: 'open-course', levelId: 'level-2', label: 'Ver Lições de Meio-Jogo' }]
    };
  }

  function buildFollowUpAnswer(normText, ctx) {
    var mem = chatState.memory;
    var recOps = (mem.lastRecommendedIds || []).map(getOpeningById).filter(Boolean);
    var menOps = (mem.lastMentionedIds || []).map(getOpeningById).filter(Boolean);

    if (recOps.length > 0 && /(mais facil|mais simples|qual delas|qual escolher|qual comecar|por qual|maior taxa|ganhar mais|mais vitoria|lances dela|mostra)/.test(normText)) {
      if (/(mais facil|mais simples|menos teoria)/.test(normText)) {
        var easiest = recOps.find(function (o) { return o.style === 'solid' || o.style === 'system'; }) || recOps[0];
        return {
          badge: 'Escolha Direta',
          headline: 'Mais fácil de aprender hoje: ' + easiest.name,
          paragraphs: [
            'Entre as opções que conversamos, a **' + easiest.name + '** (`' + easiest.keyMoves + '`) é a mais rápida de colocar em prática sem decorar longas linhas.',
            easiest.whyWin
          ],
          actions: easiest.siteId ? [{ type: 'open-opening', id: easiest.siteId, label: 'Começar ' + easiest.shortName + ' agora' }] : [{ type: 'open-opening', id: 'kings-indian', label: 'Estudar Índia do Rei' }]
        };
      }
      if (/(maior taxa|ganhar mais|mais vitoria|vencer)/.test(normText)) {
        var sharpest = recOps.find(function (o) { return o.style === 'sharp'; }) || recOps[0];
        return {
          badge: 'Foco em Vitórias',
          headline: 'Maior potencial de vitória prática: ' + sharpest.name,
          paragraphs: [
            'Para criar desequilíbrio real e **buscar vitórias de Pretas** em vez de empatar posições simétricas, a melhor pedida da lista é a **' + sharpest.name + '** (`' + sharpest.keyMoves + '`).',
            sharpest.whyWin
          ],
          actions: sharpest.siteId ? [{ type: 'open-opening', id: sharpest.siteId, label: 'Treinar ' + sharpest.shortName }] : []
        };
      }
      return buildComparisonAnswer(recOps, ctx);
    }

    if (menOps.length > 0 && /(de brancas|com brancas)/.test(normText)) {
      return buildRepertoireGapAnswer(menOps, 'abertura de brancas', ctx);
    }

    return null;
  }

  function generateAnswer(rawQuestion) {
    var ctx = getLiveContext();
    var norm = normalizeText(rawQuestion);
    var mentioned = findMentionedOpenings(norm);

    // 1. Posição atual no tabuleiro
    if (/(posicao atual|nesse tabuleiro|neste tabuleiro|no tabuleiro agora|melhor lance agora|melhor lance aqui|o que jogar aqui|o que fazer aqui|avalie.*posicao|analise.*tabuleiro)/.test(norm)) {
      return buildBoardPositionAnswer(ctx);
    }

    // 2. Pergunta sobre perfil / últimos jogos do Chess.com
    if (/(meus jogos|minhas partidas|ultimos jogos|ultimas partidas|meu perfil|meu historico|estou perdendo|onde estou errando|meu desempenho|analise meu|analisar meu)/.test(norm)) {
      return buildProfileDiagnosisAnswer(ctx);
    }

    // 3. Repertório / "qual abertura aprender / melhorar meu leque / complementar"
    var isRepertoireIntent = /(leque|repertorio|qual abertura|quais aberturas|que abertura|aprender a jogar|preciso aprender|devo aprender|adicionar|complementar|outras aberturas da branca|outras aberturas|cobrir|falta aprender|ampliar|combinar com)/.test(norm);
    if (isRepertoireIntent) {
      return buildRepertoireGapAnswer(mentioned, norm, ctx);
    }

    // 4. Comparação explícita entre 2+ aberturas ("X vs Y", "diferença entre X e Y")
    if (mentioned.length >= 2 && /(vs|versus|diferenca|melhor entre|comparar| ou |entre a|entre o)/.test(norm)) {
      return buildComparisonAnswer(mentioned, ctx);
    }

    // 5. Contra-abertura / Como enfrentar / Como vencer X / Armadilhas
    var isCounterIntent = /(contra |enfrentar|combater|vencer a |vencer o |ganhar da |ganhar do |bater o |bater a |responder|resposta contra|punir|mate pastor|pastorzinho|dama cedo|armadilha)/.test(norm);
    if (isCounterIntent) {
      var counterAns = buildCounterOpeningAnswer(mentioned, norm, ctx);
      if (counterAns) return counterAns;
    }

    // 6. Subir de Elo / Plano de estudo
    if (/(subir.*elo|melhorar.*elo|sair dos|chegar a |plano de estudo|o que estudar|como evoluir|como melhorar no xadrez|travado|evoluir)/.test(norm)) {
      return buildEloRoadmapAnswer(norm, ctx);
    }

    // 7. Tática / Blunder / Pendurar peças / Cálculo
    if (/(blunder|erro grave|erros graves|capivarada|pendurar|pendurando|tatica|calculo|garfo|cravada|espeto|xeque mate|cheque mate|mate em)/.test(norm)) {
      return buildTacticsAndBlunderAnswer();
    }

    // 8. Finais (exige contexto explícito de final de xadrez)
    if (/(final de jogo|final de partida|finais de |estudar finais|oposicao|peao passado|afogamento|promocao|rei ativo|final de torre|final de peoes|lucena|philidor)/.test(norm)) {
      return buildEndgameAnswer();
    }

    // 9. Meio-jogo / Estratégia / Peças (exige termos específicos de xadrez)
    if (/(meio jogo|meio-jogo|estrategia de xadrez|plano de meio|cavalo na lateral|torre inativa|estrutura de peoes|peao isolado|quando fazer roque|como desenvolver)/.test(norm)) {
      return buildMiddlegameAnswer();
    }

    // 10. Abertura específica mencionada (1 abertura ou 2 sem "vs")
    if (mentioned.length === 1) {
      return buildSingleOpeningGuide(mentioned[0]);
    }
    if (mentioned.length >= 2) {
      // Se mencionou 2 aberturas de lados diferentes (ex: "jogo caro-kann e londres"), trata como análise de repertório!
      var hasW = mentioned.some(function (o) { return o.side === 'w'; });
      var hasB = mentioned.some(function (o) { return o.side === 'b'; });
      if (hasW && hasB) {
        return buildRepertoireGapAnswer(mentioned, norm, ctx);
      }
      return buildComparisonAnswer(mentioned, ctx);
    }

    // 11. Continuação / Follow-up usando memória recente
    var followUp = buildFollowUpAnswer(norm, ctx);
    if (followUp) return followUp;

    // 12. Fallback útil e transparente: incentiva conectar a chave gratuita do Gemini!
    return {
      badge: 'Modo Offline (sem chave Gemini)',
      headline: 'Conecte o Gemini para respostas abertas sobre qualquer dúvida',
      paragraphs: [
        'No momento o chat está no **modo offline** (sem chave da API do Gemini configurada). Conecte sua chave gratuita do **Google AI Studio** no botão **Conectar Gemini** no topo desta conversa para conversar livremente com o Gemini sobre qualquer posição, lance, abertura ou dúvida de xadrez.'
      ],
      bullets: [
        'Enquanto estiver offline, ainda posso responder perguntas diretas sobre **repertório** (*"Jogo Caro-Kann e Londres, qual abertura de pretas aprender?"*), **contra-aberturas**, **seus últimos 25 jogos** ou **a posição atual do tabuleiro**.'
      ],
      actions: [
        { type: 'open-gemini-config', label: 'Conectar Gemini agora' },
        { type: 'ask-prompt', prompt: 'Se eu jogo com Caro-Kann e Sistema de Londres, qual abertura de pretas eu preciso aprender a jogar para melhorar meu leque de aberturas e conseguir ter maior chance de vitória contra outras aberturas da branca?', label: 'Analisar Caro-Kann + Londres' }
      ]
    };
  }

  // ==========================================================================
  // INTEGRAÇÃO REAL COM A API DO GOOGLE GEMINI (DIRETO DO NAVEGADOR)
  // ==========================================================================

  function buildGeminiSystemPrompt(ctx) {
    var lines = [
      'Você é um treinador de xadrez brasileiro de nível Grande Mestre integrado ao Escaque, um ateliê pessoal exclusivo de xadrez.',
      'REGRAS OBRIGATÓRIAS:',
      '1. Responda SEMPRE em português brasileiro claro, direto, prático e tecnicamente preciso.',
      '2. Use notação algébrica em português (C=Cavalo, B=Bispo, T=Torre, D=Dama, R=Rei; ex.: `1.d4 d5 2.c4 c6`, `Cf3`, `Bf5`, `O-O`). Coloque sequências de lances entre crases (`...`).',
      '3. NUNCA use emojis.',
      '4. Responda exatamente o que o usuário perguntou — sem enrolação genérica. Quando falar de aberturas, explique planos concretos, por que funciona na prática e quais erros evitar.',
      '5. Use formatação Markdown limpa (títulos curtos `###`, listas com `- ` e negrito `**...**`).'
    ];

    // Injeta contexto real ao vivo do usuário!
    var chatUser = (global.ChessComSync && typeof global.ChessComSync.getUsername === 'function')
      ? global.ChessComSync.getUsername()
      : 'miguelmendessi';
    var contextParts = ['CONTEXTO REAL DO JOGADOR (' + chatUser + '):'];
    if (ctx.primaryElo) {
      contextParts.push('- Elo atual no Chess.com: ' + (ctx.rapidElo ? 'Rápidas ' + ctx.rapidElo : '') + (ctx.blitzElo ? (ctx.rapidElo ? ' | ' : '') + 'Blitz ' + ctx.blitzElo : '') + (!ctx.rapidElo && !ctx.blitzElo ? ctx.primaryElo : '') + '.');
    }
    if (ctx.knownOpenings && ctx.knownOpenings.length) {
      contextParts.push('- Aberturas que o jogador marcou como praticando/dominadas no Perfil: ' + ctx.knownOpenings.map(function (o) { return o.name + ' (' + (o.side === 'w' ? 'Brancas' : 'Pretas') + ')'; }).join(', ') + '.');
    }
    if (ctx.profileReport && ctx.profileReport.totalGames) {
      var rep = ctx.profileReport;
      contextParts.push('- Últimos ' + rep.totalGames + ' jogos no Chess.com: ' + rep.wins + 'V / ' + rep.draws + 'E / ' + rep.losses + 'D (' + rep.winRate + '% vitórias).');
      if (rep.whiteStats && rep.blackStats) {
        contextParts.push('- Aproveitamento por cor: Brancas ' + rep.whiteStats.winRate + '% (' + rep.whiteStats.games + ' jogos) | Pretas ' + rep.blackStats.winRate + '% (' + rep.blackStats.games + ' jogos).');
      }
      if (rep.openings && rep.openings.length) {
        var top3 = rep.openings.slice(0, 4).map(function (o) { return o.name + ' (' + o.games + 'j, ' + o.winRate + '% vit.)'; }).join('; ');
        contextParts.push('- Aberturas mais jogadas recentemente: ' + top3 + '.');
      }
      if (rep.closestGm) {
        contextParts.push('- Estilo mais próximo: ' + rep.closestGm.name + ' (' + rep.closestGm.archetype + ').');
      }
      if (rep.fundamentals && Array.isArray(rep.fundamentals.items)) {
        var weak = rep.fundamentals.items.slice().sort(function (a, b) { return a.userScore - b.userScore; }).slice(0, 2);
        contextParts.push('- Principais pontos a melhorar nos fundamentos: ' + weak.map(function (w) { return w.label + ' (' + w.userScore + '%)'; }).join(', ') + '.');
      }
    }
    if (ctx.fen) {
      var evalTxt = '';
      if (ctx.engine) {
        try {
          var cp = ctx.engine.evaluatePosition(ctx.fen);
          evalTxt = ' | Avaliação motor: ' + (cp > 0 ? '+' : '') + (cp / 100).toFixed(1);
        } catch (e) { /* ignore */ }
      }
      contextParts.push('- Tabuleiro atual no estúdio: FEN `' + ctx.fen + '` (vez das ' + (ctx.turn === 'b' ? 'Pretas' : 'Brancas') + evalTxt + ').');
    }
    if (ctx.selectedOpeningId) {
      var selOp = getOpeningById(ctx.selectedOpeningId);
      if (selOp) contextParts.push('- Abertura aberta no tabuleiro agora: ' + selOp.name + '.');
    }
    contextParts.push('- Aberturas disponíveis para treinar direto neste site: Defesa Caro-Kann, Defesa Siciliana, Gambito da Dama, Abertura Espanhola (Ruy López), Abertura Italiana, Abertura Catalã, Defesa Nimzo-Índia, Defesa Petrov (Russa), Defesa Grünfeld, Sistema de Londres, Defesa Francesa, Defesa Índia do Rei, Abertura Inglesa, Defesa Escandinava, Defesa Pirc e Gambito do Rei.');

    return lines.join('\n') + '\n\n' + contextParts.join('\n');
  }

  function buildGeminiContents() {
    var contents = [];
    var recent = chatState.messages.slice(-14);
    for (var i = 0; i < recent.length; i++) {
      var m = recent[i];
      if (m.id === 'welcome') continue;
      if (m.role === 'coach' && m.payload && m.payload.badge === 'Erro na API do Gemini') continue;

      var role = null;
      var txt = '';
      if (m.role === 'user' && m.text) {
        role = 'user';
        txt = m.text.trim();
      } else if (m.role === 'coach') {
        var coachText = m.rawText || (m.payload && (m.payload.markdown || ((m.payload.headline || '') + '\n' + (m.payload.paragraphs || []).join('\n'))));
        if (coachText && coachText.trim()) {
          role = 'model';
          txt = coachText.trim();
        }
      }
      if (!role || !txt) continue;

      // Gemini exige que o histórico comece com role 'user'
      if (contents.length === 0 && role !== 'user') continue;

      // Evita dois turnos seguidos com a mesma role (concatena com segurança)
      var last = contents[contents.length - 1];
      if (last && last.role === role) {
        last.parts[0].text += '\n\n' + txt;
      } else {
        contents.push({ role: role, parts: [{ text: txt }] });
      }
    }
    return contents;
  }

  function extractRelevantActionsFromText(rawText) {
    var norm = normalizeText(rawText);
    var mentioned = findMentionedOpenings(norm);
    var actions = [];
    var seen = {};
    for (var i = 0; i < mentioned.length && actions.length < 3; i++) {
      if (mentioned[i].siteId && !seen[mentioned[i].siteId]) {
        seen[mentioned[i].siteId] = true;
        actions.push({
          type: 'open-opening',
          id: mentioned[i].siteId,
          label: 'Estudar ' + mentioned[i].shortName
        });
      }
    }
    if (actions.length < 3 && /(puzzle|tatica|blunder|erro grave|calculo)/.test(norm)) {
      actions.push({ type: 'open-puzzles', label: 'Praticar Puzzles' });
    }
    if (actions.length < 3 && /(historico|revisao|ultimos jogos|partidas)/.test(norm)) {
      actions.push({ type: 'open-games', label: 'Abrir Histórico' });
    }
    return actions;
  }

  function requestGeminiModel(modelId, apiKey, sysPrompt, contents) {
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(modelId) + ':generateContent?key=' + encodeURIComponent(apiKey);

    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: sysPrompt }] },
        contents: contents,
        generationConfig: {
          temperature: 0.65,
          maxOutputTokens: 1400
        }
      })
    }).then(function (resp) {
      return resp.json().catch(function () { return {}; }).then(function (data) {
        if (!resp.ok) {
          var errMsg = (data && data.error && data.error.message) ? data.error.message : ('HTTP ' + resp.status);
          var err = new Error(errMsg);
          err.status = resp.status;
          throw err;
        }
        var cand = data && data.candidates && data.candidates[0];
        var parts = cand && cand.content && cand.content.parts;
        var outText = '';
        if (Array.isArray(parts)) {
          for (var p = 0; p < parts.length; p++) {
            if (parts[p] && parts[p].text) outText += parts[p].text;
          }
        }
        if (!outText.trim()) {
          throw new Error('O Gemini retornou uma resposta vazia.');
        }
        return { text: outText.trim(), modelUsed: modelId };
      });
    });
  }

  function callGeminiApi(ctx) {
    var apiKey = chatState.gemini.apiKey;
    var chosen = chatState.gemini.model || 'gemini-2.5-flash';
    var sysPrompt = buildGeminiSystemPrompt(ctx);
    var contents = buildGeminiContents();
    var fallbacks = [chosen, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'].filter(function (v, i, arr) {
      return arr.indexOf(v) === i;
    });

    function tryIdx(idx) {
      return requestGeminiModel(fallbacks[idx], apiKey, sysPrompt, contents).catch(function (err) {
        // Se modelo específico não existir (404), tenta próximo modelo disponível automaticamente
        if ((err.status === 404 || /not found|unsupported/i.test(err.message || '')) && idx + 1 < fallbacks.length) {
          return tryIdx(idx + 1);
        }
        throw err;
      });
    }

    return tryIdx(0);
  }

  function renderMarkdownRich(mdText) {
    var lines = String(mdText || '').replace(/\r\n/g, '\n').split('\n');
    var html = [];
    var inUl = false;
    var inOl = false;

    function closeLists() {
      if (inUl) { html.push('</ul>'); inUl = false; }
      if (inOl) { html.push('</ol>'); inOl = false; }
    }

    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i].trim();
      if (!raw) {
        closeLists();
        continue;
      }

      var hMatch = raw.match(/^#{1,4}\s+(.*)$/);
      if (hMatch) {
        closeLists();
        html.push('<h4 class="chat-md-h">' + formatInlineRich(hMatch[1]) + '</h4>');
        continue;
      }

      var ulMatch = raw.match(/^[-*•]\s+(.*)$/);
      if (ulMatch) {
        if (inOl) { html.push('</ol>'); inOl = false; }
        if (!inUl) { html.push('<ul class="chat-coach-bullets">'); inUl = true; }
        html.push('<li>' + formatInlineRich(ulMatch[1]) + '</li>');
        continue;
      }

      var olMatch = raw.match(/^\d+[.)]\s+(.*)$/);
      if (olMatch) {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (!inOl) { html.push('<ol class="chat-coach-ol">'); inOl = true; }
        html.push('<li>' + formatInlineRich(olMatch[1]) + '</li>');
        continue;
      }

      closeLists();
      html.push('<p class="chat-coach-p">' + formatInlineRich(raw) + '</p>');
    }

    closeLists();
    return html.join('');
  }

  // ==========================================================================
  // PERSISTÊNCIA & RENDERIZAÇÃO DA INTERFACE DO CHAT
  // ==========================================================================

  function getWelcomeMessage() {
    var connected = hasGeminiKey();
    return {
      id: 'welcome',
      role: 'coach',
      time: formatNowHHMM(),
      payload: {
        badge: connected ? ('Gemini Conectado • ' + getGeminiModelLabel(chatState.gemini.model)) : 'Consultor de Xadrez • Pronto para conectar Gemini',
        headline: connected
          ? 'Gemini pronto! Pergunte qualquer coisa sobre xadrez'
          : 'Conecte o Gemini para respostas inteligentes sobre qualquer dúvida',
        paragraphs: [
          connected
            ? 'O **Gemini** está conectado e já recebe automaticamente seu **Elo do Chess.com**, seus **últimos 25 jogos**, seu **repertório salvo** e a **posição atual do tabuleiro**.'
            : 'Para que o chat responda livremente com inteligência real do **Google Gemini** (sem respostas engessadas), clique em **Conectar Gemini** no topo e cole sua chave gratuita do Google AI Studio.'
        ],
        bullets: [
          'Pergunte sobre **lacunas no seu repertório**, comparações entre aberturas, como punir linhas específicas ou analise qualquer posição do tabuleiro.',
          'Sua chave fica salva **somente no seu navegador** (`localStorage`) — sem backend.'
        ],
        actions: connected
          ? [
              { type: 'ask-prompt', prompt: 'Se eu jogo com Caro-Kann e Sistema de Londres, qual abertura de pretas eu preciso aprender a jogar para melhorar meu leque de aberturas e conseguir ter maior chance de vitória contra outras aberturas da branca?', label: 'Caro-Kann + Londres: o que aprender?' },
              { type: 'ask-prompt', prompt: 'Analise meus últimos jogos do Chess.com e me diga exatamente onde melhorar.', label: 'Raio-X dos meus jogos' }
            ]
          : [
              { type: 'open-gemini-config', label: 'Conectar chave gratuita do Gemini' },
              { type: 'ask-prompt', prompt: 'Se eu jogo com Caro-Kann e Sistema de Londres, qual abertura de pretas eu preciso aprender a jogar para melhorar meu leque de aberturas e conseguir ter maior chance de vitória contra outras aberturas da branca?', label: 'Testar pergunta agora' }
            ]
      }
    };
  }

  function formatNowHHMM() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function loadHistory() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          chatState.messages = parsed.slice(-40);
          return;
        }
      }
    } catch (e) { /* ignore */ }
    chatState.messages = [getWelcomeMessage()];
  }

  function saveHistory() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(chatState.messages.slice(-40)));
      }
    } catch (e) { /* ignore */ }
  }

  function renderRepertoireSnapshot(ctx) {
    var known = ctx.knownOpenings || [];
    var hasW = known.filter(function (o) { return o.side === 'w'; });
    var hasBE4 = known.filter(function (o) { return o.slot === 'black_vs_e4'; });
    var hasBD4 = known.filter(function (o) { return o.slot === 'black_vs_d4'; });

    function slotRow(label, list, fallbackHint) {
      var covered = list.length > 0;
      var text = covered ? list.map(function (o) { return o.shortName; }).join(', ') : fallbackHint;
      return (
        '<div class="chat-rep-slot ' + (covered ? 'is-covered' : 'is-gap') + '">' +
          '<span class="chat-rep-slot__lbl">' + escapeHtml(label) + '</span>' +
          '<strong class="chat-rep-slot__val">' + escapeHtml(text) + '</strong>' +
        '</div>'
      );
    }

    var snapUser = (global.ChessComSync && typeof global.ChessComSync.getUsername === 'function')
      ? global.ChessComSync.getUsername()
      : 'miguelmendessi';
    var eloLine = ctx.primaryElo
      ? 'Elo atual: <strong>' + ctx.primaryElo + '</strong>' + (ctx.games && ctx.games.length ? ' • ' + ctx.games.length + ' jogos' : '')
      : 'Perfil: <strong>' + escapeHtml(snapUser) + '</strong>';

    return (
      '<div class="chat-ctx-card">' +
        '<div class="chat-ctx-card__head">' +
          '<span class="chat-ctx-card__title">' + icon('compass', 14) + ' Contexto Conectado</span>' +
          '<span class="chat-ctx-card__meta">' + eloLine + '</span>' +
        '</div>' +
        '<div class="chat-rep-slots">' +
          slotRow('Brancas', hasW, 'Ex.: Londres / Gambito da Dama') +
          slotRow('Pretas vs 1.e4', hasBE4, 'Ex.: Caro-Kann / Siciliana') +
          slotRow('Pretas vs 1.d4', hasBD4, 'Em aberto — pergunte no chat!') +
        '</div>' +
      '</div>'
    );
  }

  function renderMessageHtml(msg) {
    if (msg.role === 'user') {
      return (
        '<div class="chat-msg chat-msg--user">' +
          '<div class="chat-bubble chat-bubble--user">' +
            '<p class="chat-user-text">' + escapeHtml(msg.text) + '</p>' +
            '<span class="chat-msg-time">' + escapeHtml(msg.time || '') + '</span>' +
          '</div>' +
        '</div>'
      );
    }

    var p = msg.payload || {};
    var mdBodyHtml = p.markdown ? '<div class="chat-md-body">' + renderMarkdownRich(p.markdown) + '</div>' : '';
    var parasHtml = (p.paragraphs || []).map(function (txt) {
      return '<p class="chat-coach-p">' + formatInlineRich(txt) + '</p>';
    }).join('');

    var cardsHtml = '';
    if (p.cards && p.cards.length) {
      cardsHtml =
        '<div class="chat-rec-list">' +
          p.cards.map(function (c) {
            return (
              '<div class="chat-rec-card chat-rec-card--' + escapeHtml(c.tone || 'blue') + '">' +
                '<div class="chat-rec-card__top">' +
                  '<span class="chat-rec-card__rank">' + escapeHtml(c.rank || '') + '</span>' +
                  (c.moves ? '<code class="chat-rec-card__moves">' + escapeHtml(c.moves) + '</code>' : '') +
                '</div>' +
                '<strong class="chat-rec-card__title">' + escapeHtml(c.title || '') + '</strong>' +
                '<p class="chat-rec-card__text">' + formatInlineRich(c.text || '') + '</p>' +
              '</div>'
            );
          }).join('') +
        '</div>';
    }

    var bulletsHtml = '';
    if (p.bullets && p.bullets.length) {
      bulletsHtml =
        '<ul class="chat-coach-bullets">' +
          p.bullets.map(function (b) {
            return '<li>' + formatInlineRich(b) + '</li>';
          }).join('') +
        '</ul>';
    }

    var actionsHtml = '';
    if (p.actions && p.actions.length) {
      actionsHtml =
        '<div class="chat-msg-actions">' +
          p.actions.map(function (a, aIdx) {
            var dataAttrs = 'data-chat-action="' + escapeHtml(a.type) + '"';
            if (a.id) dataAttrs += ' data-chat-target="' + escapeHtml(a.id) + '"';
            if (a.levelId) dataAttrs += ' data-chat-level="' + escapeHtml(a.levelId) + '"';
            if (a.prompt) dataAttrs += ' data-chat-prompt="' + escapeHtml(a.prompt) + '"';
            var cls = aIdx === 0 ? 'btn btn--primary btn--xs' : 'btn btn--secondary btn--xs';
            return '<button type="button" class="' + cls + '" ' + dataAttrs + '>' + escapeHtml(a.label) + '</button>';
          }).join('') +
        '</div>';
    }

    return (
      '<div class="chat-msg chat-msg--coach">' +
        '<div class="chat-coach-avatar" aria-hidden="true"><img src="img/brand-mark.svg" alt="" /></div>' +
        '<div class="chat-bubble chat-bubble--coach">' +
          '<div class="chat-coach-meta">' +
            '<span class="chat-coach-badge">' + escapeHtml(p.badge || 'Consultor de Xadrez') + '</span>' +
            '<span class="chat-msg-time">' + escapeHtml(msg.time || '') + '</span>' +
          '</div>' +
          (p.headline ? '<h3 class="chat-coach-title">' + formatInlineRich(p.headline) + '</h3>' : '') +
          mdBodyHtml +
          parasHtml +
          cardsHtml +
          bulletsHtml +
          actionsHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderFullView() {
    if (!chatState.container) return;
    var ctx = getLiveContext();

    var promptsHtml = QUICK_PROMPTS.map(function (grp) {
      return (
        '<div class="chat-prompt-group">' +
          '<span class="chat-prompt-group__title">' + escapeHtml(grp.group) + '</span>' +
          '<div class="chat-prompt-list">' +
            grp.items.map(function (it) {
              return (
                '<button type="button" class="chat-prompt-btn" data-quick-prompt="' + escapeHtml(it.text) + '">' +
                  '<span class="chat-prompt-btn__icon">' + icon('arrowRight', 12) + '</span>' +
                  '<span>' + escapeHtml(it.label) + '</span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
        '</div>'
      );
    }).join('');

    var connected = hasGeminiKey();
    var modelOptionsHtml = GEMINI_MODELS.map(function (gm) {
      var sel = gm.id === chatState.gemini.model ? ' selected' : '';
      return '<option value="' + escapeHtml(gm.id) + '"' + sel + '>' + escapeHtml(gm.label) + '</option>';
    }).join('');

    var geminiPanelHtml =
      '<div id="chatGeminiPanel" class="chat-gemini-panel"' + (chatState.gemini.configOpen ? '' : ' hidden') + '>' +
        '<div class="chat-gemini-panel__top">' +
          '<div>' +
            '<strong>Configurar Google Gemini no Chat</strong>' +
            '<span>Sua chave fica salva apenas neste navegador. ' +
              '<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Obter chave gratuita no Google AI Studio ↗</a>' +
            '</span>' +
          '</div>' +
          '<button type="button" class="btn btn--ghost btn--xs" id="btnCloseGeminiPanel">Fechar</button>' +
        '</div>' +
        '<div class="chat-gemini-panel__form">' +
          '<input id="chatGeminiKeyInput" type="password" class="chat-gemini-input" autocomplete="off" placeholder="Cole aqui sua chave API do Gemini (ex.: AIzaSy...)" value="' + escapeHtml(chatState.gemini.apiKey) + '" />' +
          '<select id="chatGeminiModelSelect" class="chat-gemini-select" aria-label="Escolher modelo Gemini">' + modelOptionsHtml + '</select>' +
          '<button type="button" id="btnSaveGeminiKey" class="btn btn--primary btn--sm">Salvar</button>' +
          (connected ? '<button type="button" id="btnRemoveGeminiKey" class="btn btn--ghost btn--sm">Desconectar</button>' : '') +
        '</div>' +
        (chatState.gemini.statusMsg
          ? '<div class="chat-gemini-status chat-gemini-status--' + escapeHtml(chatState.gemini.statusType || 'info') + '">' + escapeHtml(chatState.gemini.statusMsg) + '</div>'
          : '') +
      '</div>';

    chatState.container.innerHTML =
      '<div class="chat-shell">' +
        '<aside class="chat-sidebar" aria-label="Contexto e perguntas rápidas">' +
          '<div class="chat-sidebar__head">' +
            '<span class="section-banner__icon chat-banner-icon" aria-hidden="true">' + icon('message', 18) + '</span>' +
            '<div>' +
              '<h2 class="section-banner__title">Consultor de Xadrez</h2>' +
              '<p class="section-banner__sub">Com Google Gemini + seu perfil Chess.com</p>' +
            '</div>' +
          '</div>' +
          renderRepertoireSnapshot(ctx) +
          '<div class="chat-prompts-scroll">' + promptsHtml + '</div>' +
        '</aside>' +
        '<section class="chat-main" aria-label="Conversa com o Consultor de Xadrez">' +
          '<header class="chat-main__head">' +
            '<div class="chat-main__identity">' +
              '<strong>Chat de Xadrez' + (connected ? ' • Gemini' : '') + '</strong>' +
              '<span>' + (connected
                ? ('Conectado ao ' + escapeHtml(getGeminiModelLabel(chatState.gemini.model)) + ' • Recebe seu Elo, 25 jogos e tabuleiro atual')
                : 'Conecte sua chave gratuita do Gemini para respostas abertas e profundas') + '</span>' +
            '</div>' +
            '<div class="chat-main__head-actions">' +
              '<button id="btnToggleGeminiConfig" type="button" class="btn ' + (connected ? 'btn--secondary' : 'btn--gold') + ' btn--xs">' +
                '<span class="gemini-dot ' + (connected ? 'is-on' : 'is-off') + '"></span>' +
                (connected ? 'Gemini Ativo' : 'Conectar Gemini') +
              '</button>' +
              '<button id="btnClearCoachChat" type="button" class="btn btn--ghost btn--xs" title="Iniciar nova conversa">' +
                icon('trash', 13) + ' Nova conversa' +
              '</button>' +
            '</div>' +
          '</header>' +
          geminiPanelHtml +
          '<div id="chatMessagesList" class="chat-messages" role="log" aria-live="polite"></div>' +
          '<form id="chatComposerForm" class="chat-composer" autocomplete="off">' +
            '<textarea id="chatInput" class="chat-input" rows="1" placeholder="Pergunte qualquer dúvida de xadrez ao Gemini (ex.: Jogo Caro-Kann e Londres, qual defesa aprender?)..."></textarea>' +
            '<button id="btnSendChat" type="submit" class="btn btn--primary btn--md chat-send-btn">' +
              icon('send', 14) + '<span>Enviar</span>' +
            '</button>' +
          '</form>' +
        '</section>' +
      '</div>';

    renderMessagesOnly(true);
    bindContainerEvents();
  }

  function renderMessagesOnly(scrollToBottom) {
    if (!chatState.container) return;
    var listEl = chatState.container.querySelector('#chatMessagesList');
    if (!listEl) return;

    var html = chatState.messages.map(renderMessageHtml).join('');
    if (chatState.isTyping) {
      html +=
        '<div class="chat-msg chat-msg--coach chat-msg--typing">' +
          '<div class="chat-coach-avatar" aria-hidden="true"><img src="img/brand-mark.svg" alt="" /></div>' +
          '<div class="chat-bubble chat-bubble--coach chat-bubble--typing">' +
            '<span class="chat-typing-dots"><i></i><i></i><i></i></span>' +
            '<span>' + escapeHtml(chatState.typingLabel || 'Pensando...') + '</span>' +
          '</div>' +
        '</div>';
    }
    listEl.innerHTML = html;

    if (scrollToBottom) {
      listEl.scrollTop = listEl.scrollHeight;
    }
  }

  function sendUserMessage(rawText) {
    var clean = String(rawText || '').trim();
    if (!clean || chatState.isTyping) return;

    chatState.messages.push({
      id: 'u-' + Date.now(),
      role: 'user',
      text: clean,
      time: formatNowHHMM()
    });
    chatState.isTyping = true;
    chatState.typingLabel = hasGeminiKey()
      ? ('Consultando ' + getGeminiModelLabel(chatState.gemini.model) + '...')
      : 'Analisando na base offline...';
    saveHistory();
    renderMessagesOnly(true);

    var inputEl = chatState.container && chatState.container.querySelector('#chatInput');
    if (inputEl) {
      inputEl.value = '';
      inputEl.style.height = 'auto';
    }

    var ctx = getLiveContext();

    if (hasGeminiKey()) {
      callGeminiApi(ctx)
        .then(function (result) {
          chatState.isTyping = false;
          var autoActions = extractRelevantActionsFromText(result.text);
          chatState.messages.push({
            id: 'c-' + Date.now(),
            role: 'coach',
            time: formatNowHHMM(),
            rawText: result.text,
            payload: {
              badge: 'Gemini • ' + result.modelUsed,
              markdown: result.text,
              actions: autoActions
            }
          });
          saveHistory();
          renderMessagesOnly(true);
        })
        .catch(function (err) {
          chatState.isTyping = false;
          var reason = (err && err.message) ? err.message : 'Falha de conexão com a API do Gemini.';
          var friendlyErr = /API_KEY_INVALID|API key not valid|400|403/i.test(reason)
            ? 'Sua chave da API do Gemini foi recusada. Verifique se copiou a chave completa no Google AI Studio.'
            : (/429|quota|RESOURCE_EXHAUSTED/i.test(reason)
                ? 'Limite gratuito temporário da chave Gemini atingido. Aguarde alguns segundos ou troque o modelo para Gemini 2.0 Flash.'
                : 'Não foi possível conectar ao Gemini agora (' + reason + ').');

          chatState.messages.push({
            id: 'c-' + Date.now(),
            role: 'coach',
            time: formatNowHHMM(),
            payload: {
              badge: 'Erro na API do Gemini',
              headline: 'Não consegui receber resposta do Gemini',
              paragraphs: [friendlyErr],
              actions: [
                { type: 'open-gemini-config', label: 'Verificar chave Gemini' },
                { type: 'ask-prompt', prompt: clean, label: 'Tentar novamente' }
              ]
            }
          });
          saveHistory();
          renderMessagesOnly(true);
        });
      return;
    }

    // Sem chave Gemini: usa motor local + lembra que pode conectar o Gemini
    setTimeout(function () {
      var replyPayload = generateAnswer(clean);
      chatState.isTyping = false;
      chatState.messages.push({
        id: 'c-' + Date.now(),
        role: 'coach',
        time: formatNowHHMM(),
        payload: replyPayload
      });
      saveHistory();
      renderMessagesOnly(true);
    }, 180);
  }

  function handleActionClick(btn) {
    var act = btn.getAttribute('data-chat-action');
    var target = btn.getAttribute('data-chat-target');
    var levelId = btn.getAttribute('data-chat-level');
    var prompt = btn.getAttribute('data-chat-prompt');
    var cb = chatState.callbacks || {};

    if (act === 'open-gemini-config') {
      chatState.gemini.configOpen = true;
      renderFullView();
      var keyInp = chatState.container && chatState.container.querySelector('#chatGeminiKeyInput');
      if (keyInp) setTimeout(function () { keyInp.focus(); }, 40);
    } else if (act === 'ask-prompt' && prompt) {
      sendUserMessage(prompt);
    } else if (act === 'open-opening' && target && cb.onOpenOpening) {
      cb.onOpenOpening(target, false);
    } else if (act === 'open-matchups' && target && cb.onOpenOpening) {
      cb.onOpenOpening(target, true);
    } else if (act === 'open-course' && cb.onOpenCourse) {
      cb.onOpenCourse(levelId || 'level-1');
    } else if (act === 'open-puzzles' && cb.onOpenPuzzles) {
      cb.onOpenPuzzles();
    } else if (act === 'open-profile' && cb.onOpenProfile) {
      cb.onOpenProfile();
    } else if (act === 'open-games' && cb.onOpenGames) {
      cb.onOpenGames();
    } else if (act === 'goto-board' && cb.onGotoBoard) {
      cb.onGotoBoard();
    }
  }

  var eventsBound = false;
  function bindContainerEvents() {
    if (!chatState.container || eventsBound) return;
    eventsBound = true;

    chatState.container.addEventListener('click', function (e) {
      if (e.target.closest('#btnToggleGeminiConfig')) {
        chatState.gemini.configOpen = !chatState.gemini.configOpen;
        chatState.gemini.statusMsg = '';
        renderFullView();
        if (chatState.gemini.configOpen) {
          var ki = chatState.container.querySelector('#chatGeminiKeyInput');
          if (ki) setTimeout(function () { ki.focus(); }, 40);
        }
        return;
      }

      if (e.target.closest('#btnCloseGeminiPanel')) {
        chatState.gemini.configOpen = false;
        renderFullView();
        return;
      }

      if (e.target.closest('#btnSaveGeminiKey')) {
        var keyEl = chatState.container.querySelector('#chatGeminiKeyInput');
        var modEl = chatState.container.querySelector('#chatGeminiModelSelect');
        var newKey = keyEl ? keyEl.value.trim() : '';
        var newMod = modEl ? modEl.value : 'gemini-2.5-flash';
        if (newKey.length < 16) {
          chatState.gemini.statusMsg = 'Cole uma chave válida do Google AI Studio (começa com AIza...).';
          chatState.gemini.statusType = 'err';
          renderFullView();
          return;
        }
        chatState.gemini.apiKey = newKey;
        chatState.gemini.model = newMod;
        chatState.gemini.configOpen = false;
        chatState.gemini.statusMsg = '';
        saveGeminiConfig();
        if (chatState.messages.length === 1 && chatState.messages[0].id === 'welcome') {
          chatState.messages = [getWelcomeMessage()];
          saveHistory();
        }
        renderFullView();
        return;
      }

      if (e.target.closest('#btnRemoveGeminiKey')) {
        chatState.gemini.apiKey = '';
        chatState.gemini.configOpen = false;
        chatState.gemini.statusMsg = '';
        saveGeminiConfig();
        renderFullView();
        return;
      }

      var clearBtn = e.target.closest('#btnClearCoachChat');
      if (clearBtn) {
        chatState.messages = [getWelcomeMessage()];
        chatState.memory = { lastMentionedIds: [], lastRecommendedIds: [], lastTopic: null, lastAskedSide: null };
        saveHistory();
        renderMessagesOnly(true);
        return;
      }

      var qpBtn = e.target.closest('[data-quick-prompt]');
      if (qpBtn) {
        sendUserMessage(qpBtn.getAttribute('data-quick-prompt'));
        return;
      }

      var actBtn = e.target.closest('[data-chat-action]');
      if (actBtn) {
        handleActionClick(actBtn);
      }
    });

    chatState.container.addEventListener('submit', function (e) {
      if (e.target && e.target.id === 'chatComposerForm') {
        e.preventDefault();
        var input = chatState.container.querySelector('#chatInput');
        if (input) sendUserMessage(input.value);
      }
    });

    chatState.container.addEventListener('keydown', function (e) {
      if (e.target && e.target.id === 'chatInput' && e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendUserMessage(e.target.value);
      }
    });

    chatState.container.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'chatInput') {
        e.target.style.height = 'auto';
        e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
      }
    });
  }

  function init(opts) {
    opts = opts || {};
    chatState.container = document.getElementById(opts.containerId || 'coachChatSection');
    chatState.callbacks = opts;
    loadGeminiConfig();
    loadHistory();
  }

  function open() {
    renderFullView();
    var input = chatState.container && chatState.container.querySelector('#chatInput');
    if (input) {
      setTimeout(function () { input.focus(); }, 60);
    }
  }

  function refreshContext() {
    if (chatState.container && !chatState.container.hidden) {
      renderFullView();
    }
  }

  global.CoachChat = {
    init: init,
    open: open,
    refreshContext: refreshContext,
    generateAnswer: generateAnswer
  };
})(window);
