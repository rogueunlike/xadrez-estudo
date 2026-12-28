/**
 * ============================================================================
 * BASE REAL DE ABERTURAS E VARIAÇÕES DE CAMPEONATOS MUNDIAIS
 * ============================================================================
 * Dados baseados em estatísticas reais de bancos Masters (2200–2800 Elo) e
 * partidas históricas de Campeonatos Mundiais da FIDE.
 *
 * Estrutura editável sem alterar a lógica do site:
 * - id, name, shortName, eco, side ('w' ou 'b'), style, summary
 * - studyBasis:
 *     - masterFreq: frequência real em bancos Masters
 *     - winDrawLoss: { w, d, b } porcentagens aproximadas em nível Masters
 *     - championshipGames: lista de confrontos reais de Campeonatos Mundiais
 *     - notablePlayers: grandes mestres e campeões que usam/usaram a abertura
 *     - whyItsReal: explicação prática do porquê a elite confia nessa linha
 *     - mainPlans: { w: '...', b: '...' } planos reais de meio-jogo
 * - demoPlies, pgn, uci, steps, variations
 */

window.OPENINGS_DATA = [
  {
    id: 'caro-kann',
    coverImg: 'img/openings/caro-kann.svg',
    name: 'Defesa Caro-Kann',
    shortName: 'Caro-Kann',
    eco: 'B18',
    side: 'b',
    style: 'Sólida',
    summary:
      'Uma das defesas mais confiáveis e populares contra 1.e4. Prepara ...d5 com apoio de ...c6, mantendo uma estrutura de peões impecável e o bispo de casas claras ativo fora da cadeia.',
    cardMatchup: {
      type: 'good',
      label: 'Boa contra',
      shortTargets: '1. e4 (Italiana, Escocesa)',
      fullTargets: '1. e4 — Abertura Italiana, Escocesa e Gambito do Rei',
      note: 'Impede ataques rápidos em f7, evita linhas caóticas de 1...e5 e mantém estrutura de peões muito sólida.'
    },
    studyBasis: {
      masterFreq: '~3% a 4% das partidas Masters (Top 4 respostas contra 1.e4)',
      winDrawLoss: { w: 38, d: 45, b: 17 },
      championshipGames: [
        'Viswanathan Anand vs Magnus Carlsen — Mundial 2013 (Jogo 2, Clássica)',
        'Garry Kasparov vs Anatoly Karpov — Mundiais 1984–1990',
        'Mikhail Botvinnik vs Mikhail Tal — Mundial 1961'
      ],
      notablePlayers: ['Magnus Carlsen', 'Anatoly Karpov', 'Alireza Firouzja', 'Ding Liren'],
      whyItsReal:
        'A elite escolhe a Caro-Kann quando precisa de uma defesa quase sem pontos fracos estruturais: ao contrário da Francesa, o bispo de c8 sai livremente para f5 ou g4, garantindo finais muito favoráveis para as Pretas.',
      mainPlans: {
        w: 'Aproveitar a vantagem de espaço central, pressionar f7/e6 e buscar ataque na ala do rei (h4-h5 ou c4).',
        b: 'Trocar peças para chegar a finais superiores, golpear o centro com ...c5 e ativar o bispo fora da cadeia.'
      }
    },
    demoPlies: 8,
    pgn: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6 6. h4 h6 7. Nf3 Nd7',
    uci: [
      'e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4',
      'c8f5', 'e4g3', 'f5g6', 'h2h4', 'h7h6', 'g1f3', 'b8d7'
    ],
    steps: [
      {
        uci: 'e2e4', san: 'e4',
        comment: 'Abrir com o peão para e4 é a forma mais direta de controlar o centro e liberar dama e bispo.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Outro lance central clássico, mas leva a aberturas de peão da dama.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Abertura Inglesa: controle lateral de d5.' }
        ]
      },
      {
        uci: 'c7c6', san: 'c6',
        comment: 'Define a Defesa Caro-Kann! Em vez de bloquear o bispo de c8 com ...e6, você prepara ...d5 mantendo uma estrutura ultra sólida e chances de contra-ataque.',
        alternatives: [
          { uci: 'e7e5', san: 'e5', tier: 'good', reason: 'Resposta simétrica clássica, mas sai da Caro-Kann.' },
          { uci: 'c7c5', san: 'c5', tier: 'acceptable', reason: 'Inicia a Defesa Siciliana, mais desequilibrada.' }
        ]
      },
      {
        uci: 'd2d4', san: 'd4',
        comment: 'As Brancas aproveitam para ocupar o centro clássico com os dois peões centrais.',
        alternatives: [
          { uci: 'b1c3', san: 'Nc3', tier: 'good', reason: 'Desenvolvimento flexível que geralmente transpõe para 2.d4.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Pressiona d5 desde cedo.' }
        ]
      },
      {
        uci: 'd7d5', san: 'd5',
        comment: 'Golpe imediato no centro contra o peão de e4, já sustentado pelo peão de c6.',
        alternatives: [
          { uci: 'g7g6', san: 'g6', tier: 'good', reason: 'Sistema Moderno, adiando a ruptura central.' },
          { uci: 'd7d6', san: 'd6', tier: 'acceptable', reason: 'Mais passivo; permite que as Brancas mantenham amplo espaço.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Linha Clássica (usada por Anand contra Carlsen no Mundial 2013): defende e4 desenvolvendo o cavalo.',
        alternatives: [
          { uci: 'e4e5', san: 'e5', tier: 'good', reason: 'Variante do Avanço: hoje a tentativa mais popular em nível GM para ganhar espaço.' },
          { uci: 'e4d5', san: 'exd5', tier: 'acceptable', reason: 'Variante das Trocas / Panov: esclarece o centro imediatamente.' }
        ]
      },
      {
        uci: 'd5e4', san: 'dxe4',
        comment: 'Troca o peão central para abrir linhas limpas para suas peças sem ceder espaço desnecessário.',
        alternatives: [
          { uci: 'g7g6', san: 'g6', tier: 'good', reason: 'Variante Gurgenidze, buscando fianqueto rápido.' },
          { uci: 'b7b5', san: 'b5', tier: 'acceptable', reason: 'Linha secundária agressiva na ala da dama.' }
        ]
      },
      {
        uci: 'c3e4', san: 'Nxe4',
        comment: 'As Brancas recapturam centralizando o cavalo.',
        alternatives: [
          { uci: 'f2f3', san: 'f3', tier: 'acceptable', reason: 'Gambito secundário sacrificando peão por iniciativa.' }
        ]
      },
      {
        uci: 'c8f5', san: 'Bf5',
        comment: 'O lance assinatura da Caro-Kann Clássica! Você ativa o bispo fora da cadeia de peões com ganho de tempo sobre o cavalo em e4, antes de jogar ...e6.',
        alternatives: [
          { uci: 'b8d7', san: 'Nd7', tier: 'good', reason: 'Variante Karpov: prepara ...Cgf6 evitando dobrar peões.' },
          { uci: 'g8f6', san: 'Nf6', tier: 'acceptable', reason: 'Variante Tartakower/Bronstein: aceita peões dobrados por jogo ativo.' }
        ]
      },
      {
        uci: 'e4g3', san: 'Ng3',
        comment: 'Ataca o bispo de f5 ganhando tempo e controlando casas na ala do rei.',
        alternatives: [
          { uci: 'e4c5', san: 'Nc5', tier: 'good', reason: 'Pressiona b7, mas pode perder tempos após ...e6 ou ...b6.' },
          { uci: 'f1d3', san: 'Bd3', tier: 'acceptable', reason: 'Desenvolve o bispo visando simplificar.' }
        ]
      },
      {
        uci: 'f5g6', san: 'Bg6',
        comment: 'Recua mantendo o controle da excelente diagonal h7-b1, pronto para escapar para h7 se vier h4-h5.',
        alternatives: [
          { uci: 'f5e6', san: 'Be6', tier: 'acceptable', reason: 'Bloqueia temporariamente o peão de e7.' },
          { uci: 'f5d7', san: 'Bd7', tier: 'acceptable', reason: 'Recuo seguro, porém menos ativo.' }
        ]
      },
      {
        uci: 'h2h4', san: 'h4',
        comment: 'Ameaça h5 para incomodar ou prender o bispo em g6, forçando ...h6.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Desenvolvimento clássico flexível.' },
          { uci: 'f1c4', san: 'Bc4', tier: 'acceptable', reason: 'Pressiona a diagonal a2-g8 visando f7.' }
        ]
      },
      {
        uci: 'h7h6', san: 'h6',
        comment: 'Cria a casa de fuga h7 para o bispo contra h5 — exatamente como Carlsen jogou contra Anand no Mundial 2013.',
        alternatives: [
          { uci: 'h7h5', san: 'h5', tier: 'good', reason: 'Impede h5 diretamente, mas cede a casa g5.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Permite 7.h5 forçando o bispo a recuar.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Desenvolve o cavalo controlando e5 e prepara Ce5 ou Bd3.',
        alternatives: [
          { uci: 'h4h5', san: 'h5', tier: 'good', reason: 'Expulsa o bispo para h7 imediatamente.' },
          { uci: 'f1d3', san: 'Bd3', tier: 'acceptable', reason: 'Propõe troca imediata do bispo forte das Pretas.' }
        ]
      },
      {
        uci: 'b8d7', san: 'Nd7',
        comment: 'Controla a casa crítica e5 impedindo Ce5 imediato e prepara ...e6, ...Cgf6 e roque seguro.',
        alternatives: [
          { uci: 'e7e6', san: 'e6', tier: 'good', reason: 'Jogada de Carlsen vs Anand (Mundial 2013 Jogo 2), permitindo 8.Ce5 Bh7.' },
          { uci: 'g8f6', san: 'Nf6', tier: 'acceptable', reason: 'Desenvolvimento natural, exigindo atenção a Ce5.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Variante do Avanço (Mais jogada entre Mestres)',
        championRef: 'Carlsen, Firouzja e Nepomniachtchi em torneios de elite',
        fromPly: 4,
        uci: ['e4e5', 'c8f5', 'g1f3', 'e7e6', 'f1e2', 'c6c5'],
        comments: [
          'Variante do Avanço (3.e5): a escolha moderna #1 das Brancas para ganhar espaço.',
          'Antes de jogar ...e6, você tira o bispo para f5 fora da cadeia de peões!',
          'Desenvolvimento sólido defendendo d4.',
          'Solidifica o centro e prepara o golpe libertador ...c5.',
          'Sistema Short: desenvolve calmamente preparando roque curto.',
          'Golpe temático obrigatório na Caro-Kann do Avanço: ataca a base d4 da cadeia branca.'
        ]
      },
      {
        name: 'Anand vs Carlsen — Mundial 2013 (Jogo 2)',
        championRef: 'Viswanathan Anand vs Magnus Carlsen, Chennai 2013',
        fromPly: 13,
        uci: ['e7e6', 'f3e5', 'g6h7', 'f1d3', 'h7d3', 'd1d3'],
        comments: [
          'Carlsen joga 7...e6, convidando 8.Ce5 com confiança total na solidez da posição.',
          'Anand ocupa o posto avançado central atacando o bispo.',
          'O bispo recua para a casa h7 criada previamente por ...h6.',
          'Anand propõe a troca do poderoso bispo de casas claras.',
          'Carlsen troca sem problemas, evitando que o bispo fique passivo.',
          'Posição clássica equilibrada do Mundial 2013.'
        ]
      },
      {
        name: 'Ataque Panov (3.exd5 cxd5 4.c4)',
        championRef: 'Mikhail Botvinnik e especialistas táticos',
        fromPly: 4,
        uci: ['e4d5', 'c6d5', 'c2c4', 'g8f6', 'b1c3', 'b8c6'],
        comments: [
          'Variante das Trocas: esclarece o centro cedo.',
          'Recaptura mantendo estrutura central equilibrada.',
          'Ataque Panov! Pressiona imediatamente d5 buscando jogo aberto com peão isolado.',
          'Desenvolve o cavalo reforçando d5.',
          'Aumenta a pressão sobre o centro preto.',
          'Desenvolve ativamente visando controlar d4.'
        ]
      },
      {
        name: 'Variante Karpov (4...Cd7)',
        championRef: 'Anatoly Karpov — Campeão Mundial 1975–1985',
        fromPly: 7,
        uci: ['b8d7', 'g1f3', 'g8f6', 'e4f6', 'd7f6'],
        comments: [
          'Variante Karpov: prepara ...Cgf6 sem permitir peões dobrados em f6.',
          'Desenvolve controlando e5.',
          'Desafia diretamente o cavalo centralizado de e4.',
          'Troca cavalos com xeque para manter iniciativa.',
          'Recaptura de cavalo mantendo uma estrutura cristalina.'
        ]
      }
    ]
  },

  {
    id: 'sicilian-defense',
    coverImg: 'img/openings/sicilian-defense.svg',
    name: 'Defesa Siciliana',
    shortName: 'Defesa Siciliana',
    eco: 'B90',
    side: 'b',
    style: 'Agressiva',
    summary:
      'A defesa mais jogada e combativa contra 1.e4 em todos os níveis de torneio (15–18% das partidas Masters). Cria assimetria imediata e luta pela vitória de Pretas.',
    cardMatchup: {
      type: 'good',
      label: 'Boa contra',
      shortTargets: '1. e4 (Italiana, Ruy López)',
      fullTargets: '1. e4 — Abertura Italiana, Ruy López e setups calmos',
      note: 'Corta a simetria de 1...e5, conquista a coluna semiaberta c e gera contra-jogo imediato para vencer de Pretas.'
    },
    studyBasis: {
      masterFreq: '~15% a 18% de todas as partidas 1.e4 em Masters (#1 absoluta)',
      winDrawLoss: { w: 39, d: 37, b: 24 },
      championshipGames: [
        'Magnus Carlsen vs Fabiano Caruana — Mundial 2018 (Sveshnikov)',
        'Garry Kasparov vs Anatoly Karpov — Mundiais 1985–1990 (Najdorf / Scheveningen)',
        'Bobby Fischer vs Boris Spassky — Mundial 1972 (Najdorf)'
      ],
      notablePlayers: ['Garry Kasparov', 'Bobby Fischer', 'Magnus Carlsen', 'Maxime Vachier-Lagrave'],
      whyItsReal:
        'A Siciliana entrega a maior taxa de vitórias das Pretas contra 1.e4 na base Masters (~24%) porque troca um peão lateral (c) pelo peão central (d) branco, dando às Pretas maioria central e a coluna c aberta.',
      mainPlans: {
        w: 'Aproveitar a vantagem de desenvolvimento e espaço para lançar ataque direto na ala do rei (f3, Be3, Dd2, g4, O-O-O).',
        b: 'Contrajogo rápido na ala da dama pela coluna c, golpe central ...d5 ou ...b5 e finais favoráveis pela maioria de peões.'
      }
    },
    demoPlies: 10,
    pgn: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6',
    uci: [
      'e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4',
      'g8f6', 'b1c3', 'a7a6', 'c1e3', 'e7e5', 'd4b3', 'c8e6'
    ],
    steps: [
      {
        uci: 'e2e4', san: 'e4',
        comment: 'As Brancas abrem ocupando o centro com o peão do rei.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Peão da dama.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Abertura Inglesa.' }
        ]
      },
      {
        uci: 'c7c5', san: 'c5',
        comment: 'Define a Defesa Siciliana: você disputa o controle de d4 com um peão lateral, criando desequilíbrio e lutando pela vitória desde o lance 1.',
        alternatives: [
          { uci: 'e7e5', san: 'e5', tier: 'good', reason: 'Jogo aberto clássico.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Defesa Francesa.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Prepara a Siciliana Aberta (3.d4), o teste mais crítico da elite.',
        alternatives: [
          { uci: 'b1c3', san: 'Nc3', tier: 'good', reason: 'Siciliana Fechada: evita teoria pesada.' },
          { uci: 'c2c3', san: 'c3', tier: 'acceptable', reason: 'Variante Alapin: busca formar centro forte com d4.' }
        ]
      },
      {
        uci: 'd7d6', san: 'd6',
        comment: 'Controla e5 e prepara ...Cf6 sem sofrer com e5 imediato — porta de entrada para a Najdorf e o Dragão.',
        alternatives: [
          { uci: 'b8c6', san: 'Nc6', tier: 'good', reason: 'Leva à Sveshnikov (usada por Carlsen no Mundial 2018) ou Rossolimo.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Leva à Taimanov ou Kan.' }
        ]
      },
      {
        uci: 'd2d4', san: 'd4',
        comment: 'Siciliana Aberta: abre o centro para acelerar o desenvolvimento branco.',
        alternatives: [
          { uci: 'f1b5', san: 'Bb5+', tier: 'good', reason: 'Variante de Moscou: sólida e muito usada em torneios modernos.' },
          { uci: 'c2c3', san: 'c3', tier: 'acceptable', reason: 'Transpõe para ideias da Alapin.' }
        ]
      },
      {
        uci: 'c5d4', san: 'cxd4',
        comment: 'Troca obrigatória e vantajosa: elimina um peão central branco e abre a coluna c para suas torres.',
        alternatives: [
          { uci: 'g8f6', san: 'Nf6', tier: 'acceptable', reason: 'Ataca e4 antes de capturar em d4.' }
        ]
      },
      {
        uci: 'f3d4', san: 'Nxd4',
        comment: 'Centraliza o cavalo branco com excelente alcance.',
        alternatives: [
          { uci: 'd1d4', san: 'Qxd4', tier: 'acceptable', reason: 'Variante Chekhover.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Desenvolve atacando e4 com ganho de tempo, forçando 5.Cc3.',
        alternatives: [
          { uci: 'b8c6', san: 'Nc6', tier: 'good', reason: 'Desenvolvimento ativo pressionando d4.' },
          { uci: 'a7a6', san: 'a6', tier: 'acceptable', reason: 'Impede Bb5+ antecipadamente.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Defende e4 desenvolvendo harmoniosamente.',
        alternatives: [
          { uci: 'f2f3', san: 'f3', tier: 'good', reason: 'Estrutura Maróczy flexível.' },
          { uci: 'f1d3', san: 'Bd3', tier: 'acceptable', reason: 'Defende e4 preparando roque.' }
        ]
      },
      {
        uci: 'a7a6', san: 'a6',
        comment: 'A famosa Variante Najdorf (favorita de Fischer e Kasparov)! Controla b5 contra Bb5+ e Cdb5, preparando ...e5 ou expansão com ...b5.',
        alternatives: [
          { uci: 'g7g6', san: 'g6', tier: 'good', reason: 'Variante do Dragão: bispo fortíssimo em g7.' },
          { uci: 'b8c6', san: 'Nc6', tier: 'acceptable', reason: 'Siciliana Clássica.' }
        ]
      },
      {
        uci: 'c1e3', san: 'Be3',
        comment: 'Ataque Inglês: a arma moderna mais temida contra a Najdorf (planeja f3, Dd2, g4 e O-O-O).',
        alternatives: [
          { uci: 'f1e2', san: 'Be2', tier: 'good', reason: 'Linha Clássica posicional.' },
          { uci: 'c1g5', san: 'Bg5', tier: 'acceptable', reason: 'Linha tradicional extremamente tática.' }
        ]
      },
      {
        uci: 'e7e5', san: 'e5',
        comment: 'Expulsa o cavalo central branco e conquista espaço imediato no centro.',
        alternatives: [
          { uci: 'e7e6', san: 'e6', tier: 'good', reason: 'Estrutura Scheveningen: muito flexível.' },
          { uci: 'f6g4', san: 'Ng4', tier: 'acceptable', reason: 'Ataca imediatamente o bispo de e3.' }
        ]
      },
      {
        uci: 'd4b3', san: 'Nb3',
        comment: 'Recuo mais preciso: mantém o caminho livre para o plano f3-Dd2-g4.',
        alternatives: [
          { uci: 'd4f3', san: 'Nf3', tier: 'good', reason: 'Recuo sólido mirando d5.' },
          { uci: 'd4f5', san: 'Nf5', tier: 'acceptable', reason: 'Agressivo, mas permite ...d5!.' }
        ]
      },
      {
        uci: 'c8e6', san: 'Be6',
        comment: 'Desenvolve o bispo controlando a casa crucial d5 e preparando ...Cbd7 e ...Be7.',
        alternatives: [
          { uci: 'f8e7', san: 'Be7', tier: 'good', reason: 'Prepara roque rápido.' },
          { uci: 'b8d7', san: 'Nbd7', tier: 'acceptable', reason: 'Desenvolvimento flexível.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Siciliana Sveshnikov (Carlsen — Mundial 2018)',
        championRef: 'Fabiano Caruana vs Magnus Carlsen, Londres 2018',
        fromPly: 3,
        uci: ['b8c6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'e7e5', 'd4b5', 'd7d6'],
        comments: [
          'Carlsen joga 2...Cc6 preparando a Sveshnikov.',
          'Caruana entra na Siciliana Aberta.',
          'Abre a coluna c.',
          'Centraliza o cavalo.',
          'Ataca e4 com ganho de tempo.',
          'Defende e4.',
          'O golpe da Sveshnikov! Ganha espaço imediato aceitando a casa d5 em troca de peças ultra ativas.',
          'O cavalo branco invade b5 visando d6.',
          'Impede Cd6+ e prepara ...a6 e ...f5 — sistema com o qual Carlsen dominou em 2018.'
        ]
      },
      {
        name: 'Variante do Dragão (Ataque Iugoslavo)',
        championRef: 'Garry Kasparov vs Viswanathan Anand, Mundial 1995',
        fromPly: 9,
        uci: ['g7g6', 'c1e3', 'f8g7', 'f2f3', 'e8g8', 'd1d2'],
        comments: [
          'Inicia o Dragão preparando o fianqueto em g7.',
          'Ataque Iugoslavo: a resposta mais incisiva.',
          'O bispo do Dragão rasga a grande diagonal h8-a1.',
          'Reforça e4 e impede ...Cg4.',
          'Rei preto protegido; prepara ...Cc6 e contrajogo na coluna c.',
          'Prepara O-O-O e Bh6 em uma batalha tática de ataques opostos.'
        ]
      },
      {
        name: 'Siciliana Alapin (2.c3)',
        championRef: 'Arma prática muito comum de 1500 a 2600 Elo',
        fromPly: 2,
        uci: ['c2c3', 'g8f6', 'e4e5', 'f6d5', 'd2d4'],
        comments: [
          'Alapin: evita a teoria da Aberta preparando um centro sólido com d4.',
          'Melhor resposta prática das Pretas: contra-ataca e4 de imediato.',
          'Ganha espaço expulsando o cavalo.',
          'Centraliza o cavalo pressionando o centro branco.',
          'As Brancas constroem centro amplo; as Pretas golpeiam com ...cxd4 e ...d6.'
        ]
      }
    ]
  },

  {
    id: 'queens-gambit',
    coverImg: 'img/openings/queens-gambit.svg',
    name: 'Gambito da Dama',
    shortName: 'Gambito da Dama',
    eco: 'D37',
    side: 'w',
    style: 'Clássica',
    summary:
      'A família de aberturas mais jogada acima de 2500 Elo (~7–9,5% de todas as partidas Masters). Combina controle central clássico, segurança estrutural e pressão duradoura.',
    cardMatchup: {
      type: 'bad',
      label: 'Ruim contra',
      shortTargets: 'Defesa Eslava e QGD (2... c6 / e6)',
      fullTargets: 'Defesa Eslava (2... c6) e Gambito da Dama Recusado (2... e6)',
      note: 'Neutralizam a pressão em d5 sem ceder o centro e levam a ~45% de empates sólidos em jogos de mestres.'
    },
    studyBasis: {
      masterFreq: '~7% a 9,5% de todas as partidas Masters (#1 estruturada em Super-GM)',
      winDrawLoss: { w: 37, d: 50, b: 13 },
      championshipGames: [
        'Anatoly Karpov vs Garry Kasparov — Mundiais 1984–1990 (Ortodoxa / Tartakower)',
        'Magnus Carlsen vs Viswanathan Anand — Mundial 2013 (Jogo 5)',
        'José Raúl Capablanca vs Alexander Alekhine — Mundial 1927 (32 das 34 partidas!)'
      ],
      notablePlayers: ['Magnus Carlsen', 'Anatoly Karpov', 'Ding Liren', 'Gukesh D.'],
      whyItsReal:
        'Em bancos Masters, o Gambito da Dama dá às Brancas ~37% de vitórias contra apenas ~13% de derrotas. As Brancas lutam pelo centro sem expor o rei a ataques arriscados.',
      mainPlans: {
        w: 'Pressionar d5, desenvolver com harmonia, explorar o ataque de minorias (b4-b5) na ala da dama ou romper com e4.',
        b: 'Sustentar d5 solidamente, liberar o bispo de c8 e buscar igualdade com as rupturas ...c5 ou ...e5.'
      }
    },
    demoPlies: 8,
    pgn: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7 7. Rc1 c6',
    uci: [
      'd2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c1g5',
      'f8e7', 'e2e3', 'e8g8', 'g1f3', 'b8d7', 'a1c1', 'c7c6'
    ],
    steps: [
      {
        uci: 'd2d4', san: 'd4',
        comment: 'Ocupa o centro com o peão da dama, já protegido naturalmente pela dama em d1.',
        alternatives: [
          { uci: 'e2e4', san: 'e4', tier: 'good', reason: 'Peão do rei clássico.' },
          { uci: 'g1f3', san: 'Nf3', tier: 'acceptable', reason: 'Abertura Réti.' }
        ]
      },
      {
        uci: 'd7d5', san: 'd5',
        comment: 'As Pretas respondem disputando diretamente o centro.',
        alternatives: [
          { uci: 'g8f6', san: 'Nf6', tier: 'good', reason: 'Defesas Índias: abordagem flexível.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Pode transpor ao Recusado.' }
        ]
      },
      {
        uci: 'c2c4', san: 'c4',
        comment: 'O Gambito da Dama! Oferece o peão lateral c4 para desviar o peão central preto de d5 e dominar o centro com e4.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Desenvolvimento clássico antes de c4.' },
          { uci: 'c1f4', san: 'Bf4', tier: 'acceptable', reason: 'Transpõe para o Sistema de Londres.' }
        ]
      },
      {
        uci: 'e7e6', san: 'e6',
        comment: 'Gambito da Dama Recusado: a resposta mais clássica e sólida em Campeonatos Mundiais.',
        alternatives: [
          { uci: 'c7c6', san: 'c6', tier: 'good', reason: 'Defesa Eslava: sustenta d5 mantendo o bispo de c8 livre.' },
          { uci: 'd5c4', san: 'dxc4', tier: 'acceptable', reason: 'Gambito da Dama Aceito: jogo ativo de peças.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Aumenta a pressão sobre d5 e controla e4.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Ordem muito comum usada por Carlsen e Ding.' },
          { uci: 'c4d5', san: 'cxd5', tier: 'acceptable', reason: 'Variante das Trocas: estrutura de Carlsbad.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Desenvolve o cavalo reforçando a defesa do ponto central d5.',
        alternatives: [
          { uci: 'f8e7', san: 'Be7', tier: 'good', reason: 'Ordem moderna para evitar a cravada imediata em f6.' },
          { uci: 'c7c6', san: 'c6', tier: 'acceptable', reason: 'Defesa Semieslava.' }
        ]
      },
      {
        uci: 'c1g5', san: 'Bg5',
        comment: 'Crava o cavalo de f6 e aumenta a pressão indireta sobre d5.',
        alternatives: [
          { uci: 'c4d5', san: 'cxd5', tier: 'good', reason: 'Variante das Trocas visando o ataque de minorias.' },
          { uci: 'g1f3', san: 'Nf3', tier: 'acceptable', reason: 'Desenvolvimento clássico flexível.' }
        ]
      },
      {
        uci: 'f8e7', san: 'Be7',
        comment: 'Desfaz a cravada sobre a dama e prepara o roque curto.',
        alternatives: [
          { uci: 'b8d7', san: 'Nd7', tier: 'good', reason: 'Defende f6 e arma a clássica armadilha do Elefante contra Cxd5?.' },
          { uci: 'h7h6', san: 'h6', tier: 'acceptable', reason: 'Questiona o bispo imediatamente.' }
        ]
      },
      {
        uci: 'e2e3', san: 'e3',
        comment: 'Consolida o centro e abre caminho para o bispo de f1.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Desenvolvimento natural antes de e3.' },
          { uci: 'c4d5', san: 'cxd5', tier: 'acceptable', reason: 'Esclarece a estrutura central.' }
        ]
      },
      {
        uci: 'e8g8', san: 'O-O',
        comment: 'Coloca o rei preto em segurança.',
        alternatives: [
          { uci: 'h7h6', san: 'h6', tier: 'good', reason: 'Empurra o bispo para h4 preparando Tartakower/Lasker.' },
          { uci: 'b8d7', san: 'Nbd7', tier: 'acceptable', reason: 'Prepara ...c6.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Completa o desenvolvimento dos cavalos controlando e5.',
        alternatives: [
          { uci: 'a1c1', san: 'Rc1', tier: 'good', reason: 'Ativa a torre na coluna c estratégica.' },
          { uci: 'd1c2', san: 'Qc2', tier: 'acceptable', reason: 'Pressiona a coluna c e apoia e4.' }
        ]
      },
      {
        uci: 'b8d7', san: 'Nbd7',
        comment: 'Desenvolve sem bloquear o peão de c7.',
        alternatives: [
          { uci: 'h7h6', san: 'h6', tier: 'good', reason: 'Linha Karpov–Kasparov: prepara ...b6 (Tartakower).' },
          { uci: 'b7b6', san: 'b6', tier: 'acceptable', reason: 'Ativa o bispo em b7.' }
        ]
      },
      {
        uci: 'a1c1', san: 'Rc1',
        comment: 'Lance clássico de espera: ativa a torre na coluna c antes de mover o bispo de f1 (evitando perder tempo após ...dxc4).',
        alternatives: [
          { uci: 'd1c2', san: 'Qc2', tier: 'good', reason: 'Apoia e4 e mira a diagonal b1-h7.' },
          { uci: 'f1d3', san: 'Bd3', tier: 'acceptable', reason: 'Desenvolve diretamente para rocar.' }
        ]
      },
      {
        uci: 'c7c6', san: 'c6',
        comment: 'Posição Ortodoxa: solidifica d5 preparando a liberação com ...dxc4 e ...Cd5.',
        alternatives: [
          { uci: 'b7b6', san: 'b6', tier: 'good', reason: 'Prepara ...Bb7.' },
          { uci: 'a7a6', san: 'a6', tier: 'acceptable', reason: 'Prepara ...dxc4 e ...b5.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Variante Tartakower (Karpov vs Kasparov)',
        championRef: 'Anatoly Karpov vs Garry Kasparov — Mundiais 1984–1985',
        fromPly: 11,
        uci: ['h7h6', 'g5h4', 'b7b6', 'c4d5', 'f6d5', 'h4e7', 'd8e7'],
        comments: [
          'Karpov e Kasparov disputaram esta linha dezenas de vezes: questiona o bispo primeiro.',
          'Mantém a cravada.',
          'Defesa Tartakower: resolve o problema do bispo de c8 fianquetando em b7.',
          'As Brancas esclarecem a tensão central.',
          'Recaptura de cavalo buscando simplificações saudáveis.',
          'Troca o par de bispos de casas escuras.',
          'Posição clássica de batalha estratégica de altíssimo nível.'
        ]
      },
      {
        name: 'Defesa Eslava (2...c6)',
        championRef: 'Vladimir Kramnik vs Veselin Topalov — Mundial 2006',
        fromPly: 3,
        uci: ['c7c6', 'g1f3', 'g8f6', 'b1c3', 'd5c4', 'a2a4', 'c8f5'],
        comments: [
          'Defesa Eslava: sustenta d5 sem prender o bispo de c8.',
          'Desenvolvimento clássico.',
          'Apoia d5 e controla e4.',
          'Aumenta a pressão no centro.',
          'Captura em c4 preparando ...Bf5.',
          'Impede ...b5 mantendo chance de recuperar c4.',
          'O bispo sai livremente fora da cadeia — sonho das Pretas na Eslava!'
        ]
      },
      {
        name: 'Gambito da Dama Aceito (2...dxc4)',
        championRef: 'Garry Kasparov e Viswanathan Anand',
        fromPly: 3,
        uci: ['d5c4', 'g1f3', 'g8f6', 'e2e3', 'e7e6', 'f1c4'],
        comments: [
          'Aceita o peão temporariamente para ganhar desenvolvimento livre.',
          'Impede ...e5 e prepara recuperar c4.',
          'Desenvolve com rapidez.',
          'Ataca c4 com o bispo.',
          'Libera o bispo de f8 preparando ...c5.',
          'As Brancas recuperam o peão com boa iniciativa central.'
        ]
      }
    ]
  },

  {
    id: 'ruy-lopez',
    coverImg: 'img/openings/ruy-lopez.svg',
    name: 'Abertura Espanhola (Ruy López)',
    shortName: 'Abertura Espanhola',
    eco: 'C88',
    side: 'w',
    style: 'Clássica',
    summary:
      'O pilar histórico dos jogos abertos 1.e4 e5 (~5–6% Masters). Usada por praticamente todos os Campeões Mundiais por criar pressão posicional profunda sobre o centro preto.',
    cardMatchup: {
      type: 'bad',
      label: 'Ruim contra',
      shortTargets: 'Defesa Berlim (3... Cf6)',
      fullTargets: 'Defesa Berlim (3... Cf6) e Variante Marshall',
      note: 'A Berlim troca damas cedo ("Muro de Berlim") e derruba as vitórias das Brancas para apenas ~31% na elite.'
    },
    studyBasis: {
      masterFreq: '~5% a 6% de todas as partidas Masters (#1 resposta contra 1...e5)',
      winDrawLoss: { w: 36, d: 53, b: 11 },
      championshipGames: [
        'Bobby Fischer vs Boris Spassky — Mundial 1972 (Espanhola Fechada)',
        'Garry Kasparov vs Vladimir Kramnik — Mundial 2000 (Defesa Berlim)',
        'Ian Nepomniachtchi vs Magnus Carlsen — Mundial 2021 (Anti-Marshall)'
      ],
      notablePlayers: ['Bobby Fischer', 'Magnus Carlsen', 'Ian Nepomniachtchi', 'Anatoly Karpov'],
      whyItsReal:
        'A Ruy López tem uma das menores taxas de derrota para as Brancas em toda a teoria (~11% Masters), porque combina desenvolvimento ultrarrápido (roque no lance 5) com pressão duradoura sobre e5.',
      mainPlans: {
        w: 'Completar o roque, proteger e4 com Te1, preparar c3 + d4 e manobrar o cavalo Cbd2-f1-g3 visando a ala do rei.',
        b: 'Na Fechada: sustentar e5 com ...d6 e contra-atacar com ...Ca5 e ...c5. Na Berlim: trocar damas e segurar o final sólido.'
      }
    },
    demoPlies: 8,
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O',
    uci: [
      'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6',
      'e1g1', 'f8e7', 'f1e1', 'b7b5', 'a4b3', 'd7d6', 'c2c3', 'e8g8'
    ],
    steps: [
      {
        uci: 'e2e4', san: 'e4',
        comment: 'Ocupa o centro e abre linhas imediatas para o bispo de f1 e a dama.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Peão da dama.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Abertura Inglesa.' }
        ]
      },
      {
        uci: 'e7e5', san: 'e5',
        comment: 'As Pretas disputam o centro simetricamente.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Defesa Siciliana.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Defesa Francesa.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Desenvolve atacando o peão de e5 imediatamente.',
        alternatives: [
          { uci: 'b1c3', san: 'Nc3', tier: 'good', reason: 'Abertura de Viena.' },
          { uci: 'f1c4', san: 'Bc4', tier: 'acceptable', reason: 'Abertura do Bispo.' }
        ]
      },
      {
        uci: 'b8c6', san: 'Nc6',
        comment: 'Defende e5 desenvolvendo o cavalo.',
        alternatives: [
          { uci: 'g8f6', san: 'Nf6', tier: 'good', reason: 'Defesa Petrov (Caruana no Mundial 2018).' },
          { uci: 'd7d6', san: 'd6', tier: 'acceptable', reason: 'Defesa Philidor.' }
        ]
      },
      {
        uci: 'f1b5', san: 'Bb5',
        comment: 'Define a Abertura Espanhola (Ruy López)! Pressiona o defensor de e5 e libera o roque curto no lance seguinte.',
        alternatives: [
          { uci: 'f1c4', san: 'Bc4', tier: 'good', reason: 'Abertura Italiana.' },
          { uci: 'd2d4', san: 'd4', tier: 'acceptable', reason: 'Abertura Escocesa.' }
        ]
      },
      {
        uci: 'a7a6', san: 'a6',
        comment: 'Defesa Morphy: questiona o bispo imediatamente para ter ...b5 disponível depois.',
        alternatives: [
          { uci: 'g8f6', san: 'Nf6', tier: 'good', reason: 'Defesa Berlim: a "muralha" que derrubou Kasparov em 2000.' },
          { uci: 'f8c5', san: 'Bc5', tier: 'acceptable', reason: 'Defesa Clássica.' }
        ]
      },
      {
        uci: 'b5a4', san: 'Ba4',
        comment: 'Preserva o valioso bispo espanhol mantendo pressão na diagonal a4-e8.',
        alternatives: [
          { uci: 'b5c6', san: 'Bxc6', tier: 'good', reason: 'Variante das Trocas (usada por Bobby Fischer!).' },
          { uci: 'b5e2', san: 'Be2', tier: 'acceptable', reason: 'Recuo sólido menos ambicioso.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Desenvolve atacando e4 com tempo.',
        alternatives: [
          { uci: 'd7d6', san: 'd6', tier: 'good', reason: 'Steinitz Diferida.' },
          { uci: 'b7b5', san: 'b5', tier: 'acceptable', reason: 'Empurra o bispo já para b3.' }
        ]
      },
      {
        uci: 'e1g1', san: 'O-O',
        comment: 'Roque imediato! Se as Pretas capturarem e4, Te1 e d4 recuperam o peão com grande vantagem de desenvolvimento.',
        alternatives: [
          { uci: 'd2d3', san: 'd3', tier: 'good', reason: 'Defende e4 evitando a Espanhola Aberta.' },
          { uci: 'd1e2', san: 'Qe2', tier: 'acceptable', reason: 'Ataque Worrall.' }
        ]
      },
      {
        uci: 'f8e7', san: 'Be7',
        comment: 'Espanhola Fechada: bloqueia a coluna e prepara o roque.',
        alternatives: [
          { uci: 'f6e4', san: 'Nxe4', tier: 'good', reason: 'Espanhola Aberta: ativa e tática.' },
          { uci: 'b7b5', san: 'b5', tier: 'acceptable', reason: 'Arkhangelsk.' }
        ]
      },
      {
        uci: 'f1e1', san: 'Re1',
        comment: 'Defende e4 definitivamente e agora ameaça de verdade Bxc6 seguido de Cxe5.',
        alternatives: [
          { uci: 'd2d3', san: 'd3', tier: 'good', reason: 'Anti-Marshall sólida.' },
          { uci: 'b1c3', san: 'Nc3', tier: 'acceptable', reason: 'Desenvolvimento clássico.' }
        ]
      },
      {
        uci: 'b7b5', san: 'b5',
        comment: 'Quebra a cravada ganhando espaço na ala da dama.',
        alternatives: [
          { uci: 'd7d6', san: 'd6', tier: 'good', reason: 'Defende e5 diretamente.' },
          { uci: 'e8g8', san: 'O-O', tier: 'acceptable', reason: 'Permite c3 e d4 rápido.' }
        ]
      },
      {
        uci: 'a4b3', san: 'Bb3',
        comment: 'O bispo espanhol assume sua diagonal dos sonhos mirando f7.',
        alternatives: []
      },
      {
        uci: 'd7d6', san: 'd6',
        comment: 'Sustenta e5 solidamente e libera o bispo de c8.',
        alternatives: [
          { uci: 'e8g8', san: 'O-O', tier: 'good', reason: 'Convida o famoso Ataque Marshall (8.c3 d5!).' },
          { uci: 'c8b7', san: 'Bb7', tier: 'acceptable', reason: 'Ativa o bispo na grande diagonal.' }
        ]
      },
      {
        uci: 'c2c3', san: 'c3',
        comment: 'Prepara o grande centro com d4 e garante a casa de fuga c2 para o bispo.',
        alternatives: [
          { uci: 'a2a4', san: 'a4', tier: 'good', reason: 'Anti-Marshall clássico pressionando b5.' },
          { uci: 'h2h3', san: 'h3', tier: 'acceptable', reason: 'Evita ...Bg4.' }
        ]
      },
      {
        uci: 'e8g8', san: 'O-O',
        comment: 'Posição-mãe da Espanhola Fechada: base de centenas de partidas de Campeonatos Mundiais.',
        alternatives: [
          { uci: 'c6a5', san: 'Na5', tier: 'good', reason: 'Plano Chigorin preparando ...c5.' },
          { uci: 'c8g4', san: 'Bg4', tier: 'acceptable', reason: 'Crava o cavalo de f3.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Defesa Berlim (Kramnik vs Kasparov — Mundial 2000)',
        championRef: 'Garry Kasparov vs Vladimir Kramnik, Londres 2000',
        fromPly: 5,
        uci: ['g8f6', 'e1g1', 'f6e4', 'd2d4', 'e4d6', 'b5c6', 'd7c6', 'd4e5', 'd6f5', 'd1d8', 'e8d8'],
        comments: [
          'Defesa Berlim: a arma que parou Garry Kasparov no Mundial 2000!',
          'As Brancas rocam rapidamente.',
          'Captura em e4 entrando na linha crítica.',
          'Abre a coluna e para atacar o centro.',
          'Recua o cavalo atacando o bispo de b5.',
          'Troca o bispo pelo cavalo.',
          'Recaptura abrindo a diagonal do bispo.',
          'Recupera o peão central.',
          'O cavalo encontra excelente casa em f5.',
          'Troca de damas característica do "Muro de Berlim".',
          'O famoso final da Berlim: estrutura dobrada das Pretas compensada pelo par de bispos!'
        ]
      },
      {
        name: 'Espanhola Aberta (5...Cxe4)',
        championRef: 'Viktor Korchnoi, Anand e Nepomniachtchi',
        fromPly: 9,
        uci: ['f6e4', 'd2d4', 'b7b5', 'a4b3', 'd7d5', 'd4e5', 'c8e6'],
        comments: [
          'Espanhola Aberta: jogo muito ativo e tático para as Pretas.',
          'Abre imediatamente o centro aproveitando o rei preto em e8.',
          'Expulsa o bispo ganhando espaço.',
          'Mantém o bispo ativo apontando para d5 e f7.',
          'Estabiliza o cavalo em e4 com espaço central.',
          'Recupera o peão mantendo forte presença em e5.',
          'Defende d5 solidamente completando a estrutura da Aberta.'
        ]
      },
      {
        name: 'Variante das Trocas (Bobby Fischer)',
        championRef: 'Bobby Fischer — Olimpíada de Havana 1966 / Mundial 1972',
        fromPly: 6,
        uci: ['b5c6', 'd7c6', 'e1g1', 'f7f6', 'd2d4'],
        comments: [
          'Fischer popularizou 4.Bxc6 para criar uma maioria de peões 4 contra 3 na ala do rei!',
          'Recaptura liberando dama e bispo.',
          'Roque rápido (evitando 4.Cxe5? Dd4!).',
          'Defesa moderna e sólida de e5.',
          'Abre o centro visando um final vencedor para as Brancas.'
        ]
      }
    ]
  },

  {
    id: 'italian-game',
    coverImg: 'img/openings/italian-game.svg',
    name: 'Abertura Italiana',
    shortName: 'Italiana',
    eco: 'C54',
    side: 'w',
    style: 'Clássica',
    summary:
      'Ressuscitada por Magnus Carlsen na era moderna (~5% entre Mestres). Com 3.Bc4 e o plano c3-d3 (Jogo Muito Calmo), evita empates forçados da Berlim e gera batalhas estratégicas riquíssimas.',
    cardMatchup: {
      type: 'bad',
      label: 'Ruim contra',
      shortTargets: 'Dois Cavalos (3... Cf6) e Siciliana',
      fullTargets: 'Defesa dos Dois Cavalos (3... Cf6) e Defesa Siciliana (1... c5)',
      note: '1...c5 impede a Italiana no lance 1; já 3...Cf6 ataca e4 imediatamente e tira o plano tranquilo das Brancas.'
    },
    studyBasis: {
      masterFreq: '~5% das partidas Masters (escolha favorita moderna contra 1...e5)',
      winDrawLoss: { w: 38, d: 48, b: 14 },
      championshipGames: [
        'Magnus Carlsen vs Fabiano Caruana — Mundial 2018',
        'Ding Liren vs Gukesh D. — Mundial 2024 (Jogo 2)',
        'Magnus Carlsen vs Ian Nepomniachtchi — Mundial 2021'
      ],
      notablePlayers: ['Magnus Carlsen', 'Wesley So', 'Hikaru Nakamura', 'Gukesh D.'],
      whyItsReal:
        'Com a Defesa Berlim neutralizando a Ruy López na super-elite, GMs migraram em massa para a Italiana (c3 + d3), que mantém todas as peças no tabuleiro e oferece planos claros de ataque.',
      mainPlans: {
        w: 'Consolidar com c3, d3, O-O, Re1, manobrar Cbd2-f1-g3 e preparar o avanço d4 no momento perfeito.',
        b: 'Garantir refúgio ao bispo com ...a6/...Ba7, rocar rápido e buscar contrajogo com ...d5 ou pressão em f2.'
      }
    },
    demoPlies: 8,
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O a6 7. Bb3 O-O',
    uci: [
      'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3',
      'g8f6', 'd2d3', 'd7d6', 'e1g1', 'a7a6', 'c4b3', 'e8g8'
    ],
    steps: [
      {
        uci: 'e2e4', san: 'e4',
        comment: 'Controla o centro e libera rapidamente bispo e dama.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Peão da dama.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Abertura Inglesa.' }
        ]
      },
      {
        uci: 'e7e5', san: 'e5',
        comment: 'Resposta simétrica disputando o centro.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Defesa Siciliana.' },
          { uci: 'c7c6', san: 'c6', tier: 'acceptable', reason: 'Defesa Caro-Kann.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Desenvolve atacando e5.',
        alternatives: [
          { uci: 'f1c4', san: 'Bc4', tier: 'good', reason: 'Abertura do Bispo.' },
          { uci: 'b1c3', san: 'Nc3', tier: 'acceptable', reason: 'Abertura de Viena.' }
        ]
      },
      {
        uci: 'b8c6', san: 'Nc6',
        comment: 'Defende e5 desenvolvendo uma peça ao centro.',
        alternatives: [
          { uci: 'g8f6', san: 'Nf6', tier: 'good', reason: 'Defesa Petrov.' },
          { uci: 'd7d6', san: 'd6', tier: 'acceptable', reason: 'Defesa Philidor.' }
        ]
      },
      {
        uci: 'f1c4', san: 'Bc4',
        comment: 'Define a Abertura Italiana! Mira imediatamente o ponto mais vulnerável das Pretas (f7) e evita a Defesa Berlim.',
        alternatives: [
          { uci: 'f1b5', san: 'Bb5', tier: 'good', reason: 'Ruy López.' },
          { uci: 'd2d4', san: 'd4', tier: 'acceptable', reason: 'Abertura Escocesa.' }
        ]
      },
      {
        uci: 'f8c5', san: 'Bc5',
        comment: 'Jogo Calmo (Giuoco Piano): desenvolve o bispo para a melhor diagonal mirando f2.',
        alternatives: [
          { uci: 'g8f6', san: 'Nf6', tier: 'good', reason: 'Defesa dos Dois Cavalos: mais tática e ativa.' },
          { uci: 'f8e7', san: 'Be7', tier: 'acceptable', reason: 'Defesa Húngara.' }
        ]
      },
      {
        uci: 'c2c3', san: 'c3',
        comment: 'Lance fundamental da Italiana moderna: prepara d4 e abre o corredor b3-c2 para preservar seu bispo.',
        alternatives: [
          { uci: 'd2d3', san: 'd3', tier: 'good', reason: 'Ordem tranquila que transpõe após c3.' },
          { uci: 'b2b4', san: 'b4', tier: 'acceptable', reason: 'Gambito Evans: sacrifício romântico para ataque veloz!' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Contra-ataca o peão de e4 com desenvolvimento rápido.',
        alternatives: [
          { uci: 'd7d6', san: 'd6', tier: 'good', reason: 'Protege e5 calmamente.' },
          { uci: 'd8e7', san: 'Qe7', tier: 'acceptable', reason: 'Mantém o centro fechado.' }
        ]
      },
      {
        uci: 'd2d3', san: 'd3',
        comment: 'Jogo Muito Calmo (esquema favorito de Magnus Carlsen): defende e4 e prepara um aperto posicional lento e letal.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Jogo Calmo Clássico: abre o centro imediatamente.' },
          { uci: 'e1g1', san: 'O-O', tier: 'acceptable', reason: 'Roque imediato.' }
        ]
      },
      {
        uci: 'd7d6', san: 'd6',
        comment: 'Sustenta e5 e libera o bispo de c8.',
        alternatives: [
          { uci: 'a7a6', san: 'a6', tier: 'good', reason: 'Cria a casa a7 para o bispo.' },
          { uci: 'e8g8', san: 'O-O', tier: 'acceptable', reason: 'Roque rápido.' }
        ]
      },
      {
        uci: 'e1g1', san: 'O-O',
        comment: 'Coloca o rei em segurança e prepara Re1 e Cbd2-f1-g3.',
        alternatives: [
          { uci: 'c4b3', san: 'Bb3', tier: 'good', reason: 'Salva o bispo preventivamente.' },
          { uci: 'b1d2', san: 'Nbd2', tier: 'acceptable', reason: 'Inicia manobra de cavalo.' }
        ]
      },
      {
        uci: 'a7a6', san: 'a6',
        comment: 'Garante refúgio em a7 para o bispo italiano das Pretas.',
        alternatives: [
          { uci: 'e8g8', san: 'O-O', tier: 'good', reason: 'Roque curto.' },
          { uci: 'h7h6', san: 'h6', tier: 'acceptable', reason: 'Impede Bg5.' }
        ]
      },
      {
        uci: 'c4b3', san: 'Bb3',
        comment: 'Preserva o bispo de casas claras longe de ...Ca5.',
        alternatives: [
          { uci: 'a2a4', san: 'a4', tier: 'good', reason: 'Ganha espaço na ala da dama.' },
          { uci: 'f1e1', san: 'Re1', tier: 'acceptable', reason: 'Linha exata de Magnus Carlsen.' }
        ]
      },
      {
        uci: 'e8g8', san: 'O-O',
        comment: 'Ambos os lados prontos para ricas manobras de meio-jogo.',
        alternatives: [
          { uci: 'c5a7', san: 'Ba7', tier: 'good', reason: 'Recuo preventivo do bispo.' },
          { uci: 'h7h6', san: 'h6', tier: 'acceptable', reason: 'Evita Bg5.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Defesa dos Dois Cavalos (3...Cf6)',
        championRef: 'Carlsen, Nepomniachtchi e clássicos táticos',
        fromPly: 5,
        uci: ['g8f6', 'd2d3', 'f8c5', 'c2c3', 'd7d6'],
        comments: [
          'Ataca e4 imediatamente sem mover o bispo.',
          'Defende e4 mantendo a luta posicional moderna.',
          'Desenvolve o bispo para sua melhor diagonal.',
          'Prepara d4 e cria recuo para o bispo.',
          'Transpõe para uma estrutura italiana moderna e rica.'
        ]
      },
      {
        name: 'Gambito Evans (4.b4)',
        championRef: 'Garry Kasparov (Riga 1995 vs Anand) e Paul Morphy',
        fromPly: 6,
        uci: ['b2b4', 'c5b4', 'c2c3', 'b4a5', 'd2d4'],
        comments: [
          'Gambito Evans! Kasparov reviveu essa bomba contra Anand em 1995!',
          'Aceita o peão.',
          'Ataca o bispo ganhando tempo para dominar o centro.',
          'Recuo principal mantendo pressão sobre c3.',
          'Explode o centro com iniciativa feroz.'
        ]
      }
    ]
  },

  {
    id: 'catalan-opening',
    coverImg: 'img/openings/catalan-opening.svg',
    name: 'Abertura Catalã',
    shortName: 'Catalã',
    eco: 'E06',
    side: 'w',
    style: 'Posicional',
    summary:
      'Uma das aberturas de 1.d4 mais temidas da super-elite atual! Combina o Gambito da Dama com o fianqueto devastador do bispo em g2, espremendo a ala da dama preta por toda a partida.',
    cardMatchup: {
      type: 'bad',
      label: 'Ruim contra',
      shortTargets: 'Catalã Aberta (4... dxc4) e Eslava',
      fullTargets: 'Catalã Aberta (4... dxc4) e estrutura Eslava (...c6)',
      note: '4...dxc4 devolve o peão no momento exato para ativar as peças pretas e bloquear a grande diagonal de g2.'
    },
    studyBasis: {
      masterFreq: '~4% a 5% das partidas Masters (top arma moderna de Super-GMs)',
      winDrawLoss: { w: 41, d: 48, b: 11 },
      championshipGames: [
        'Magnus Carlsen vs Ian Nepomniachtchi — Mundial 2021 (Jogos 2 e 6)',
        'Ding Liren vs Ian Nepomniachtchi — Mundial 2023',
        'Vladimir Kramnik vs Veselin Topalov — Mundial 2006'
      ],
      notablePlayers: ['Magnus Carlsen', 'Vladimir Kramnik', 'Ding Liren', 'Anish Giri'],
      whyItsReal:
        'A Catalã possui uma das maiores taxas de vitória das Brancas na base Masters (~41% vs apenas 11% de derrotas) porque o bispo em g2 exerce pressão implacável e quase sem risco na grande diagonal h1-a8.',
      mainPlans: {
        w: 'Manter a diagonal h1-a8 aberta para o bispo de g2, recuperar o peão c4 com tempo (Dc2/Ce5) e dominar casas claras.',
        b: 'Devolver o peão no momento certo para completar o desenvolvimento com ...c5 ou segurar b5-Bb7 sem sofrer taticamente.'
      }
    },
    demoPlies: 10,
    pgn: '1. d4 Nf6 2. c4 e6 3. g3 d5 4. Bg2 Be7 5. Nf3 O-O 6. O-O dxc4 7. Qc2 a6 8. Qxc4 b5',
    uci: [
      'd2d4', 'g8f6', 'c2c4', 'e7e6', 'g2g3', 'd7d5', 'f1g2', 'f8e7',
      'g1f3', 'e8g8', 'e1g1', 'd5c4', 'd1c2', 'a7a6', 'c2c4', 'b7b5'
    ],
    steps: [
      {
        uci: 'd2d4', san: 'd4',
        comment: 'Começa ocupando o centro com o peão da dama.',
        alternatives: [
          { uci: 'c2c4', san: 'c4', tier: 'good', reason: 'Pode transpor à Catalã.' },
          { uci: 'g1f3', san: 'Nf3', tier: 'acceptable', reason: 'Abertura Réti.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'As Pretas controlam e4 mantendo opções abertas.',
        alternatives: [
          { uci: 'd7d5', san: 'd5', tier: 'good', reason: 'Resposta clássica central.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Flexível.' }
        ]
      },
      {
        uci: 'c2c4', san: 'c4',
        comment: 'Amplia o domínio central preparando a estrutura do Gambito da Dama ou Catalã.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Ordem sólida.' },
          { uci: 'c1f4', san: 'Bf4', tier: 'acceptable', reason: 'Sistema de Londres.' }
        ]
      },
      {
        uci: 'e7e6', san: 'e6',
        comment: 'Prepara ...d5 ou ...Bb4.',
        alternatives: [
          { uci: 'g7g6', san: 'g6', tier: 'good', reason: 'Índia do Rei / Grünfeld.' },
          { uci: 'c7c5', san: 'c5', tier: 'acceptable', reason: 'Benoni.' }
        ]
      },
      {
        uci: 'g2g3', san: 'g3',
        comment: 'Lance que define a Abertura Catalã! Prepara o fianqueto do bispo em g2, a peça mais poderosa do tabuleiro branco.',
        alternatives: [
          { uci: 'b1c3', san: 'Nc3', tier: 'good', reason: 'Permite a Nimzo-Índia (...Bb4).' },
          { uci: 'g1f3', san: 'Nf3', tier: 'acceptable', reason: 'Também pode jogar g3 depois.' }
        ]
      },
      {
        uci: 'd7d5', san: 'd5',
        comment: 'Resposta principal da elite: ocupa o centro imediatamente.',
        alternatives: [
          { uci: 'f8b4', san: 'Bb4+', tier: 'good', reason: 'Xeque incômodo para forçar Bd2.' },
          { uci: 'c7c5', san: 'c5', tier: 'acceptable', reason: 'Contesta o centro lateralmente.' }
        ]
      },
      {
        uci: 'f1g2', san: 'Bg2',
        comment: 'O famoso Bispo Catalão assume a grande diagonal mirando d5 e b7!',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Transpõe diretamente após Bg2.' }
        ]
      },
      {
        uci: 'f8e7', san: 'Be7',
        comment: 'Desenvolve com máxima solidez preparando o roque.',
        alternatives: [
          { uci: 'f8b4', san: 'Bb4+', tier: 'good', reason: 'Linha ativa usada em vários torneios de candidatos.' },
          { uci: 'd5c4', san: 'dxc4', tier: 'acceptable', reason: 'Catalã Aberta imediata.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Desenvolve o cavalo e prepara o roque curto.',
        alternatives: [
          { uci: 'd1c2', san: 'Qc2', tier: 'acceptable', reason: 'Protege c4 antecipadamente.' }
        ]
      },
      {
        uci: 'e8g8', san: 'O-O',
        comment: 'Coloca o rei em segurança antes de definir o centro.',
        alternatives: [
          { uci: 'd5c4', san: 'dxc4', tier: 'good', reason: 'Entra na Catalã Aberta.' },
          { uci: 'c7c6', san: 'c6', tier: 'acceptable', reason: 'Catalã Fechada.' }
        ]
      },
      {
        uci: 'e1g1', san: 'O-O',
        comment: 'Roque curto: agora as Brancas estão prontas para pressionar toda a ala da dama.',
        alternatives: [
          { uci: 'd1c2', san: 'Qc2', tier: 'good', reason: 'Evita ...dxc4 mantendo o peão.' }
        ]
      },
      {
        uci: 'd5c4', san: 'dxc4',
        comment: 'Catalã Aberta (jogada por Carlsen e Ding nos Mundiais): cede o centro temporariamente para liberar as peças com ...a6 e ...b5.',
        alternatives: [
          { uci: 'c7c6', san: 'c6', tier: 'good', reason: 'Catalã Fechada: super sólida.' },
          { uci: 'b8d7', san: 'Nbd7', tier: 'acceptable', reason: 'Mantém tensão central.' }
        ]
      },
      {
        uci: 'd1c2', san: 'Qc2',
        comment: 'Recupera c4 de forma natural mantendo o bispo de g2 livre e dominante.',
        alternatives: [
          { uci: 'f3e5', san: 'Ne5', tier: 'good', reason: 'Salto ativo controlando c4.' },
          { uci: 'd1a4', san: 'Qa4', tier: 'acceptable', reason: 'Ataca c4 imediatamente.' }
        ]
      },
      {
        uci: 'a7a6', san: 'a6',
        comment: 'Prepara a expansão ...b5 e o fianqueto ...Bb7 para neutralizar o Bispo Catalão.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Contragolpe imediato no centro.' }
        ]
      },
      {
        uci: 'c2c4', san: 'Qxc4',
        comment: 'Recupera o peão mantendo forte iniciativa e domínio central.',
        alternatives: [
          { uci: 'a2a4', san: 'a4', tier: 'good', reason: 'Impede ...b5 antes de capturar em c4!' }
        ]
      },
      {
        uci: 'b7b5', san: 'b5',
        comment: 'Ganha tempo sobre a dama e prepara ...Bb7 lutando pela grande diagonal.',
        alternatives: [
          { uci: 'b8d7', san: 'Nbd7', tier: 'acceptable', reason: 'Desenvolvimento clássico.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Catalã Fechada (6...c6)',
        championRef: 'Vladimir Kramnik e Ding Liren',
        fromPly: 11,
        uci: ['c7c6', 'd1c2', 'b7b6', 'b1d2', 'c8b7'],
        comments: [
          'Catalã Fechada: sustenta d5 com solidez rochosa.',
          'Controla e4 e defende c4.',
          'Prepara ativar o bispo em b7.',
          'Desenvolve preparando o avanço central e4.',
          'Combate diretamente o Bispo Catalão na grande diagonal.'
        ]
      },
      {
        name: 'Catalã com 4...Bb4+',
        championRef: 'Carlsen vs Nepomniachtchi — Mundial 2021',
        fromPly: 7,
        uci: ['f8b4', 'c1d2', 'b4e7', 'g1f3', 'e8g8'],
        comments: [
          'Xeque sutil para atrair o bispo branco para d2 (onde bloqueia temporariamente a dama).',
          'Bloqueia o xeque mantendo a estrutura limpa.',
          'Recua o bispo agora que Bd2 foi provocado.',
          'Desenvolvimento natural.',
          'Roque rápido com excelente jogo posicional.'
        ]
      }
    ]
  },

  {
    id: 'nimzo-indian',
    coverImg: 'img/openings/nimzo-indian.svg',
    name: 'Defesa Nimzo-Índia',
    shortName: 'Nimzo-Índia',
    eco: 'E32',
    side: 'b',
    style: 'Posicional',
    summary:
      'Considerada por muitos Grandes Mestres a melhor defesa contra 1.d4 (~6–7% Masters). Com 3...Bb4, as Pretas controlam e4 sem comprometer a estrutura e frequentemente dobram os peões brancos.',
    cardMatchup: {
      type: 'good',
      label: 'Boa contra',
      shortTargets: '1. d4 + 2. c4 (Gambito da Dama)',
      fullTargets: '1. d4 c4 Cc3 — Gambito da Dama Clássico e centros amplos',
      note: 'Crava o cavalo de c3 na hora, freia e4 e pune avanços gananciosos das Brancas com peões dobrados.'
    },
    studyBasis: {
      masterFreq: '~6% a 7% de todas as partidas Masters (defesa #1 da elite contra 1.d4)',
      winDrawLoss: { w: 34, d: 47, b: 19 },
      championshipGames: [
        'Gukesh D. e Ding Liren em torneios de elite (2023–2024)',
        'Garry Kasparov vs Anatoly Karpov — Mundial 1985',
        'Boris Spassky vs Bobby Fischer — Mundial 1972 (Jogo 5)'
      ],
      notablePlayers: ['Magnus Carlsen', 'Gukesh D.', 'José Raúl Capablanca', 'Garry Kasparov'],
      whyItsReal:
        'A Nimzo-Índia reduz drasticamente a taxa de vitórias das Brancas (~34% vs ~38-41% em outras defesas de 1.d4) porque impede e4 e oferece planos flexíveis contra qualquer setup branco.',
      mainPlans: {
        w: 'Explorar o par de bispos (após ...Bxc3) e construir um centro forte com e4 e f3.',
        b: 'Bloquear os peões dobrados brancos (c3-c4) com ...c5, ...Cc6, ...Ba6 e ...Ca5 atacando o peão fraco de c4.'
      }
    },
    demoPlies: 8,
    pgn: '1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. Qc2 O-O 5. a3 Bxc3+ 6. Qxc3 b6 7. Bg5 Bb7',
    uci: [
      'd2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'd1c2',
      'e8g8', 'a2a3', 'b4c3', 'c2c3', 'b7b6', 'c1g5', 'c8b7'
    ],
    steps: [
      {
        uci: 'd2d4', san: 'd4',
        comment: 'As Brancas abrem com o peão da dama.',
        alternatives: [
          { uci: 'e2e4', san: 'e4', tier: 'good', reason: 'Peão do rei.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Abertura Inglesa.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Desenvolve o cavalo controlando a casa central e4.',
        alternatives: [
          { uci: 'd7d5', san: 'd5', tier: 'good', reason: 'Gambito da Dama.' }
        ]
      },
      {
        uci: 'c2c4', san: 'c4',
        comment: 'Ganha espaço central preparando Cc3 e e4.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Anti-Nimzo (evita ...Bb4).' },
          { uci: 'c1f4', san: 'Bf4', tier: 'acceptable', reason: 'Sistema de Londres.' }
        ]
      },
      {
        uci: 'e7e6', san: 'e6',
        comment: 'Abre a diagonal do bispo de f8 pronto para cravar o cavalo em c3.',
        alternatives: [
          { uci: 'g7g6', san: 'g6', tier: 'good', reason: 'Índia do Rei / Grünfeld.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Ameaça e4, mas permite a temida cravada Nimzo-Índia.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Evita a Nimzo-Índia (leva à Índia da Dama ou QGD).' },
          { uci: 'g2g3', san: 'g3', tier: 'acceptable', reason: 'Abertura Catalã.' }
        ]
      },
      {
        uci: 'f8b4', san: 'Bb4',
        comment: 'Define a Defesa Nimzo-Índia! Crava o cavalo de c3, impede e4, acelera seu roque e ameaça danificar a estrutura branca.',
        alternatives: [
          { uci: 'd7d5', san: 'd5', tier: 'good', reason: 'Transpõe para o Gambito da Dama Recusado.' },
          { uci: 'c7c5', san: 'c5', tier: 'acceptable', reason: 'Defesa Benoni.' }
        ]
      },
      {
        uci: 'd1c2', san: 'Qc2',
        comment: 'Variante Clássica (Capablanca): evita dobrar os peões caso as Pretas joguem ...Bxc3.',
        alternatives: [
          { uci: 'e2e3', san: 'e3', tier: 'good', reason: 'Variante Rubinstein: desenvolvimento sólido e rápido.' },
          { uci: 'a2a3', san: 'a3', tier: 'acceptable', reason: 'Variante Sämisch: ganha o par de bispos cedo.' }
        ]
      },
      {
        uci: 'e8g8', san: 'O-O',
        comment: 'Roque ultrarrápido no lance 4! Seu rei fica seguro enquanto você decide entre ...d5, ...c5 ou ...b6.',
        alternatives: [
          { uci: 'd7d5', san: 'd5', tier: 'good', reason: 'Contesta o centro imediatamente.' },
          { uci: 'c7c5', san: 'c5', tier: 'acceptable', reason: 'Golpeia d4 cedo.' }
        ]
      },
      {
        uci: 'a2a3', san: 'a3',
        comment: 'Questiona o bispo imediatamente para obter o par de bispos.',
        alternatives: [
          { uci: 'e2e4', san: 'e4', tier: 'good', reason: 'Toma o centro aproveitando a proteção da dama.' }
        ]
      },
      {
        uci: 'b4c3', san: 'Bxc3+',
        comment: 'Troca com xeque (ganhando tempo) para dominar as casas claras e desenvolver rapidamente.',
        alternatives: []
      },
      {
        uci: 'c2c3', san: 'Qxc3',
        comment: 'Recaptura mantendo os peões intactos e com par de bispos.',
        alternatives: []
      },
      {
        uci: 'b7b6', san: 'b6',
        comment: 'Prepara o fianqueto ...Bb7 para controlar a grande diagonal e a casa chave e4!',
        alternatives: [
          { uci: 'd7d5', san: 'd5', tier: 'good', reason: 'Ocupa o centro diretamente.' },
          { uci: 'd7d6', san: 'd6', tier: 'acceptable', reason: 'Prepara ...e5.' }
        ]
      },
      {
        uci: 'c1g5', san: 'Bg5',
        comment: 'Crava o cavalo de f6 para lutar pelo controle de e4.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Desenvolvimento clássico.' }
        ]
      },
      {
        uci: 'c8b7', san: 'Bb7',
        comment: 'Completa o esquema clássico da Nimzo-Índia: domínio total da casa e4 e excelente harmonia.',
        alternatives: [
          { uci: 'h7h6', san: 'h6', tier: 'good', reason: 'Questiona o bispo imediatamente.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Variante Rubinstein (4.e3)',
        championRef: 'Anatoly Karpov e Magnus Carlsen',
        fromPly: 6,
        uci: ['e2e3', 'e8g8', 'f1d3', 'd7d5', 'g1f3', 'c7c5'],
        comments: [
          'Variante Rubinstein (4.e3): a linha mais popular em nível GM contra a Nimzo-Índia.',
          'Roque rápido.',
          'Desenvolve o bispo mirando o rei preto.',
          'Ocupa o centro.',
          'Completa o desenvolvimento da ala do rei.',
          'Contra-ataque clássico contra d4.'
        ]
      },
      {
        name: 'Variante Sämisch (4.a3)',
        championRef: 'Botvinnik e jogos táticos de ataque',
        fromPly: 6,
        uci: ['a2a3', 'b4c3', 'b2c3', 'c7c5', 'e2e3', 'b8c6'],
        comments: [
          'Força imediatamente o bispo a trocar.',
          'Dobra os peões brancos na coluna c.',
          'As Brancas aceitam peões dobrados em troca de forte centro e par de bispos.',
          'Bloqueia a estrutura branca preparando ...Ba6 e ...Ca5.',
          'Prepara Bd3 e Ce2-g3 visando ataque na ala do rei.',
          'Desenvolve mirando a casa a5 para atacar c4.'
        ]
      }
    ]
  },

  {
    id: 'petrov-defense',
    coverImg: 'img/openings/petrov-defense.svg',
    name: 'Defesa Petrov (Russa)',
    shortName: 'Defesa Petrov',
    eco: 'C42',
    side: 'b',
    style: 'Sólida',
    summary:
      'A fortaleza suprema contra 1.e4 e5 em nível de Campeonato Mundial! Fabiano Caruana usou a Petrov em todas as partidas de Pretas contra Magnus Carlsen no Mundial 2018 sem sofrer uma única derrota.',
    cardMatchup: {
      type: 'good',
      label: 'Boa contra',
      shortTargets: '1. e4 (anula Italiana e Ruy López)',
      fullTargets: '1. e4 — Abertura Italiana, Ruy López e Gambito Escocês',
      note: 'Desvia completamente das linhas de 2...Cc6 e seca a iniciativa das Brancas com contra-ataque imediato em e4.'
    },
    studyBasis: {
      masterFreq: '~3% a 4% Masters (escolha #1 em matches de Campeonato Mundial para segurar 1.e4)',
      winDrawLoss: { w: 30, d: 59, b: 11 },
      championshipGames: [
        'Magnus Carlsen vs Fabiano Caruana — Mundial 2018 (Londres)',
        'Ian Nepomniachtchi — Torneios de Candidatos 2020 e 2022',
        'Vladimir Kramnik vs Viswanathan Anand — Mundial 2008'
      ],
      notablePlayers: ['Fabiano Caruana', 'Ian Nepomniachtchi', 'Vladimir Kramnik', 'Anish Giri'],
      whyItsReal:
        'A Petrov apresenta a menor taxa de vitórias das Brancas contra 1.e4 em bancos Masters (~30%) porque contra-ataca e4 imediatamente, elimina a Ruy López e a Italiana, e gera posições limpas e simétricas.',
      mainPlans: {
        w: 'Buscar leve iniciativa com d4, c4 ou roque oposto (Ataque Nimzowitsch 5.Cc3) aproveitando o tempo a mais.',
        b: 'Trocar o par de peões centrais, desenvolver rapidamente (...d5, ...Be7, ...O-O, ...Cc6) e neutralizar qualquer pressão.'
      }
    },
    demoPlies: 8,
    pgn: '1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6 4. Nf3 Nxe4 5. d4 d5 6. Bd3 Be7 7. O-O Nc6',
    uci: [
      'e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6', 'e5f3',
      'f6e4', 'd2d4', 'd6d5', 'f1d3', 'f8e7', 'e1g1', 'b8c6'
    ],
    steps: [
      {
        uci: 'e2e4', san: 'e4',
        comment: 'Abertura clássica do peão do rei.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Peão da dama.' }
        ]
      },
      {
        uci: 'e7e5', san: 'e5',
        comment: 'As Pretas respondem diretamente no centro.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Siciliana.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Ataca o peão de e5.',
        alternatives: [
          { uci: 'f1c4', san: 'Bc4', tier: 'good', reason: 'Abertura do Bispo.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Define a Defesa Petrov! Em vez de defender passivamente e5, você contra-ataca e4 — anulando Ruy López e Italiana de uma só vez.',
        alternatives: [
          { uci: 'b8c6', san: 'Nc6', tier: 'good', reason: 'Leva à Ruy López ou Italiana.' }
        ]
      },
      {
        uci: 'f3e5', san: 'Nxe5',
        comment: 'Linha principal: captura o peão central.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Ataque Steinitz: busca desenvolvimento rápido.' },
          { uci: 'b1c3', san: 'Nc3', tier: 'acceptable', reason: 'Quatro Cavalos.' }
        ]
      },
      {
        uci: 'd7d6', san: 'd6',
        comment: 'Regra de ouro da Petrov! NUNCA jogue 3...Cxe4? (leva a 4.De2! perdendo peça ou vantagem). Primeiro expulse o cavalo com ...d6!',
        alternatives: []
      },
      {
        uci: 'e5f3', san: 'Nf3',
        comment: 'Recuo clássico e mais seguro do cavalo.',
        alternatives: [
          { uci: 'e5f7', san: 'Nxf7', tier: 'acceptable', reason: 'Gambito Cochrane: sacrifício selvagem.' }
        ]
      },
      {
        uci: 'f6e4', san: 'Nxe4',
        comment: 'Agora sim você recupera o peão central com igualdade plena!',
        alternatives: []
      },
      {
        uci: 'd2d4', san: 'd4',
        comment: 'Ocupa o centro e libera o bispo de c1.',
        alternatives: [
          { uci: 'b1c3', san: 'Nc3', tier: 'good', reason: 'Ataque Nimzowitsch (testado por Carlsen em 2018!).' },
          { uci: 'd1e2', san: 'Qe2', tier: 'acceptable', reason: 'Simplifica rapidamente.' }
        ]
      },
      {
        uci: 'd6d5', san: 'd5',
        comment: 'Ancora fortemente o cavalo em e4 e garante espaço central.',
        alternatives: [
          { uci: 'f8e7', san: 'Be7', tier: 'acceptable', reason: 'Mais passivo.' }
        ]
      },
      {
        uci: 'f1d3', san: 'Bd3',
        comment: 'Ataca o cavalo de e4 e prepara o roque curto.',
        alternatives: [
          { uci: 'c2c4', san: 'c4', tier: 'good', reason: 'Pressiona d5.' }
        ]
      },
      {
        uci: 'f8e7', san: 'Be7',
        comment: 'Desenvolvimento sólido preparando o roque (evita cravadas na coluna e).',
        alternatives: [
          { uci: 'b8c6', san: 'Nc6', tier: 'good', reason: 'Desenvolvimento ativo imediato.' },
          { uci: 'f8d6', san: 'Bd6', tier: 'acceptable', reason: 'Mais ativo, mas permite c4 com tempo.' }
        ]
      },
      {
        uci: 'e1g1', san: 'O-O',
        comment: 'Protege o rei branco e prepara c4 ou Te1.',
        alternatives: [
          { uci: 'c2c4', san: 'c4', tier: 'good', reason: 'Golpeia o centro antes do roque.' }
        ]
      },
      {
        uci: 'b8c6', san: 'Nc6',
        comment: 'Desenvolve pressionando d4 — linha clássica que neutralizou Magnus Carlsen no Mundial 2018.',
        alternatives: [
          { uci: 'e8g8', san: 'O-O', tier: 'good', reason: 'Roque imediato.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Ataque Nimzowitsch (Carlsen vs Caruana — Mundial 2018)',
        championRef: 'Magnus Carlsen vs Fabiano Caruana, Londres 2018',
        fromPly: 8,
        uci: ['b1c3', 'e4c3', 'd2c3', 'f8e7', 'c1e3', 'e8g8'],
        comments: [
          'Carlsen joga 5.Cc3 buscando roque grande e jogo assimétrico contra Caruana!',
          'Caruana aceita a troca imediatamente.',
          'Recaptura abrindo diagonais para bispos e dama.',
          'Desenvolvimento sólido.',
          'Prepara Dd2 e O-O-O.',
          'Caruana rocou e manteve solidez impecável durante todo o match.'
        ]
      },
      {
        name: 'Ataque Steinitz (3.d4)',
        championRef: 'Linha agressiva comum em torneios',
        fromPly: 4,
        uci: ['d2d4', 'f6e4', 'f1d3', 'd7d5', 'f3e5', 'b8d7'],
        comments: [
          '3.d4 evita as linhas clássicas buscando desenvolvimento veloz.',
          'Captura em e4.',
          'Ataca o cavalo.',
          'Sustenta o cavalo no centro.',
          'As Brancas instalam seu próprio cavalo em e5.',
          'As Pretas desafiam o cavalo mantendo ótimo equilíbrio.'
        ]
      }
    ]
  },

  {
    id: 'grunfeld-defense',
    coverImg: 'img/openings/grunfeld-defense.svg',
    name: 'Defesa Grünfeld',
    shortName: 'Grünfeld',
    eco: 'D85',
    side: 'b',
    style: 'Hipermoderna',
    summary:
      'Uma das defesas mais dinâmicas da história dos Mundiais (~4–5% Masters). As Pretas convidam as Brancas a montar um centro enorme (c3-d4-e4) para destruí-lo com o bispo em g7 e o golpe ...c5!',
    cardMatchup: {
      type: 'good',
      label: 'Boa contra',
      shortTargets: '1. d4 + c4 (centros e4-d4)',
      fullTargets: '1. d4 c4 Cc3 — Centros clássicos de peões das Brancas',
      note: 'Convida as Brancas a erguer um centro amplo para bombardeá-lo na sequência com ...Bg7, ...c5 e pressão em d4.'
    },
    studyBasis: {
      masterFreq: '~4% a 5% das partidas Masters (favorita de campeões agressivos)',
      winDrawLoss: { w: 36, d: 46, b: 18 },
      championshipGames: [
        'Anatoly Karpov vs Garry Kasparov — Mundiais 1986, 1987 e 1990',
        'Magnus Carlsen vs Ian Nepomniachtchi — elite mundial',
        'Boris Spassky vs Bobby Fischer — Mundial 1972'
      ],
      notablePlayers: ['Garry Kasparov', 'Peter Svidler', 'Ian Nepomniachtchi', 'Maxime Vachier-Lagrave'],
      whyItsReal:
        'A Grünfeld foi testada até o limite por computadores modernos e permanece 100% sólida e extremamente ativa: as Pretas ganham maioria de peões 2 contra 1 na ala da dama para vencer finais.',
      mainPlans: {
        w: 'Manter o grande centro d4-e4 intacto, desenvolver rapidamente e atacar o rei preto antes que o centro caia.',
        b: 'Demolir d4 com ...Bg7, ...c5, ...Cc6 e ...Bg4, criando pressão na grande diagonal e maioria na ala da dama.'
      }
    },
    demoPlies: 10,
    pgn: '1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. cxd5 Nxd5 5. e4 Nxc3 6. bxc3 Bg7 7. Nf3 c5',
    uci: [
      'd2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5', 'c4d5',
      'f6d5', 'e2e4', 'd5c3', 'b2c3', 'f8g7', 'g1f3', 'c7c5'
    ],
    steps: [
      {
        uci: 'd2d4', san: 'd4',
        comment: 'As Brancas abrem com o peão da dama.',
        alternatives: [
          { uci: 'e2e4', san: 'e4', tier: 'good', reason: 'Peão do rei.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Impede e4 imediato.',
        alternatives: [
          { uci: 'd7d5', san: 'd5', tier: 'good', reason: 'Gambito da Dama.' }
        ]
      },
      {
        uci: 'c2c4', san: 'c4',
        comment: 'Expande no centro.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Flexível.' }
        ]
      },
      {
        uci: 'g7g6', san: 'g6',
        comment: 'Prepara o fianqueto em g7 — comum à Índia do Rei e à Grünfeld.',
        alternatives: [
          { uci: 'e7e6', san: 'e6', tier: 'good', reason: 'Nimzo-Índia / QGD.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Ameaça construir um grande centro com e4.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Desenvolvimento clássico.' }
        ]
      },
      {
        uci: 'd7d5', san: 'd5',
        comment: 'Define a Defesa Grünfeld! Contra-ataca o centro imediatamente em vez de jogar ...Bg7 e ...d6.',
        alternatives: [
          { uci: 'f8g7', san: 'Bg7', tier: 'good', reason: 'Entra na Defesa Índia do Rei.' }
        ]
      },
      {
        uci: 'c4d5', san: 'cxd5',
        comment: 'Variante das Trocas: a resposta mais ambiciosa para construir um enorme centro com e4.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Sistema Russo / Clássico.' },
          { uci: 'c1f4', san: 'Bf4', tier: 'acceptable', reason: 'Linha sólida de desenvolvimento.' }
        ]
      },
      {
        uci: 'f6d5', san: 'Nxd5',
        comment: 'Recaptura com o cavalo no centro.',
        alternatives: []
      },
      {
        uci: 'e2e4', san: 'e4',
        comment: 'Conquista o grande centro atacando o cavalo de d5.',
        alternatives: [
          { uci: 'c1d2', san: 'Bd2', tier: 'acceptable', reason: 'Evita ...Cxc3.' }
        ]
      },
      {
        uci: 'd5c3', san: 'Nxc3',
        comment: 'Troca o cavalo para reforçar o centro branco — paradoxalmente criando um alvo fixo em d4!',
        alternatives: []
      },
      {
        uci: 'b2c3', san: 'bxc3',
        comment: 'Centro imponente das Brancas, mas a coluna c e o ponto d4 ficarão sob fogo cruzado.',
        alternatives: []
      },
      {
        uci: 'f8g7', san: 'Bg7',
        comment: 'O bispo da Grünfeld entra em ação mirando diretamente o peão de d4 e a torre de a1!',
        alternatives: []
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Desenvolve protegendo d4 (linha preferida contra o contra-ataque imediato).',
        alternatives: [
          { uci: 'f1c4', san: 'Bc4', tier: 'good', reason: 'Linha Clássica (Karpov vs Kasparov): prepara Ce2 e O-O.' },
          { uci: 'c1e3', san: 'Be3', tier: 'acceptable', reason: 'Superprotege d4.' }
        ]
      },
      {
        uci: 'c7c5', san: 'c5',
        comment: 'O golpe demolidor da Grünfeld! Ataca imediatamente d4 com apoio do bispo em g7.',
        alternatives: [
          { uci: 'e8g8', san: 'O-O', tier: 'good', reason: 'Roque antes de ...c5.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Variante das Trocas 7.Bc4 (Karpov vs Kasparov)',
        championRef: 'Anatoly Karpov vs Garry Kasparov — Mundial 1986',
        fromPly: 12,
        uci: ['f1c4', 'c7c5', 'g1e2', 'b8c6', 'c1e3', 'e8g8'],
        comments: [
          'Karpov desenvolve Bc4 para manter Ce2 disponível (evitando ...Bg4 cravando Cf3).',
          'Kasparov golpeia imediatamente o centro com ...c5.',
          'Desenvolve o cavalo sem bloquear o peão f.',
          'Pressão máxima sobre d4.',
          'Reforça d4 solidamente.',
          'Batalha clássica entre centro branco e peças ativas pretas.'
        ]
      },
      {
        name: 'Sistema Russo (4.Cf3 Bg7 5.Db3)',
        championRef: 'Linha sólida muito popular em torneios de elite',
        fromPly: 6,
        uci: ['g1f3', 'f8g7', 'd1b3', 'd5c4', 'b3c4', 'e8g8'],
        comments: [
          'Desenvolve antes de trocar no centro.',
          'Fianqueto natural.',
          'Sistema Russo: pressiona d5 forçando as Pretas a cederem a tensão.',
          'Captura em c4.',
          'Recupera o peão com dama ativa.',
          'As Pretas rocam prontas para atacar a dama com ...Ca6/...c5 ou ...Be6.'
        ]
      }
    ]
  },

  {
    id: 'london-system',
    coverImg: 'img/openings/london-system.svg',
    name: 'Sistema de Londres',
    shortName: 'Sistema de Londres',
    eco: 'D02',
    side: 'w',
    style: 'Posicional',
    summary:
      'Sistema universal de 1.d4 que explodiu em popularidade na última década até mesmo em Campeonatos Mundiais (Ding Liren venceu o Jogo 6 do Mundial 2023 com o Londres!).',
    cardMatchup: {
      type: 'bad',
      label: 'Ruim contra',
      shortTargets: '...c5 + ...Db6 e Índia do Rei',
      fullTargets: 'Golpe ...c5 com ...Db6 e Defesa Índia do Rei (...g6)',
      note: 'Atacar b2 e d4 juntos com ...c5 e ...Db6 pune a saída precoce do bispo de c1 e iguala facilmente (0.0).'
    },
    studyBasis: {
      masterFreq: '~2,5% a 3,5% Masters (e Top 3 mais jogadas online no Chess.com)',
      winDrawLoss: { w: 38, d: 50, b: 12 },
      championshipGames: [
        'Ding Liren vs Ian Nepomniachtchi — Mundial 2023 (Jogo 6 — Vitória brilhante!)',
        'Magnus Carlsen — inúmeras vitórias em torneios clássicos e rápidos'
      ],
      notablePlayers: ['Magnus Carlsen', 'Ding Liren', 'Gata Kamsky', 'Eric Rosen'],
      whyItsReal:
        'Com baixíssima taxa de erros (~12% derrotas em Masters), o Londres evita linhas decoradas de 20 lances da Grünfeld/Nimzo-Índia e entrega uma pirâmide sólida c3-d4-e3 com ataque claro em e5 e h7.',
      mainPlans: {
        w: 'Firmar a pirâmide c3-d4-e3, ocupar e5 com o cavalo, recuar o bispo para g3 (abrindo a coluna h se ...Bxg3) e atacar a ala do rei.',
        b: 'Contestar cedo com ...c5, desafiar o bispo com ...Bd6 ou pressionar b2 com ...Db6.'
      }
    },
    demoPlies: 8,
    pgn: '1. d4 d5 2. Bf4 Nf6 3. e3 e6 4. Nf3 c5 5. c3 Nc6 6. Nbd2 Bd6 7. Bg3 O-O',
    uci: [
      'd2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'e7e6', 'g1f3',
      'c7c5', 'c2c3', 'b8c6', 'b1d2', 'f8d6', 'f4g3', 'e8g8'
    ],
    steps: [
      {
        uci: 'd2d4', san: 'd4',
        comment: 'Começa ocupando o centro e abrindo a diagonal do bispo de c1.',
        alternatives: [
          { uci: 'e2e4', san: 'e4', tier: 'good', reason: 'Peão do rei.' },
          { uci: 'g1f3', san: 'Nf3', tier: 'acceptable', reason: 'Réti.' }
        ]
      },
      {
        uci: 'd7d5', san: 'd5',
        comment: 'As Pretas respondem simetricamente no centro.',
        alternatives: [
          { uci: 'g8f6', san: 'Nf6', tier: 'good', reason: 'Mantém flexibilidade.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Sólido.' }
        ]
      },
      {
        uci: 'c1f4', san: 'Bf4',
        comment: 'A marca registrada do Sistema de Londres! Tira o bispo antes de jogar e3, dominando a casa e5.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Ordem usada por Ding Liren no Mundial 2023 (2.Cf3 Cf6 3.Bf4).' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Gambito da Dama.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Desenvolvimento clássico controlando e4 e d5.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Abordagem crítica atacando o centro branco cedo.' },
          { uci: 'c8f5', san: 'Bf5', tier: 'acceptable', reason: 'Espelha a ideia do Londres.' }
        ]
      },
      {
        uci: 'e2e3', san: 'e3',
        comment: 'Protege d4, libera o bispo de f1 e inicia a pirâmide resistente do Londres.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Ordem equivalente.' },
          { uci: 'b1d2', san: 'Nd2', tier: 'acceptable', reason: 'Prepara c3 ou e4.' }
        ]
      },
      {
        uci: 'e7e6', san: 'e6',
        comment: 'Fortalece d5 e libera o bispo de f8.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Pressiona d4 imediatamente.' },
          { uci: 'c8f5', san: 'Bf5', tier: 'acceptable', reason: 'Ativa o bispo.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Desenvolve o cavalo reforçando o controle crítico de e5.',
        alternatives: [
          { uci: 'b1d2', san: 'Nd2', tier: 'good', reason: 'Ordem clássica.' },
          { uci: 'f1d3', san: 'Bd3', tier: 'acceptable', reason: 'Mira h7 imediatamente.' }
        ]
      },
      {
        uci: 'c7c5', san: 'c5',
        comment: 'Contesta o centro branco e ganha espaço na ala da dama.',
        alternatives: [
          { uci: 'f8d6', san: 'Bd6', tier: 'good', reason: 'Desafia o bispo de f4.' },
          { uci: 'f8e7', san: 'Be7', tier: 'acceptable', reason: 'Calmo e seguro.' }
        ]
      },
      {
        uci: 'c2c3', san: 'c3',
        comment: 'Completa a pirâmide indestrutível c3-d4-e3: após ...cxd4, exd4 mantém o controle total da casa e5!',
        alternatives: [
          { uci: 'b1d2', san: 'Nd2', tier: 'good', reason: 'Desenvolve antes de c3.' },
          { uci: 'f1d3', san: 'Bd3', tier: 'acceptable', reason: 'Ativa o bispo.' }
        ]
      },
      {
        uci: 'b8c6', san: 'Nc6',
        comment: 'Aumenta pressão sobre d4 e e5.',
        alternatives: [
          { uci: 'f8d6', san: 'Bd6', tier: 'good', reason: 'Propõe troca do bispo de f4.' },
          { uci: 'd8b6', san: 'Qb6', tier: 'acceptable', reason: 'Pressiona b2.' }
        ]
      },
      {
        uci: 'b1d2', san: 'Nbd2',
        comment: 'Apoia Ce5 e mantém o peão c3 livre.',
        alternatives: [
          { uci: 'f1d3', san: 'Bd3', tier: 'good', reason: 'Desenvolve visando a ala do rei.' },
          { uci: 'f1b5', san: 'Bb5', tier: 'acceptable', reason: 'Crava Cc6.' }
        ]
      },
      {
        uci: 'f8d6', san: 'Bd6',
        comment: 'Desafia o bispo de f4 e prepara o roque.',
        alternatives: [
          { uci: 'f8e7', san: 'Be7', tier: 'good', reason: 'Desenvolvimento tranquilo.' },
          { uci: 'c5d4', san: 'cxd4', tier: 'acceptable', reason: 'Alivia a tensão central.' }
        ]
      },
      {
        uci: 'f4g3', san: 'Bg3',
        comment: 'Segredo clássico do Londres: se as Pretas jogarem ...Bxg3, hxg3 abre a coluna h inteira para sua torre!',
        alternatives: [
          { uci: 'f4d6', san: 'Bxd6', tier: 'good', reason: 'Troca direta.' },
          { uci: 'f3e5', san: 'Ne5', tier: 'acceptable', reason: 'Salto agressivo no posto avançado.' }
        ]
      },
      {
        uci: 'e8g8', san: 'O-O',
        comment: 'Rei preto protegido; posição clássica do Sistema de Londres pronta para Bd3 e Ce5.',
        alternatives: [
          { uci: 'd6g3', san: 'Bxg3', tier: 'good', reason: 'Aceita abrir a coluna h branca.' },
          { uci: 'd8e7', san: 'Qe7', tier: 'acceptable', reason: 'Prepara ...e5.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Londres contra 2...c5 imediato',
        championRef: 'Resposta crítica favorita de GMs contra o Londres',
        fromPly: 3,
        uci: ['c7c5', 'e2e3', 'b8c6', 'c2c3', 'g8f6', 'b1d2'],
        comments: [
          'As Pretas atacam o centro já no lance 2.',
          'Mantém a calma e a estrutura do Londres.',
          'Pressão extra em d4.',
          'Fecha a pirâmide sólida.',
          'Desenvolve o cavalo.',
          'Completa o esquema clássico do Londres sem ceder nada.'
        ]
      }
    ]
  },

  {
    id: 'french-defense',
    coverImg: 'img/openings/french-defense.svg',
    name: 'Defesa Francesa',
    shortName: 'Defesa Francesa',
    eco: 'C11',
    side: 'b',
    style: 'Posicional',
    summary:
      'Defesa estratégica de contra-ataque nas cadeias de peões (~3–4% Masters). Ganhou os holofotes globais no Jogo 1 do Mundial 2024, quando Ding Liren surpreendeu e venceu Gukesh D. de Pretas!',
    cardMatchup: {
      type: 'good',
      label: 'Boa contra',
      shortTargets: '1. e4 (Italiana, Gambitos e f7)',
      fullTargets: '1. e4 — Abertura Italiana, Gambito do Rei e ataques em f7',
      note: 'Blinda f7 desde o lance 1 e transforma a partida em contra-ataque estrutural sobre o centro com ...c5.'
    },
    studyBasis: {
      masterFreq: '~3% a 4% das partidas Masters (especialidade de grandes estrategistas)',
      winDrawLoss: { w: 40, d: 41, b: 19 },
      championshipGames: [
        'Gukesh D. vs Ding Liren — Mundial 2024 (Jogo 1 — Vitória histórica de Ding!)',
        'Mikhail Botvinnik vs Vassily Smyslov — Mundiais 1954–1958',
        'Anatoly Karpov vs Viktor Korchnoi — Mundial 1978'
      ],
      notablePlayers: ['Ding Liren', 'Mikhail Botvinnik', 'Viktor Korchnoi', 'Ian Nepomniachtchi'],
      whyItsReal:
        'A Francesa oferece ~19% de vitórias de Pretas em Masters (mais que Caro-Kann e Petrov) porque gera estruturas bloqueadas onde quem domina as rupturas ...c5 e ...f6 assume o controle.',
      mainPlans: {
        w: 'Aproveitar a vantagem de espaço com e5-f4 e lançar ataque na ala do rei antes que o centro caia.',
        b: 'Demolir a base d4 com ...c5, ...Cc6 e ...Db6, e depois romper em ...f6 para ativar o bispo de c8.'
      }
    },
    demoPlies: 8,
    pgn: '1. e4 e6 2. d4 d5 3. Nc3 Nf6 4. e5 Nfd7 5. f4 c5 6. Nf3 Nc6 7. Be3 cxd4',
    uci: [
      'e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'g8f6', 'e4e5',
      'f6d7', 'f2f4', 'c7c5', 'g1f3', 'b8c6', 'c1e3', 'c5d4'
    ],
    steps: [
      {
        uci: 'e2e4', san: 'e4',
        comment: 'Ocupa o centro com o peão do rei.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Peão da dama.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Inglesa.' }
        ]
      },
      {
        uci: 'e7e6', san: 'e6',
        comment: 'Define a Defesa Francesa! Prepara ...d5 com proteção imediata e libera o bispo de f8 para contra-atacar o centro branco.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Siciliana.' },
          { uci: 'c7c6', san: 'c6', tier: 'acceptable', reason: 'Caro-Kann.' }
        ]
      },
      {
        uci: 'd2d4', san: 'd4',
        comment: 'Estabelece o centro clássico de peões.',
        alternatives: [
          { uci: 'd2d3', san: 'd3', tier: 'good', reason: 'Ataque Índio do Rei.' },
          { uci: 'g1f3', san: 'Nf3', tier: 'acceptable', reason: 'Flexível.' }
        ]
      },
      {
        uci: 'd7d5', san: 'd5',
        comment: 'Desafia imediatamente o peão de e4.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Pode transpor à Siciliana.' },
          { uci: 'b7b6', san: 'b6', tier: 'acceptable', reason: 'Defesa Owen.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Linha principal de Campeonato Mundial: defende e4 desenvolvendo com energia.',
        alternatives: [
          { uci: 'e4e5', san: 'e5', tier: 'good', reason: 'Variante do Avanço: fixa o centro cedo.' },
          { uci: 'b1d2', san: 'Nd2', tier: 'acceptable', reason: 'Variante Tarrasch: evita ...Bb4.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Variante Clássica (escolha de Ding Liren no Jogo 1 do Mundial 2024): pressiona e4 e provoca e5.',
        alternatives: [
          { uci: 'f8b4', san: 'Bb4', tier: 'good', reason: 'Variante Winawer: desequilibrada e agressiva.' },
          { uci: 'd5e4', san: 'dxe4', tier: 'acceptable', reason: 'Variante Rubinstein.' }
        ]
      },
      {
        uci: 'e4e5', san: 'e5',
        comment: 'Sistema Steinitz: ganha espaço na ala do rei expulsando o cavalo.',
        alternatives: [
          { uci: 'c1g5', san: 'Bg5', tier: 'good', reason: 'Crava o cavalo mantendo tensão.' },
          { uci: 'e4d5', san: 'exd5', tier: 'acceptable', reason: 'Simplifica o centro.' }
        ]
      },
      {
        uci: 'f6d7', san: 'Nfd7',
        comment: 'Melhor casa para o cavalo: evita ser capturado e já apoia os golpes ...c5 e ...f6.',
        alternatives: []
      },
      {
        uci: 'f2f4', san: 'f4',
        comment: 'Reforça o ponto avançado e5.',
        alternatives: [
          { uci: 'c3e2', san: 'Nce2', tier: 'good', reason: 'Prepara c3 sólido.' },
          { uci: 'g1f3', san: 'Nf3', tier: 'acceptable', reason: 'Desenvolvimento clássico.' }
        ]
      },
      {
        uci: 'c7c5', san: 'c5',
        comment: 'Ruptura obrigatória na Francesa! Ataca imediatamente a base d4 da cadeia branca.',
        alternatives: [
          { uci: 'f8e7', san: 'Be7', tier: 'good', reason: 'Desenvolve antes de ...c5.' },
          { uci: 'a7a6', san: 'a6', tier: 'acceptable', reason: 'Controla b5.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Desenvolve protegendo d4.',
        alternatives: [
          { uci: 'c3e2', san: 'Nce2', tier: 'good', reason: 'Jogada exata de Gukesh vs Ding (Mundial 2024 Jogo 1!).' },
          { uci: 'd4c5', san: 'dxc5', tier: 'acceptable', reason: 'Troca visando d4.' }
        ]
      },
      {
        uci: 'b8c6', san: 'Nc6',
        comment: 'Aumenta a pressão direta sobre d4.',
        alternatives: [
          { uci: 'c5d4', san: 'cxd4', tier: 'good', reason: 'Abre linhas imediatamente.' },
          { uci: 'f8e7', san: 'Be7', tier: 'acceptable', reason: 'Prepara roque.' }
        ]
      },
      {
        uci: 'c1e3', san: 'Be3',
        comment: 'Superprotege d4 e prepara Dd2.',
        alternatives: [
          { uci: 'c3e2', san: 'Nce2', tier: 'good', reason: 'Prepara c3.' },
          { uci: 'f1b5', san: 'Bb5', tier: 'acceptable', reason: 'Crava Cc6.' }
        ]
      },
      {
        uci: 'c5d4', san: 'cxd4',
        comment: 'Destrói a estabilidade central branca abrindo a coluna c para contra-ataque.',
        alternatives: [
          { uci: 'f8e7', san: 'Be7', tier: 'good', reason: 'Prepara roque.' },
          { uci: 'd8b6', san: 'Qb6', tier: 'acceptable', reason: 'Ataca b2 e d4 ao mesmo tempo.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Gukesh vs Ding Liren — Mundial 2024 (Jogo 1)',
        championRef: 'Gukesh D. vs Ding Liren, Singapura 2024 (Jogo 1)',
        fromPly: 10,
        uci: ['c3e2', 'b8c6', 'c2c3', 'a7a5', 'g1f3', 'a5a4'],
        comments: [
          'Gukesh escolheu 6.Cce2 para sustentar d4 com c3 — mas Ding respondeu de forma magistral!',
          'Ding aumenta a pressão em d4.',
          'Consolida a cadeia b2-c3-d4-e5.',
          'Ideia moderna brilhante de Ding: expande imediatamente na ala da dama!',
          'Desenvolve o cavalo.',
          'Ganha ainda mais espaço na ala da dama — partida que deu a primeira vitória a Ding no Mundial 2024.'
        ]
      },
      {
        name: 'Variante do Avanço (3.e5)',
        championRef: 'Muito popular de 1200 a 2600 Elo',
        fromPly: 4,
        uci: ['e4e5', 'c7c5', 'c2c3', 'b8c6', 'g1f3', 'd8b6'],
        comments: [
          'Ganha espaço imediatamente.',
          'Golpe imediato contra a base d4.',
          'Reforça d4.',
          'Aumenta a pressão sobre d4.',
          'Desenvolve defendendo d4.',
          'Ataca d4 e b2 simultaneamente — esquema clássico da Francesa do Avanço!'
        ]
      },
      {
        name: 'Variante Winawer (3...Bb4)',
        championRef: 'Mikhail Botvinnik e Viktor Korchnoi',
        fromPly: 5,
        uci: ['f8b4', 'e4e5', 'c7c5', 'a2a3', 'b4c3', 'b2c3'],
        comments: [
          'Winawer: crava o defensor de e4.',
          'Ganha espaço evitando perder e4.',
          'Golpe temático em d4.',
          'Questiona o bispo imediatamente.',
          'Troca o bispo danificando a estrutura branca.',
          'As Brancas ganham par de bispos e colunas abertas em luta feroz.'
        ]
      }
    ]
  },

  {
    id: 'kings-indian',
    coverImg: 'img/openings/kings-indian.svg',
    name: 'Defesa Índia do Rei',
    shortName: 'Índia do Rei',
    eco: 'E97',
    side: 'b',
    style: 'Hipermoderna',
    summary:
      'A defesa de contra-ataque mais emocionante contra 1.d4. Consagrada por Bobby Fischer e Garry Kasparov, entrega a maior taxa de partidas decisivas contra 1.d4.',
    cardMatchup: {
      type: 'good',
      label: 'Boa contra',
      shortTargets: '1. d4, Londres e Inglesa (1. c4)',
      fullTargets: '1. d4 (Gambito da Dama, Sistema de Londres) e Inglesa (1. c4)',
      note: 'Setup universal contra quase toda abertura fechada: roque rápido e ataque direto na ala do rei com ...e5 e ...f5.'
    },
    studyBasis: {
      masterFreq: '~5% a 6% das respostas a 1.d4 em Masters (favorita em jogos decisivos)',
      winDrawLoss: { w: 40, d: 38, b: 22 },
      championshipGames: [
        'Garry Kasparov — arma principal contra 1.d4 durante os anos 1990',
        'Bobby Fischer — vitórias lendárias com ataque ...f5-f4-g5',
        'Teimour Radjabov e Hikaru Nakamura na elite moderna'
      ],
      notablePlayers: ['Garry Kasparov', 'Bobby Fischer', 'Hikaru Nakamura', 'Teimour Radjabov'],
      whyItsReal:
        'Na base Masters, a Índia do Rei tem a menor taxa de empates contra 1.d4 (~38% empates vs ~22% vitórias pretas) porque o centro fechado (d5) gera corridas mortais em alas opostas.',
      mainPlans: {
        w: 'Quebrar na ala da dama com c5, b4, Tc1 e infiltrar pela coluna c antes do ataque preto chegar ao rei.',
        b: 'Lançar avalanche na ala do rei com ...Ce8/Cd7, ...f5, ...f4, ...g5-g4 e sacrifícios em h3!'
      }
    },
    demoPlies: 10,
    pgn: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. O-O Nc6 8. d5 Ne7',
    uci: [
      'd2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6',
      'g1f3', 'e8g8', 'f1e2', 'e7e5', 'e1g1', 'b8c6', 'd4d5', 'c6e7'
    ],
    steps: [
      {
        uci: 'd2d4', san: 'd4',
        comment: 'As Brancas abrem com o peão da dama.',
        alternatives: [
          { uci: 'e2e4', san: 'e4', tier: 'good', reason: 'Peão do rei.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Inglesa.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Desenvolvimento hipermoderno impedindo e4 imediato.',
        alternatives: [
          { uci: 'd7d5', san: 'd5', tier: 'good', reason: 'Gambito da Dama.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Nimzo-Índia.' }
        ]
      },
      {
        uci: 'c2c4', san: 'c4',
        comment: 'Ganha espaço no centro e na ala da dama.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Flexível.' },
          { uci: 'c1f4', san: 'Bf4', tier: 'acceptable', reason: 'Londres.' }
        ]
      },
      {
        uci: 'g7g6', san: 'g6',
        comment: 'Prepara o fianqueto do poderoso bispo da Índia do Rei em g7.',
        alternatives: [
          { uci: 'e7e6', san: 'e6', tier: 'good', reason: 'Nimzo-Índia.' },
          { uci: 'c7c5', san: 'c5', tier: 'acceptable', reason: 'Benoni.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Prepara o grande centro com e4.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Desenvolvimento natural.' },
          { uci: 'g2g3', san: 'g3', tier: 'acceptable', reason: 'Variante do Fianqueto.' }
        ]
      },
      {
        uci: 'f8g7', san: 'Bg7',
        comment: 'O bispo em g7 protege seu rei e será a peça-chave no contra-ataque.',
        alternatives: [
          { uci: 'd7d5', san: 'd5', tier: 'good', reason: 'Entra na Defesa Grünfeld.' },
          { uci: 'd7d6', san: 'd6', tier: 'acceptable', reason: 'Transpõe à Índia do Rei.' }
        ]
      },
      {
        uci: 'e2e4', san: 'e4',
        comment: 'As Brancas constroem um grande centro com c4-d4-e4.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Adia e4.' },
          { uci: 'c1f4', san: 'Bf4', tier: 'acceptable', reason: 'Sólido.' }
        ]
      },
      {
        uci: 'd7d6', san: 'd6',
        comment: 'Controla e5 para preparar o golpe central ...e5 após o roque.',
        alternatives: [
          { uci: 'e8g8', san: 'O-O', tier: 'good', reason: 'Geralmente transpõe após ...d6.' },
          { uci: 'c7c5', san: 'c5', tier: 'acceptable', reason: 'Benoni Moderna.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Variante Clássica: desenvolve visando Be2 e O-O.',
        alternatives: [
          { uci: 'f2f3', san: 'f3', tier: 'good', reason: 'Ataque Sämisch: super sólido em e4.' },
          { uci: 'f1e2', san: 'Be2', tier: 'acceptable', reason: 'Pode levar à Averbakh.' }
        ]
      },
      {
        uci: 'e8g8', san: 'O-O',
        comment: 'Rei seguro atrás do fianqueto! Agora você está pronto para atacar com ...e5.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Pressiona d4 imediatamente.' },
          { uci: 'b8d7', san: 'Nbd7', tier: 'acceptable', reason: 'Prepara ...e5.' }
        ]
      },
      {
        uci: 'f1e2', san: 'Be2',
        comment: 'Completa o desenvolvimento da ala do rei.',
        alternatives: [
          { uci: 'h2h3', san: 'h3', tier: 'good', reason: 'Variante Makogonov.' },
          { uci: 'c1e3', san: 'Be3', tier: 'acceptable', reason: 'Ativo.' }
        ]
      },
      {
        uci: 'e7e5', san: 'e5',
        comment: 'O lance temático da Índia do Rei! Contesta o centro e força as Brancas a definirem d5.',
        alternatives: [
          { uci: 'b8d7', san: 'Nbd7', tier: 'good', reason: 'Apoia ...e5.' },
          { uci: 'c7c5', san: 'c5', tier: 'acceptable', reason: 'Contrajogo pela ala da dama.' }
        ]
      },
      {
        uci: 'e1g1', san: 'O-O',
        comment: 'Roque branco mantendo tensão central.',
        alternatives: [
          { uci: 'd4d5', san: 'd5', tier: 'good', reason: 'Variante Petrosian.' },
          { uci: 'c1e3', san: 'Be3', tier: 'acceptable', reason: 'Sistema Gligorić.' }
        ]
      },
      {
        uci: 'b8c6', san: 'Nc6',
        comment: 'Variante Mar del Plata! Pressiona d4 obrigando d5 e iniciando a corrida mortal de ataques opostos.',
        alternatives: [
          { uci: 'b8d7', san: 'Nbd7', tier: 'good', reason: 'Sólido e flexível.' },
          { uci: 'e5d4', san: 'exd4', tier: 'acceptable', reason: 'Abre a coluna e.' }
        ]
      },
      {
        uci: 'd4d5', san: 'd5',
        comment: 'Fecha o centro: Brancas atacam na ala da dama (c5) e Pretas na ala do rei (...f5)!',
        alternatives: [
          { uci: 'c1e3', san: 'Be3', tier: 'good', reason: 'Mantém tensão.' },
          { uci: 'd4e5', san: 'dxe5', tier: 'acceptable', reason: 'Variante das Trocas.' }
        ]
      },
      {
        uci: 'c6e7', san: 'Ne7',
        comment: 'Recuo lendário de Kasparov na Mar del Plata: o cavalo vai rumo à ala do rei enquanto prepara ...Cd7 e ...f5!',
        alternatives: [
          { uci: 'c6b8', san: 'Nb8', tier: 'good', reason: 'Reposiciona via d7-c5.' },
          { uci: 'c6d4', san: 'Nd4', tier: 'acceptable', reason: 'Sacrifício posicional.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Ataque Sämisch (5.f3)',
        championRef: 'Mikhail Botvinnik e Garry Kasparov',
        fromPly: 8,
        uci: ['f2f3', 'e8g8', 'c1e3', 'e7e5', 'd4d5'],
        comments: [
          'Ataque Sämisch: blinda e4 e prepara Be3, Dd2 e g4.',
          'Roque rápido.',
          'Desenvolve apoiando d4.',
          'Contragolpe temático central.',
          'Fecha o centro levando a batalhas táticas intensas.'
        ]
      }
    ]
  },

  {
    id: 'english-opening',
    coverImg: 'img/openings/english-opening.svg',
    name: 'Abertura Inglesa',
    shortName: 'Abertura Inglesa',
    eco: 'A28',
    side: 'w',
    style: 'Posicional',
    summary:
      'Abertura de flanco sofisticada escolhida em jogos decisivos de Campeonatos Mundiais: Fischer vs Spassky (1972 Jogo 6), Kasparov vs Karpov (1987 Jogo 24) e Ding Liren (2023).',
    cardMatchup: {
      type: 'bad',
      label: 'Ruim contra',
      shortTargets: 'Siciliana Invertida (1... e5) e 1... c5',
      fullTargets: 'Siciliana Invertida (1... e5) e Inglesa Simétrica (1... c5)',
      note: '1...e5 toma o centro agressivamente com contra-jogo ativo, e 1...c5 neutraliza o bispo de g2 com alta solidez.'
    },
    studyBasis: {
      masterFreq: '~6% a 7% de todas as partidas Masters (Top 4 primeiro lance)',
      winDrawLoss: { w: 37, d: 47, b: 16 },
      championshipGames: [
        'Garry Kasparov vs Anatoly Karpov — Mundial 1987 (Jogo 24 — Manteve o título!)',
        'Bobby Fischer vs Boris Spassky — Mundial 1972 (Jogo 6)',
        'Fabiano Caruana e Ding Liren em torneios modernos'
      ],
      notablePlayers: ['Garry Kasparov', 'Magnus Carlsen', 'Ding Liren', 'Mikhail Botvinnik'],
      whyItsReal:
        'Com 1.c4, as Brancas controlam d5 pelo flanco sem comprometer os peões centrais, jogando frequentemente uma "Siciliana com um tempo a mais" apoiada pelo forte bispo em g2.',
      mainPlans: {
        w: 'Dominar a casa d5 com Cc3 e Bg2, expandir na ala da dama (Tb1, b4) e controlar a coluna c.',
        b: 'Contestar com ...e5 (Siciliana Invertida) ou ...c5 (Simétrica) visando ruptura central ...d5.'
      }
    },
    demoPlies: 8,
    pgn: '1. c4 e5 2. Nc3 Nf6 3. Nf3 Nc6 4. g3 d5 5. cxd5 Nxd5 6. Bg2 Nb6 7. O-O Be7',
    uci: [
      'c2c4', 'e7e5', 'b1c3', 'g8f6', 'g1f3', 'b8c6', 'g2g3',
      'd7d5', 'c4d5', 'f6d5', 'f1g2', 'd5b6', 'e1g1', 'f8e7'
    ],
    steps: [
      {
        uci: 'c2c4', san: 'c4',
        comment: 'Define a Abertura Inglesa: controla d5 lateralmente e mantém total flexibilidade estratégica.',
        alternatives: [
          { uci: 'e2e4', san: 'e4', tier: 'good', reason: 'Peão do rei.' },
          { uci: 'd2d4', san: 'd4', tier: 'acceptable', reason: 'Peão da dama.' }
        ]
      },
      {
        uci: 'e7e5', san: 'e5',
        comment: 'Siciliana Invertida: a resposta mais direta ocupando o centro.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Inglesa Simétrica (favorita de Caruana e Karpov).' },
          { uci: 'g8f6', san: 'Nf6', tier: 'acceptable', reason: 'Flexível.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Reforça o controle sobre d5 e desenvolve naturalmente.',
        alternatives: [
          { uci: 'g2g3', san: 'g3', tier: 'good', reason: 'Prepara Bg2 imediatamente.' },
          { uci: 'g1f3', san: 'Nf3', tier: 'acceptable', reason: 'Pressiona e5.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Desenvolve preparando ...d5 ou ...Bb4.',
        alternatives: [
          { uci: 'b8c6', san: 'Nc6', tier: 'good', reason: 'Protege e5.' },
          { uci: 'f8b4', san: 'Bb4', tier: 'acceptable', reason: 'Ativo.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Sistema dos Quatro Cavalos: pressiona e5 e controla d4.',
        alternatives: [
          { uci: 'g2g3', san: 'g3', tier: 'good', reason: 'Fianqueto imediato.' },
          { uci: 'e2e3', san: 'e3', tier: 'acceptable', reason: 'Prepara d4.' }
        ]
      },
      {
        uci: 'b8c6', san: 'Nc6',
        comment: 'Defende e5 completando os Quatro Cavalos.',
        alternatives: [
          { uci: 'e5e4', san: 'e4', tier: 'good', reason: 'Ataca o cavalo de f3.' },
          { uci: 'f8b4', san: 'Bb4', tier: 'acceptable', reason: 'Linha ativa.' }
        ]
      },
      {
        uci: 'g2g3', san: 'g3',
        comment: 'Prepara o poderoso bispo da Inglesa em g2, mirando toda a diagonal h1-a8.',
        alternatives: [
          { uci: 'e2e3', san: 'e3', tier: 'good', reason: 'Sistema flexível.' },
          { uci: 'd2d4', san: 'd4', tier: 'acceptable', reason: 'Abre o centro.' }
        ]
      },
      {
        uci: 'd7d5', san: 'd5',
        comment: 'Ruptura central direta buscando iniciativa.',
        alternatives: [
          { uci: 'f8b4', san: 'Bb4', tier: 'good', reason: 'Pressiona c3.' },
          { uci: 'f8c5', san: 'Bc5', tier: 'acceptable', reason: 'Mira f2.' }
        ]
      },
      {
        uci: 'c4d5', san: 'cxd5',
        comment: 'Abre a coluna c para as Brancas.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Tensão central.' },
          { uci: 'f1g2', san: 'Bg2', tier: 'acceptable', reason: 'Desenvolve rápido.' }
        ]
      },
      {
        uci: 'f6d5', san: 'Nxd5',
        comment: 'Centraliza o cavalo.',
        alternatives: []
      },
      {
        uci: 'f1g2', san: 'Bg2',
        comment: 'O bispo em g2 é a alma da Inglesa: cria pressão por raio-X sobre d5 e b7.',
        alternatives: [
          { uci: 'd2d3', san: 'd3', tier: 'good', reason: 'Flexível.' },
          { uci: 'e2e3', san: 'e3', tier: 'acceptable', reason: 'Sólido.' }
        ]
      },
      {
        uci: 'd5b6', san: 'Nb6',
        comment: 'Retira o cavalo do raio-X mantendo controle central.',
        alternatives: [
          { uci: 'c8e6', san: 'Be6', tier: 'good', reason: 'Sustenta d5.' },
          { uci: 'd5c3', san: 'Nxc3', tier: 'acceptable', reason: 'Simplifica.' }
        ]
      },
      {
        uci: 'e1g1', san: 'O-O',
        comment: 'Rei em segurança; pronto para d3, Be3 e expansão na ala da dama.',
        alternatives: [
          { uci: 'd2d3', san: 'd3', tier: 'good', reason: 'Controla e4.' },
          { uci: 'a2a3', san: 'a3', tier: 'acceptable', reason: 'Prepara b4.' }
        ]
      },
      {
        uci: 'f8e7', san: 'Be7',
        comment: 'Prepara o roque com posição equilibrada.',
        alternatives: [
          { uci: 'f8c5', san: 'Bc5', tier: 'good', reason: 'Mais ativo.' },
          { uci: 'c8e6', san: 'Be6', tier: 'acceptable', reason: 'Controla d5.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Inglesa Simétrica (1...c5)',
        championRef: 'Karpov, Caruana e Carlsen',
        fromPly: 1,
        uci: ['c7c5', 'b1c3', 'b8c6', 'g2g3', 'g7g6', 'f1g2', 'f8g7'],
        comments: [
          'As Pretas espelham 1.c4 lutando por d4.',
          'Controla d5.',
          'Controla d4 simetricamente.',
          'Prepara o bispo na grande diagonal.',
          'Fianqueto simétrico das Pretas.',
          'Bispo forte em g2.',
          'Posição rica em manobras estratégicas.'
        ]
      }
    ]
  },

  {
    id: 'scandinavian-defense',
    coverImg: 'img/openings/scandinavian-defense.svg',
    name: 'Defesa Escandinava',
    shortName: 'Escandinava',
    eco: 'B01',
    side: 'b',
    style: 'Direta',
    summary:
      'Defesa prática que força a estrutura central já no lance 1. Usada como arma surpresa por Magnus Carlsen (contra Caruana em 2014) e muito eficiente para jogadores que querem estruturas claras.',
    cardMatchup: {
      type: 'good',
      label: 'Boa contra',
      shortTargets: '1. e4 (foge de Italiana e Ruy)',
      fullTargets: '1. e4 — Jogadores de Italiana, Ruy López e Escocesa',
      note: 'Força a ruptura central no lance 1, tira o adversário das linhas decoradas de 1...e5 e gera estrutura sólida.'
    },
    studyBasis: {
      masterFreq: '~1,5% a 2% Masters (muito popular em partidas rápidas e blitz)',
      winDrawLoss: { w: 41, d: 37, b: 22 },
      championshipGames: [
        'Fabiano Caruana vs Magnus Carlsen — Olimpíada de Tromsø 2014 (Vitória de Carlsen!)',
        'Viswanathan Anand vs Garry Kasparov — Mundial 1995 (Jogo 14)'
      ],
      notablePlayers: ['Magnus Carlsen', 'Viswanathan Anand', 'Ian Nepomniachtchi', 'John Bartholomew'],
      whyItsReal:
        'Apesar de expor a dama cedo, a estrutura de peões preta (semelhante à Caro-Kann com ...c6, ...Bf5, ...e6) é extremamente sólida e reduz drasticamente o volume de teoria a memorizar.',
      mainPlans: {
        w: 'Ganhar tempos atacando a dama preta (Cc3, Bd2), ocupar o centro com d4 e desenvolver rapidamente.',
        b: 'Recuar a dama com segurança (Da5-c7 ou Dd6), tirar o bispo de c8 antes de ...e6 e consolidar um bloco sólido.'
      }
    },
    demoPlies: 8,
    pgn: '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 c6 6. Bc4 Bf5 7. Bd2 e6',
    uci: [
      'e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5', 'd2d4',
      'g8f6', 'g1f3', 'c7c6', 'f1c4', 'c8f5', 'c1d2', 'e7e6'
    ],
    steps: [
      {
        uci: 'e2e4', san: 'e4',
        comment: 'As Brancas abrem com o peão do rei.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Peão da dama.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Inglesa.' }
        ]
      },
      {
        uci: 'd7d5', san: 'd5',
        comment: 'Define a Defesa Escandinava: ataca e4 imediatamente forçando reação clara.',
        alternatives: [
          { uci: 'e7e5', san: 'e5', tier: 'good', reason: 'Jogo aberto.' },
          { uci: 'c7c5', san: 'c5', tier: 'acceptable', reason: 'Siciliana.' }
        ]
      },
      {
        uci: 'e4d5', san: 'exd5',
        comment: 'Melhor resposta das Brancas: aceita o peão para ganhar tempo sobre a dama preta.',
        alternatives: [
          { uci: 'b1c3', san: 'Nc3', tier: 'good', reason: 'Defende e4.' },
          { uci: 'e4e5', san: 'e5', tier: 'acceptable', reason: 'Permite desenvolvimento fácil do bispo de c8.' }
        ]
      },
      {
        uci: 'd8d5', san: 'Qxd5',
        comment: 'Recaptura imediata no centro com estrutura limpa.',
        alternatives: [
          { uci: 'g8f6', san: 'Nf6', tier: 'good', reason: 'Escandinava Moderna: evita mover a dama cedo.' },
          { uci: 'c7c6', san: 'c6', tier: 'acceptable', reason: 'Gambito secundário.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Desenvolve atacando a dama com ganho de tempo.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Ocupa o centro.' },
          { uci: 'g1f3', san: 'Nf3', tier: 'acceptable', reason: 'Desenvolvimento rápido.' }
        ]
      },
      {
        uci: 'd5a5', san: 'Qa5',
        comment: 'Casa clássica da dama: mantém pressão na diagonal a5-e1 e prepara recuo seguro para c7.',
        alternatives: [
          { uci: 'd5d6', san: 'Qd6', tier: 'good', reason: 'Escolha de Carlsen vs Caruana (2014): muito prática!' },
          { uci: 'd5d8', san: 'Qd8', tier: 'acceptable', reason: 'Variante Valenciana ultra sólida.' }
        ]
      },
      {
        uci: 'd2d4', san: 'd4',
        comment: 'Ganha espaço central liberando o bispo de c1.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Desenvolvimento rápido.' },
          { uci: 'f1c4', san: 'Bc4', tier: 'acceptable', reason: 'Mira f7.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Desenvolve controlando d5 e e4.',
        alternatives: [
          { uci: 'c7c6', san: 'c6', tier: 'good', reason: 'Cria refúgio em c7.' },
          { uci: 'e7e5', san: 'e5', tier: 'acceptable', reason: 'Contragolpe tático.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Desenvolve visando Ce5 e controle central.',
        alternatives: [
          { uci: 'f1c4', san: 'Bc4', tier: 'good', reason: 'Diagonal ativa.' },
          { uci: 'c1d2', san: 'Bd2', tier: 'acceptable', reason: 'Prepara ataques descobertos.' }
        ]
      },
      {
        uci: 'c7c6', san: 'c6',
        comment: 'Garante a retirada da dama para c7 e restringe Cc3.',
        alternatives: [
          { uci: 'c8f5', san: 'Bf5', tier: 'good', reason: 'Ativa o bispo antes de ...e6.' },
          { uci: 'c8g4', san: 'Bg4', tier: 'acceptable', reason: 'Crava Cf3.' }
        ]
      },
      {
        uci: 'f1c4', san: 'Bc4',
        comment: 'Desenvolve mirando f7.',
        alternatives: [
          { uci: 'c1d2', san: 'Bd2', tier: 'good', reason: 'Raio-X sobre a dama.' },
          { uci: 'f3e5', san: 'Ne5', tier: 'acceptable', reason: 'Salto ativo.' }
        ]
      },
      {
        uci: 'c8f5', san: 'Bf5',
        comment: 'Ativa o bispo fora da cadeia de peões (estrutura irmã da Caro-Kann!).',
        alternatives: [
          { uci: 'c8g4', san: 'Bg4', tier: 'good', reason: 'Crava Cf3.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Mais passivo.' }
        ]
      },
      {
        uci: 'c1d2', san: 'Bd2',
        comment: 'Desenvolve criando pressão indireta sobre Da5.',
        alternatives: [
          { uci: 'e1g1', san: 'O-O', tier: 'good', reason: 'Roque curto.' },
          { uci: 'f3e5', san: 'Ne5', tier: 'acceptable', reason: 'Pressiona f7.' }
        ]
      },
      {
        uci: 'e7e6', san: 'e6',
        comment: 'Fortaleza preta concluída com todas as peças leves livres.',
        alternatives: [
          { uci: 'b8d7', san: 'Nbd7', tier: 'good', reason: 'Prepara roque grande.' },
          { uci: 'a5c7', san: 'Qc7', tier: 'acceptable', reason: 'Sai do raio-X de Bd2.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Escandinava Moderna (2...Cf6)',
        championRef: 'Alternativa sólida evitando expor a dama',
        fromPly: 3,
        uci: ['g8f6', 'd2d4', 'f6d5', 'g1f3', 'c8g4'],
        comments: [
          'Pretende recapturar em d5 com o cavalo.',
          'As Brancas conquistam o centro.',
          'Recaptura mantendo a dama segura.',
          'Desenvolvimento natural.',
          'Crava o cavalo gerando pressão ativa.'
        ]
      }
    ]
  },

  {
    id: 'pirc-defense',
    coverImg: 'img/openings/pirc-defense.svg',
    name: 'Defesa Pirc',
    shortName: 'Defesa Pirc',
    eco: 'B08',
    side: 'b',
    style: 'Hipermoderna',
    summary:
      'Defesa hipermoderna contra 1.e4 usada por Bobby Fischer no Mundial 1972 (Jogo 17) e por especialistas modernos quando precisam vencer de Pretas evitando posições simétricas.',
    cardMatchup: {
      type: 'good',
      label: 'Boa contra',
      shortTargets: '1. e4 (Italiana e setups lentos)',
      fullTargets: '1. e4 — Aberturas clássicas e setups posicionais lentos',
      note: 'Evita teoria simétrica e prepara contra-golpes flexíveis no centro com ...e5 ou ...c5 após o fianqueto em g7.'
    },
    studyBasis: {
      masterFreq: '~1,5% a 2% Masters (arma surpresa hipermoderna)',
      winDrawLoss: { w: 42, d: 36, b: 22 },
      championshipGames: [
        'Boris Spassky vs Bobby Fischer — Mundial 1972 (Jogo 17)',
        'Garry Kasparov e Alexander Grischuk em jogos decisivos'
      ],
      notablePlayers: ['Bobby Fischer', 'Alexander Grischuk', 'Mikhail Gurevich', 'Vasyl Ivanchuk'],
      whyItsReal:
        'A Pirc tem baixíssima taxa de empates (~36%) porque permite que as Brancas formem um centro amplo em troca de contra-ataque feroz com Bg7 e rupturas ...e5/...c5.',
      mainPlans: {
        w: 'Atacar com o Ataque Austríaco (f4-Cf3-e5) ou Sistema 150 (Be3-Dd2-Bh6) antes que as Pretas se consolidem.',
        b: 'Completar o fianqueto Bg7 + O-O e minar o centro branco com ...e5 ou ...c5.'
      }
    },
    demoPlies: 8,
    pgn: '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Nf3 Bg7 5. Be2 O-O 6. O-O c6 7. h3 Nbd7',
    uci: [
      'e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'g1f3',
      'f8g7', 'f1e2', 'e8g8', 'e1g1', 'c7c6', 'h2h3', 'b8d7'
    ],
    steps: [
      {
        uci: 'e2e4', san: 'e4',
        comment: 'Abertura clássica do peão do rei.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Peão da dama.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Inglesa.' }
        ]
      },
      {
        uci: 'd7d6', san: 'd6',
        comment: 'Inicia a Defesa Pirc: controla e5 mantendo total flexibilidade.',
        alternatives: [
          { uci: 'g7g6', san: 'g6', tier: 'good', reason: 'Defesa Moderna.' },
          { uci: 'g8f6', san: 'Nf6', tier: 'acceptable', reason: 'Defesa Alekhine.' }
        ]
      },
      {
        uci: 'd2d4', san: 'd4',
        comment: 'As Brancas constroem um centro amplo.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Flexível.' },
          { uci: 'b1c3', san: 'Nc3', tier: 'acceptable', reason: 'Pode transpor.' }
        ]
      },
      {
        uci: 'g8f6', san: 'Nf6',
        comment: 'Ataca e4 forçando defesa.',
        alternatives: [
          { uci: 'g7g6', san: 'g6', tier: 'good', reason: 'Fianqueto antes de ...Cf6.' },
          { uci: 'b8d7', san: 'Nd7', tier: 'acceptable', reason: 'Prepara ...e5.' }
        ]
      },
      {
        uci: 'b1c3', san: 'Nc3',
        comment: 'Defesa natural para e4.',
        alternatives: [
          { uci: 'f2f3', san: 'f3', tier: 'good', reason: 'Prepara Be3 e Dd2.' },
          { uci: 'f1d3', san: 'Bd3', tier: 'acceptable', reason: 'Mantém c3 disponível.' }
        ]
      },
      {
        uci: 'g7g6', san: 'g6',
        comment: 'Prepara o fianqueto do bispo em g7, peça-chave da Pirc.',
        alternatives: [
          { uci: 'e7e5', san: 'e5', tier: 'good', reason: 'Transpõe à Philidor.' },
          { uci: 'c7c6', san: 'c6', tier: 'acceptable', reason: 'Defesa Checa.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Sistema Clássico: desenvolvimento sólido e harmonioso.',
        alternatives: [
          { uci: 'f2f4', san: 'f4', tier: 'good', reason: 'Ataque Austríaco: a tentativa mais crítica contra a Pirc.' },
          { uci: 'c1e3', san: 'Be3', tier: 'acceptable', reason: 'Ataque 150.' }
        ]
      },
      {
        uci: 'f8g7', san: 'Bg7',
        comment: 'O bispo domina a grande diagonal mirando d4.',
        alternatives: [
          { uci: 'c7c6', san: 'c6', tier: 'good', reason: 'Controla d5 e b5.' },
          { uci: 'b8d7', san: 'Nbd7', tier: 'acceptable', reason: 'Prepara ...e5.' }
        ]
      },
      {
        uci: 'f1e2', san: 'Be2',
        comment: 'Prepara o roque mantendo solidez.',
        alternatives: [
          { uci: 'h2h3', san: 'h3', tier: 'good', reason: 'Impede ...Bg4.' },
          { uci: 'f1c4', san: 'Bc4', tier: 'acceptable', reason: 'Mais agressivo.' }
        ]
      },
      {
        uci: 'e8g8', san: 'O-O',
        comment: 'Coloca o rei em segurança atrás do fianqueto.',
        alternatives: [
          { uci: 'c7c6', san: 'c6', tier: 'good', reason: 'Prepara ...b5.' },
          { uci: 'b8c6', san: 'Nc6', tier: 'acceptable', reason: 'Pressiona d4.' }
        ]
      },
      {
        uci: 'e1g1', san: 'O-O',
        comment: 'Roque branco completando o desenvolvimento inicial.',
        alternatives: [
          { uci: 'h2h3', san: 'h3', tier: 'good', reason: 'Previne ...Bg4.' },
          { uci: 'c1e3', san: 'Be3', tier: 'acceptable', reason: 'Controla d4.' }
        ]
      },
      {
        uci: 'c7c6', san: 'c6',
        comment: 'Reforça d5 preparando contrajogo com ...b5 ou ...e5.',
        alternatives: [
          { uci: 'b8c6', san: 'Nc6', tier: 'good', reason: 'Prepara ...e5.' },
          { uci: 'c8g4', san: 'Bg4', tier: 'acceptable', reason: 'Ataca a defesa de d4.' }
        ]
      },
      {
        uci: 'h2h3', san: 'h3',
        comment: 'Evita ...Bg4 antes de jogar Be3.',
        alternatives: [
          { uci: 'a2a4', san: 'a4', tier: 'good', reason: 'Impede ...b5.' },
          { uci: 'f1e1', san: 'Re1', tier: 'acceptable', reason: 'Superprotege e4.' }
        ]
      },
      {
        uci: 'b8d7', san: 'Nbd7',
        comment: 'Apoia o próximo golpe central ...e5 com boa coordenação.',
        alternatives: [
          { uci: 'b7b5', san: 'b5', tier: 'good', reason: 'Contrajogo imediato na ala da dama.' },
          { uci: 'd8c7', san: 'Qc7', tier: 'acceptable', reason: 'Prepara ...e5.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Ataque Austríaco (4.f4)',
        championRef: 'Teste teórico mais agudo da Pirc',
        fromPly: 6,
        uci: ['f2f4', 'f8g7', 'g1f3', 'e8g8', 'f1d3'],
        comments: [
          'Centro massivo com três peões.',
          'Fianqueto essencial.',
          'Apoia o avanço e5.',
          'Protege o rei antes da abertura central.',
          'Desenvolve visando roque e ataque.'
        ]
      }
    ]
  },

  {
    id: 'kings-gambit',
    coverImg: 'img/openings/kings-gambit.svg',
    name: 'Gambito do Rei',
    shortName: 'Gambito do Rei',
    eco: 'C37',
    side: 'w',
    style: 'Tática',
    summary:
      'Abertura romântica lendária de Boris Spassky (que nunca perdeu uma partida oficial com ela!), Judit Polgár e Ian Nepomniachtchi. Sacrifica o peão f por desenvolvimento explosivo e coluna f aberta.',
    cardMatchup: {
      type: 'bad',
      label: 'Ruim contra',
      shortTargets: 'Defesa Fischer (3... d6) e Falkbeer',
      fullTargets: 'Defesa Fischer (2... exf4 3. Cf3 d6) e Contragambito Falkbeer (2... d5)',
      note: 'A Defesa Fischer segura o peão extra com avaliação favorável às Pretas (-0.3) e o Falkbeer explora o rei branco aberto.'
    },
    studyBasis: {
      masterFreq: '~0,8% a 1% Masters (arma surpresa letal em blitz e torneios)',
      winDrawLoss: { w: 43, d: 27, b: 30 },
      championshipGames: [
        'Boris Spassky vs Bobby Fischer — Mar del Plata 1960 (Vitória de Spassky!)',
        'Ian Nepomniachtchi — arma tática surpresa em super-torneios'
      ],
      notablePlayers: ['Boris Spassky', 'Judit Polgár', 'Ian Nepomniachtchi', 'Hikaru Nakamura'],
      whyItsReal:
        'Com apenas ~27% de empates em Masters (uma das menores taxas do xadrez), o Gambito do Rei força tática pura desde o lance 2 e pune impiedosamente qualquer erro defensivo das Pretas.',
      mainPlans: {
        w: 'Abrir a coluna f, controlar o centro com d4, desenvolver Bc4 + O-O e atacar f7 com todas as peças.',
        b: 'Ou consolidar o peão extra com ...g5-...Bg7-...d6, ou devolver o peão com ...d5 (Defesa Moderna/Falkbeer) por igualdade rápida.'
      }
    },
    demoPlies: 8,
    pgn: '1. e4 e5 2. f4 exf4 3. Nf3 g5 4. Bc4 Bg7 5. O-O d6 6. d4 h6 7. c3 Nc6',
    uci: [
      'e2e4', 'e7e5', 'f2f4', 'e5f4', 'g1f3', 'g7g5', 'f1c4',
      'f8g7', 'e1g1', 'd7d6', 'd2d4', 'h7h6', 'c2c3', 'b8c6'
    ],
    steps: [
      {
        uci: 'e2e4', san: 'e4',
        comment: 'Controla o centro e abre linhas para o ataque.',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Peão da dama.' },
          { uci: 'c2c4', san: 'c4', tier: 'acceptable', reason: 'Inglesa.' }
        ]
      },
      {
        uci: 'e7e5', san: 'e5',
        comment: 'Resposta clássica ocupando o centro.',
        alternatives: [
          { uci: 'c7c5', san: 'c5', tier: 'good', reason: 'Siciliana.' },
          { uci: 'e7e6', san: 'e6', tier: 'acceptable', reason: 'Francesa.' }
        ]
      },
      {
        uci: 'f2f4', san: 'f4',
        comment: 'O Gambito do Rei! Oferece o peão f para desviar o peão preto de e5, abrir a coluna f e dominar o centro com d4.',
        alternatives: [
          { uci: 'g1f3', san: 'Nf3', tier: 'good', reason: 'Desenvolvimento clássico.' },
          { uci: 'b1c3', san: 'Nc3', tier: 'acceptable', reason: 'Abertura de Viena.' }
        ]
      },
      {
        uci: 'e5f4', san: 'exf4',
        comment: 'Gambito do Rei Aceito: resposta mais crítica.',
        alternatives: [
          { uci: 'f8c5', san: 'Bc5', tier: 'good', reason: 'Gambito do Rei Recusado.' },
          { uci: 'd7d5', san: 'd5', tier: 'acceptable', reason: 'Contragambito Falkbeer.' }
        ]
      },
      {
        uci: 'g1f3', san: 'Nf3',
        comment: 'Impede o xeque incômodo ...Dh4+ desenvolvendo uma peça.',
        alternatives: [
          { uci: 'f1c4', san: 'Bc4', tier: 'good', reason: 'Gambito do Bispo.' },
          { uci: 'b1c3', san: 'Nc3', tier: 'acceptable', reason: 'Permite ...Dh4+.' }
        ]
      },
      {
        uci: 'g7g5', san: 'g5',
        comment: 'Sustenta o peão extra em f4 e ameaça ...g4.',
        alternatives: [
          { uci: 'd7d5', san: 'd5', tier: 'good', reason: 'Defesa Moderna: devolve o peão por jogo livre.' },
          { uci: 'g8f6', san: 'Nf6', tier: 'acceptable', reason: 'Defesa Schallopp.' }
        ]
      },
      {
        uci: 'f1c4', san: 'Bc4',
        comment: 'Mira diretamente f7 e prepara o roque curto.',
        alternatives: [
          { uci: 'h2h4', san: 'h4', tier: 'good', reason: 'Mina a cadeia em g5.' },
          { uci: 'd2d4', san: 'd4', tier: 'acceptable', reason: 'Ocupa o centro.' }
        ]
      },
      {
        uci: 'f8g7', san: 'Bg7',
        comment: 'Protege a ala do rei e prepara ...h6 e ...d6.',
        alternatives: [
          { uci: 'g5g4', san: 'g4', tier: 'good', reason: 'Convida o lendário Gambito Muzio (5.O-O gxf3 6.Dxf3!).' },
          { uci: 'd7d6', san: 'd6', tier: 'acceptable', reason: 'Defesa Fischer.' }
        ]
      },
      {
        uci: 'e1g1', san: 'O-O',
        comment: 'A torre já entra na coluna f semiaberta atacando f4 e f7!',
        alternatives: [
          { uci: 'd2d4', san: 'd4', tier: 'good', reason: 'Centro imediato.' },
          { uci: 'h2h4', san: 'h4', tier: 'acceptable', reason: 'Ataca g5.' }
        ]
      },
      {
        uci: 'd7d6', san: 'd6',
        comment: 'Controla e5 e libera o bispo de c8.',
        alternatives: [
          { uci: 'h7h6', san: 'h6', tier: 'good', reason: 'Apoia g5.' },
          { uci: 'b8c6', san: 'Nc6', tier: 'acceptable', reason: 'Pressão em d4.' }
        ]
      },
      {
        uci: 'd2d4', san: 'd4',
        comment: 'Centro dominante e iniciativa plena das Brancas.',
        alternatives: [
          { uci: 'c2c3', san: 'c3', tier: 'good', reason: 'Prepara d4.' },
          { uci: 'b1c3', san: 'Nc3', tier: 'acceptable', reason: 'Rápido.' }
        ]
      },
      {
        uci: 'h7h6', san: 'h6',
        comment: 'Consolida a cadeia f4-g5-h6.',
        alternatives: [
          { uci: 'b8c6', san: 'Nc6', tier: 'good', reason: 'Ativo.' },
          { uci: 'c8e6', san: 'Be6', tier: 'acceptable', reason: 'Desafia Bc4.' }
        ]
      },
      {
        uci: 'c2c3', san: 'c3',
        comment: 'Reforça d4 e abre a diagonal para Db3.',
        alternatives: [
          { uci: 'b1c3', san: 'Nc3', tier: 'good', reason: 'Desenvolvimento direto.' },
          { uci: 'g2g3', san: 'g3', tier: 'acceptable', reason: 'Ruptura agressiva.' }
        ]
      },
      {
        uci: 'b8c6', san: 'Nc6',
        comment: 'Desenvolvimento harmonioso antes de ...Cge7 e roque.',
        alternatives: [
          { uci: 'g8e7', san: 'Ne7', tier: 'good', reason: 'Prepara roque.' },
          { uci: 'd8e7', san: 'Qe7', tier: 'acceptable', reason: 'Apoia e4.' }
        ]
      }
    ],
    variations: [
      {
        name: 'Gambito do Rei Recusado (2...Bc5)',
        championRef: 'Resposta clássica segura contra o Gambito do Rei',
        fromPly: 3,
        uci: ['f8c5', 'g1f3', 'd7d6', 'b1c3', 'g8f6'],
        comments: [
          'Recusa o peão e impede o roque curto branco.',
          'Ataca e5.',
          'Sustenta e5.',
          'Desenvolve visando Bc4.',
          'Posição equilibrada.'
        ]
      },
      {
        name: 'Contragambito Falkbeer (2...d5)',
        championRef: 'Contra-ataque tático no centro',
        fromPly: 3,
        uci: ['d7d5', 'e4d5', 'e5e4', 'd2d3', 'g8f6'],
        comments: [
          'Contra-ataca no centro sem medo.',
          'Captura em d5.',
          'Ganha espaço restringindo Cg1.',
          'Combate o peão avançado.',
          'Desenvolve com iniciativa.'
        ]
      }
    ]
  }
];
