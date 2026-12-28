/**
 * ============================================================================
 * BASE DE CONFRONTOS, RESPOSTAS DO OPONENTE E WINRATES REAIS (MASTERS / ELITE)
 * ============================================================================
 * Para cada uma das 16 aberturas do repertório, lista:
 * - Quais aberturas/variantes o ADVERSÁRIO pode jogar contra você
 * - Qual é a arma estatisticamente mais forte contra a sua abertura
 * - Frequência aproximada e taxas reais de vitória / empate / derrota (W/D/L)
 * - Ideia do adversário + seu melhor plano de resposta + linha UCI clicável
 *
 * Arquivo 100% editável separadamente da lógica da interface.
 */

(function (global) {
  'use strict';

  global.OPENING_MATCHUPS = {
    'caro-kann': {
      opponentSide: 'w',
      headline: 'O que as Brancas podem jogar contra a Caro-Kann',
      bestCounterSummary:
        'A Variante do Avanço (3. e5) é hoje a arma mais forte e testada das Brancas na elite (+0.4, 39% de vitórias), seguida pela Clássica (3. Cc3). Em partidas de clube, a Fantasia (3. f3) gera posições muito agudas.',
      weapons: [
        {
          id: 'ck-advance',
          name: 'Variante do Avanço (3. e5)',
          eco: 'B12',
          movesSan: '1. e4 c6 2. d4 d5 3. e5 Bf5',
          uci: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4e5', 'c8f5', 'g1f3', 'e7e6', 'f1e2', 'c6c5'],
          freqPct: 39,
          wdl: { w: 39, d: 34, b: 27 },
          evalTag: '+0.4',
          badge: 'Mais forte contra a Caro-Kann',
          isBestAgainst: true,
          opponentIdea: 'Ganha espaço no centro com e5 e busca ataque na ala do rei (Sistema Short ou Tal).',
          yourCounter: 'Desenvolva 3... Bf5 antes de e6 e golpeie a base do centro branco com ...c5 e ...Cc6.'
        },
        {
          id: 'ck-classical',
          name: 'Variante Clássica (3. Cc3)',
          eco: 'B18',
          movesSan: '1. e4 c6 2. d4 d5 3. Cc3 dxe4 4. Cxe4 Bf5',
          uci: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'c8f5', 'e4g3', 'f5g6'],
          freqPct: 27,
          wdl: { w: 36, d: 39, b: 25 },
          evalTag: '+0.3',
          badge: 'Linha Principal Clássica',
          isBestAgainst: false,
          opponentIdea: 'Mantém vantagem de desenvolvimento e busca ataque com h4-h5 contra o bispo de g6.',
          yourCounter: 'Jogue 4... Bf5 (ou 4... Cd7 Karpov), recue o bispo para h7 com ...h6 e faça roque com estrutura sólida.'
        },
        {
          id: 'ck-exchange',
          name: 'Variante das Trocas (3. exd5)',
          eco: 'B13',
          movesSan: '1. e4 c6 2. d4 d5 3. exd5 cxd5 4. Bd3',
          uci: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4d5', 'c6d5', 'f1d3', 'b8c6', 'c2c3', 'g8f6'],
          freqPct: 16,
          wdl: { w: 34, d: 38, b: 28 },
          evalTag: '+0.1',
          badge: 'Mais segura',
          isBestAgainst: false,
          opponentIdea: 'Simplifica o centro cedo e busca jogo calmo com Bd3, Bf4 e ataque na ala do rei.',
          yourCounter: 'Coloque o bispo em g4 ou f5, desenvolva ...Cc6, ...Cf6, ...e6 e prepare o ataque de minoria com ...b5-b4.'
        },
        {
          id: 'ck-panov',
          name: 'Ataque Panov-Botvinnik (4. c4)',
          eco: 'B14',
          movesSan: '1. e4 c6 2. d4 d5 3. exd5 cxd5 4. c4',
          uci: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4d5', 'c6d5', 'c2c4', 'g8f6', 'b1c3', 'e7e6'],
          freqPct: 9,
          wdl: { w: 38, d: 35, b: 27 },
          evalTag: '+0.3',
          badge: 'Mais aguda',
          isBestAgainst: false,
          opponentIdea: 'Cria uma posição dinâmica de Peão da Dama Isolado (IQP) com pressão rápida em d5.',
          yourCounter: 'Bloqueie a casa d5 com ...Cf6, ...e6 e ...Be7; no final, o peão isolado de d4 vira alvo das Pretas.'
        },
        {
          id: 'ck-two-knights',
          name: 'Dois Cavalos (2. Cc3 / 3. Cf3)',
          eco: 'B11',
          movesSan: '1. e4 c6 2. Cc3 d5 3. Cf3 Bg4',
          uci: ['e2e4', 'c7c6', 'b1c3', 'd7d5', 'g1f3', 'c8g4', 'h2h3', 'g4f3', 'd1f3', 'e7e6'],
          freqPct: 6,
          wdl: { w: 36, d: 35, b: 29 },
          evalTag: '+0.2',
          badge: 'Popular online',
          isBestAgainst: false,
          opponentIdea: 'Evita a teoria principal e tenta obter o par de bispos rapidamente.',
          yourCounter: 'Crave com 3... Bg4, troque em f3 e construa uma muralha intransponível de peões em casas claras (...e6, ...Cf6, ...Be7).'
        },
        {
          id: 'ck-fantasy',
          name: 'Variante Fantasia (3. f3)',
          eco: 'B12',
          movesSan: '1. e4 c6 2. d4 d5 3. f3 dxe4 4. fxe4 e5',
          uci: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'f2f3', 'd5e4', 'f3e4', 'e7e5', 'g1f3', 'c8g4'],
          freqPct: 3,
          wdl: { w: 40, d: 26, b: 34 },
          evalTag: '+0.1',
          badge: 'Surpresa de clube',
          isBestAgainst: false,
          opponentIdea: 'Mantém o centro e4-d4 intacto para abrir a coluna f, mas enfraquece a diagonal e1-h4.',
          yourCounter: 'Contra-ataque no centro imediatamente com 3... dxe4 4. fxe4 e5! (ou 3... e6) punindo a fraqueza de f3.'
        }
      ]
    },

    'sicilian-defense': {
      opponentSide: 'w',
      headline: 'O que as Brancas podem jogar contra a Siciliana',
      bestCounterSummary:
        'A Siciliana Aberta (2. Cf3 e 3. d4) é de longe a resposta mais forte e perigosa das Brancas (+0.5), especialmente o Ataque Inglês (Be3/f3) e Bg5. Sistemas Anti-Siciliana como Alapin e Rossolimo são escolhas sólidas para evitar teoria pesada.',
      weapons: [
        {
          id: 'sic-open',
          name: 'Siciliana Aberta (3. d4)',
          eco: 'B90',
          movesSan: '1. e4 c5 2. Cf3 d6 3. d4 cxd4 4. Cxd4 Cf6 5. Cc3 a6',
          uci: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6'],
          freqPct: 58,
          wdl: { w: 40, d: 31, b: 29 },
          evalTag: '+0.5',
          badge: 'Mais forte contra a Siciliana',
          isBestAgainst: true,
          opponentIdea: 'Abre o centro cedo buscando desenvolvimento rápido e ataque direto ao rei preto.',
          yourCounter: 'Controle b5/e5 com ...a6 (Najdorf), ...e5 ou ...e6 e lance contra-ataque fulminante na coluna c.'
        },
        {
          id: 'sic-moscow',
          name: 'Ataque Moscou / Rossolimo (3. Bb5+)',
          eco: 'B52',
          movesSan: '1. e4 c5 2. Cf3 d6 3. Bb5+ Bd7',
          uci: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'f1b5', 'c8d7', 'b5d7', 'd8d7', 'c2c4', 'b8c6'],
          freqPct: 16,
          wdl: { w: 36, d: 38, b: 26 },
          evalTag: '+0.3',
          badge: 'Escolha de Carlsen',
          isBestAgainst: false,
          opponentIdea: 'Evita a Najdorf e busca vantagem posicional estável com c4 (estrutura Maróczy).',
          yourCounter: 'Troque os bispos com 3... Bd7 (ou bloqueie com ...Cc6) e lute pelo controle de d4.'
        },
        {
          id: 'sic-alapin',
          name: 'Variante Alapin (2. c3)',
          eco: 'B22',
          movesSan: '1. e4 c5 2. c3 Cf6 3. e5 Cd5',
          uci: ['e2e4', 'c7c5', 'c2c3', 'g8f6', 'e4e5', 'f6d5', 'd2d4', 'c5d4', 'g1f3', 'b8c6'],
          freqPct: 14,
          wdl: { w: 37, d: 34, b: 29 },
          evalTag: '+0.2',
          badge: 'Anti-Siciliana popular',
          isBestAgainst: false,
          opponentIdea: 'Prepara d4 mantendo um peão no centro e fugindo das linhas táticas da Aberta.',
          yourCounter: 'Responda com 2... Cf6 (ou 2... d5) atacando e4 imediatamente para igualar sem sofrer ataque.'
        },
        {
          id: 'sic-closed',
          name: 'Siciliana Fechada / Ataque Grand Prix (2. Cc3)',
          eco: 'B23',
          movesSan: '1. e4 c5 2. Cc3 Cc6 3. g3 g6 4. Bg2 Bg7',
          uci: ['e2e4', 'c7c5', 'b1c3', 'b8c6', 'g2g3', 'g7g6', 'f1g2', 'f8g7', 'd2d3', 'd7d6'],
          freqPct: 12,
          wdl: { w: 36, d: 32, b: 32 },
          evalTag: '+0.1',
          badge: 'Ataque na ala do rei',
          isBestAgainst: false,
          opponentIdea: 'Fianqueta o bispo ou joga f4 buscando ataque direto na ala do rei sem abrir d4.',
          yourCounter: 'Desenvolva com ...Cc6, ...g6, ...Bg7 e ganhe espaço decisivo na ala da dama com ...Tb8 e ...b5.'
        }
      ]
    },

    'queens-gambit': {
      opponentSide: 'b',
      headline: 'Como as Pretas podem responder ao Gambito da Dama',
      bestCounterSummary:
        'A Defesa Recusada (2... e6) e a Defesa Eslava (2... c6) são as respostas mais confiáveis das Pretas (empate sólido em ~45% dos jogos Masters). A Defesa Semi-Eslava gera as batalhas mais táticas.',
      weapons: [
        {
          id: 'qg-qgd',
          name: 'Gambito da Dama Recusado (2... e6)',
          eco: 'D37',
          movesSan: '1. d4 d5 2. c4 e6 3. Cc3 Cf6 4. Cf3 Be7',
          uci: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'g1f3', 'f8e7', 'c1f4', 'e8g8'],
          freqPct: 48,
          wdl: { w: 36, d: 45, b: 19 },
          evalTag: '+0.3',
          badge: 'Mais sólida contra o QG',
          isBestAgainst: true,
          opponentIdea: 'Mantém um ponto forte em d5 e só libera o bispo de c8 depois de completar o desenvolvimento.',
          yourCounter: 'Jogue Bf4 ou Bg5, pressione d5 e prepare a estrutura Carlsbad (cxd5) com ataque de minoria b4-b5.'
        },
        {
          id: 'qg-slav',
          name: 'Defesa Eslava (2... c6)',
          eco: 'D15',
          movesSan: '1. d4 d5 2. c4 c6 3. Cf3 Cf6 4. Cc3 dxc4',
          uci: ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3', 'd5c4', 'a2a4', 'c8f5'],
          freqPct: 30,
          wdl: { w: 35, d: 44, b: 21 },
          evalTag: '+0.3',
          badge: 'Escolha de Mundiais',
          isBestAgainst: false,
          opponentIdea: 'Sustenta d5 sem trancar o bispo de casas claras c8.',
          yourCounter: 'Após 4... dxc4, impeça ...b5 com 5. a4 e conquiste o centro com e3/e4.'
        },
        {
          id: 'qg-qga',
          name: 'Gambito da Dama Aceito (2... dxc4)',
          eco: 'D20',
          movesSan: '1. d4 d5 2. c4 dxc4 3. Cf3 Cf6 4. e3',
          uci: ['d2d4', 'd7d5', 'c2c4', 'd5c4', 'g1f3', 'g8f6', 'e2e3', 'e7e6', 'f1c4', 'c7c5'],
          freqPct: 14,
          wdl: { w: 38, d: 42, b: 20 },
          evalTag: '+0.4',
          badge: 'Jogo ativo de peças',
          isBestAgainst: false,
          opponentIdea: 'Entrega o centro temporariamente para liberar rapidamente suas peças com ...c5.',
          yourCounter: 'Recupere c4 confortavelmente com 3. Cf3 e 4. e3 (ou 3. e4 agressivo) mantendo vantagem espacial.'
        },
        {
          id: 'qg-albin',
          name: 'Contragambito Albin (2... e5)',
          eco: 'D08',
          movesSan: '1. d4 d5 2. c4 e5 3. dxe5 d4',
          uci: ['d2d4', 'd7d5', 'c2c4', 'e7e5', 'd4e5', 'd5d4', 'g1f3', 'b8c6', 'g2g3', 'c8e6'],
          freqPct: 8,
          wdl: { w: 47, d: 24, b: 29 },
          evalTag: '+0.8',
          badge: 'Armadilha de clube',
          isBestAgainst: false,
          opponentIdea: 'Sacrifica um peão para cravar um peão incômodo em d4 e criar armadilhas táticas.',
          yourCounter: 'Aceite com 3. dxe5, desenvolva 4. Cf3 e fianquete com g3-Bg2: o peão extra de e5 dá grande vantagem.'
        }
      ]
    },

    'ruy-lopez': {
      opponentSide: 'b',
      headline: 'Como as Pretas podem responder à Abertura Espanhola (Ruy López)',
      bestCounterSummary:
        'A Defesa Berlim (3... Cf6) tem a maior taxa de neutralização contra a Ruy López na elite (48% de empates e apenas 31% de vitórias brancas). A Morphy (3... a6) continua sendo a resposta mais combativa.',
      weapons: [
        {
          id: 'rl-berlin',
          name: 'Defesa Berlim (3... Cf6)',
          eco: 'C67',
          movesSan: '1. e4 e5 2. Cf3 Cc6 3. Bb5 Cf6 4. O-O Cxe4',
          uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6', 'e1g1', 'f6e4', 'd2d4', 'e4d6'],
          freqPct: 36,
          wdl: { w: 31, d: 48, b: 21 },
          evalTag: '+0.2',
          badge: 'Mais difícil de furar',
          isBestAgainst: true,
          opponentIdea: 'Troca damas cedo (Muralha de Berlim) ou iguala solidamente com 4. d3 Bc5.',
          yourCounter: 'Use 4. d3 (Anti-Berlim) para manter damas no tabuleiro e pressionar lentamente com c3 e Te1.'
        },
        {
          id: 'rl-morphy',
          name: 'Defesa Morphy / Fechada (3... a6)',
          eco: 'C88',
          movesSan: '1. e4 e5 2. Cf3 Cc6 3. Bb5 a6 4. Ba4 Cf6 5. O-O Be7',
          uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7'],
          freqPct: 48,
          wdl: { w: 37, d: 41, b: 22 },
          evalTag: '+0.4',
          badge: 'Linha Principal',
          isBestAgainst: false,
          opponentIdea: 'Expulsa o bispo com ...a6/...b5 e prepara ...d6 ou o Ataque Marshall (...d5).',
          yourCounter: 'Siga com Te1, c3, d4 (ou 8. a4 Anti-Marshall) e manobre o cavalo Cb1-d2-f1-g3.'
        },
        {
          id: 'rl-open',
          name: 'Abertura Espanhola Aberta (5... Cxe4)',
          eco: 'C80',
          movesSan: '1. e4 e5 2. Cf3 Cc6 3. Bb5 a6 4. Ba4 Cf6 5. O-O Cxe4',
          uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f6e4'],
          freqPct: 9,
          wdl: { w: 38, d: 39, b: 23 },
          evalTag: '+0.4',
          badge: 'Dinâmica e ativa',
          isBestAgainst: false,
          opponentIdea: 'Captura e4 imediatamente buscando peças muito ativas e contra-jogo na ala da dama.',
          yourCounter: 'Jogue 6. d4 b5 7. Bb3 d5 8. dxe5 Be6 e explore a segurança superior do rei branco.'
        },
        {
          id: 'rl-schliemann',
          name: 'Gambito Schliemann (3... f5)',
          eco: 'C63',
          movesSan: '1. e4 e5 2. Cf3 Cc6 3. Bb5 f5 4. Cc3',
          uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'f7f5', 'b1c3', 'f5e4', 'c3e4', 'd7d5'],
          freqPct: 7,
          wdl: { w: 44, d: 28, b: 28 },
          evalTag: '+0.6',
          badge: 'Surpresa tática',
          isBestAgainst: false,
          opponentIdea: 'Ataca o centro com ...f5 para abrir a coluna f e puxar você para complicações.',
          yourCounter: 'Responda com 4. Cc3! (evitando 4. exf5) para punir a fraqueza da diagonal e8-h5.'
        }
      ]
    },

    'italian-game': {
      opponentSide: 'b',
      headline: 'Como as Pretas podem responder à Abertura Italiana',
      bestCounterSummary:
        'A Defesa dos Dois Cavalos (3... Cf6) é a tentativa mais ativa das Pretas contra a Italiana, enquanto o Giuoco Piano / Pianissimo (3... Bc5) oferece o duelo estratégico mais equilibrado da elite atual.',
      weapons: [
        {
          id: 'it-two-knights',
          name: 'Defesa dos Dois Cavalos (3... Cf6)',
          eco: 'C55',
          movesSan: '1. e4 e5 2. Cf3 Cc6 3. Bc4 Cf6 4. d3',
          uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3', 'f8c5', 'c2c3', 'd7d6'],
          freqPct: 45,
          wdl: { w: 36, d: 39, b: 25 },
          evalTag: '+0.3',
          badge: 'Mais testadora',
          isBestAgainst: true,
          opponentIdea: 'Ataca e4 imediatamente e força você a escolher entre o tático 4. Cg5 ou o posicional 4. d3.',
          yourCounter: 'Com 4. d3 (ou 4. Cg5 d5 5. exd5 Ca5) você mantém pressão estável sem cair em contra-ataques.'
        },
        {
          id: 'it-giuoco',
          name: 'Jogo Calmo (Giuoco Piano — 3... Bc5)',
          eco: 'C54',
          movesSan: '1. e4 e5 2. Cf3 Cc6 3. Bc4 Bc5 4. c3 Cf6 5. d3',
          uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d3', 'd7d6'],
          freqPct: 47,
          wdl: { w: 37, d: 40, b: 23 },
          evalTag: '+0.3',
          badge: 'Mainline moderna',
          isBestAgainst: false,
          opponentIdea: 'Espelha o controle de d4 e busca contra-jogo no centro com ...d6, ...a6 e ...Ba7.',
          yourCounter: 'Jogue c3, d3, O-O, Te1 e ganhe espaço na ala da dama com a4-b4 ou prepare d4.'
        },
        {
          id: 'it-hungarian',
          name: 'Defesa Húngara (3... Be7)',
          eco: 'C50',
          movesSan: '1. e4 e5 2. Cf3 Cc6 3. Bc4 Be7 4. d4',
          uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8e7', 'd2d4', 'd7d6', 'd4d5', 'c6b8'],
          freqPct: 5,
          wdl: { w: 45, d: 34, b: 21 },
          evalTag: '+0.6',
          badge: 'Passiva',
          isBestAgainst: false,
          opponentIdea: 'Evita táticas sobre f7 aceitando uma posição mais restrita.',
          yourCounter: 'Tome o centro imediatamente com 4. d4! e aproveite a grande vantagem de espaço.'
        },
        {
          id: 'it-rousseau',
          name: 'Gambito Rousseau (3... f5)',
          eco: 'C50',
          movesSan: '1. e4 e5 2. Cf3 Cc6 3. Bc4 f5 4. d3',
          uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f7f5', 'd2d3', 'g8f6', 'e1g1', 'f8c5'],
          freqPct: 3,
          wdl: { w: 50, d: 21, b: 29 },
          evalTag: '+0.9',
          badge: 'Truque de blitz',
          isBestAgainst: false,
          opponentIdea: 'Tenta criar ataque surpresa na coluna f contra jogadores desprevenidos.',
          yourCounter: 'Recuse com 4. d3! (ou 4. d4!): o bispo em c4 impede o roque preto com enorme vantagem.'
        }
      ]
    },

    'catalan-opening': {
      opponentSide: 'b',
      headline: 'Como as Pretas podem responder à Catalã',
      bestCounterSummary:
        'A Catalã Aberta (4... dxc4) é a forma mais precisa das Pretas lutarem por igualdade dinâmica, enquanto a Catalã Fechada (4... Be7 5. Bg2 O-O 6. O-O c6) é sólida, mas deixa o bispo de g2 pressionando por muito tempo.',
      weapons: [
        {
          id: 'cat-open',
          name: 'Catalã Aberta (4... dxc4)',
          eco: 'E04',
          movesSan: '1. d4 Cf6 2. c4 e6 3. g3 d5 4. Bg2 dxc4',
          uci: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g2g3', 'd7d5', 'f1g2', 'd5c4', 'g1f3', 'f8e7'],
          freqPct: 49,
          wdl: { w: 36, d: 44, b: 20 },
          evalTag: '+0.3',
          badge: 'Melhor defesa contra a Catalã',
          isBestAgainst: true,
          opponentIdea: 'Entrega o centro para ativar peças rapidamente com ...a6, ...b5 ou ...c5.',
          yourCounter: 'Recupere o peão com 5. Cf3, O-O, Da4/Dc2 e mantenha o monstro de g2 varrendo a diagonal.'
        },
        {
          id: 'cat-closed',
          name: 'Catalã Fechada (4... Be7)',
          eco: 'E06',
          movesSan: '1. d4 Cf6 2. c4 e6 3. g3 d5 4. Bg2 Be7 5. Cf3 O-O',
          uci: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g2g3', 'd7d5', 'f1g2', 'f8e7', 'g1f3', 'e8g8'],
          freqPct: 37,
          wdl: { w: 39, d: 43, b: 18 },
          evalTag: '+0.4',
          badge: 'Sólida mas passiva',
          isBestAgainst: false,
          opponentIdea: 'Mantém d5 firme e tenta neutralizar a grande diagonal com ...c6 e ...b6.',
          yourCounter: 'Com O-O, Dc2, Cbd2 e e4 você esmaga lentamente a falta de espaço das Pretas.'
        },
        {
          id: 'cat-bb4',
          name: 'Xeque em b4 (4... Bb4+)',
          eco: 'E01',
          movesSan: '1. d4 Cf6 2. c4 e6 3. g3 d5 4. Bg2 Bb4+',
          uci: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g2g3', 'd7d5', 'f1g2', 'f8b4', 'c1d2', 'b4e7'],
          freqPct: 14,
          wdl: { w: 37, d: 45, b: 18 },
          evalTag: '+0.3',
          badge: 'Troca tática',
          isBestAgainst: false,
          opponentIdea: 'Atrai o bispo branco para d2 antes de recuar para e7, tirando d2 do cavalo.',
          yourCounter: 'Jogue 5. Bd2 Be7 6. Cf3 O-O 7. O-O c6 8. Dc2 com ótima coordenação e controle central.'
        }
      ]
    },

    'nimzo-indian': {
      opponentSide: 'w',
      headline: 'O que as Brancas podem jogar contra a Nimzo-Índia',
      bestCounterSummary:
        '4. Dc2 (Variante Clássica/Capablanca) e 4. e3 (Rubinstein) são as respostas mais respeitadas na elite (+0.2/+0.3), pois preservam o par de bispos sem dobrar peões. 4. f3 é a arma mais agressiva.',
      weapons: [
        {
          id: 'ni-classical',
          name: 'Variante Clássica (4. Dc2)',
          eco: 'E32',
          movesSan: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4 4. Dc2',
          uci: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'd1c2', 'e8g8', 'a2a3', 'b4c3'],
          freqPct: 37,
          wdl: { w: 36, d: 44, b: 20 },
          evalTag: '+0.3',
          badge: 'Mais forte na elite',
          isBestAgainst: true,
          opponentIdea: 'Evita peões dobrados em c3 e conquista o par de bispos após a3.',
          yourCounter: 'Aproveite o tempo perdido pela dama branca atacando o centro imediatamente com ...d5 ou ...c5.'
        },
        {
          id: 'ni-rubinstein',
          name: 'Variante Rubinstein (4. e3)',
          eco: 'E46',
          movesSan: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4 4. e3 O-O',
          uci: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'e2e3', 'e8g8', 'f1d3', 'd7d5'],
          freqPct: 35,
          wdl: { w: 35, d: 43, b: 22 },
          evalTag: '+0.2',
          badge: 'Posicional clássica',
          isBestAgainst: false,
          opponentIdea: 'Desenvolve rápido com Bd3, Ce2/Cf3 e O-O aceitando dobrar c3 em troca de e4.',
          yourCounter: 'Jogue ...O-O, ...d5 e ...c5 (ou ...b6/...Ba6) atacando o ponto fraco de c4.'
        },
        {
          id: 'ni-f3',
          name: 'Ataque Kmoch (4. f3)',
          eco: 'E20',
          movesSan: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4 4. f3 d5',
          uci: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'f2f3', 'd7d5', 'a2a3', 'b4c3'],
          freqPct: 14,
          wdl: { w: 39, d: 35, b: 26 },
          evalTag: '+0.3',
          badge: 'Mais agressiva',
          isBestAgainst: false,
          opponentIdea: 'Prepara e4 imediato para montar um rolo compressor no centro.',
          yourCounter: 'Golpeie o centro imediatamente com 4... d5! e 5... c5 antes de as Brancas consolidarem.'
        },
        {
          id: 'ni-samisch',
          name: 'Variante Sämisch (4. a3)',
          eco: 'E24',
          movesSan: '1. d4 Cf6 2. c4 e6 3. Cc3 Bb4 4. a3 Bxc3+ 5. bxc3',
          uci: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'a2a3', 'b4c3', 'b2c3', 'c7c5'],
          freqPct: 14,
          wdl: { w: 37, d: 35, b: 28 },
          evalTag: '+0.2',
          badge: 'Dobrado por ataque',
          isBestAgainst: false,
          opponentIdea: 'Força a captura em c3 para ter centro gigante (f3-e4) e par de bispos.',
          yourCounter: 'Bloqueie o centro e ataque c4 com ...c5, ...Cc6, ...b6 e ...Ba6 (plano clássico de Nimzowitsch!).'
        }
      ]
    },

    'petrov-defense': {
      opponentSide: 'w',
      headline: 'O que as Brancas podem jogar contra a Defesa Petrov',
      bestCounterSummary:
        '3. Cxe5 (Linha Clássica) seguida de 5. Cc3 ou 5. d4 é o principal teste das Brancas (+0.3). Já 3. d4 (Ataque Steinitz) evita a simetria e busca mais desequilíbrio.',
      weapons: [
        {
          id: 'pet-classical',
          name: 'Linha Clássica (3. Cxe5 d6 4. Cf3 Cxe4 5. d4)',
          eco: 'C42',
          movesSan: '1. e4 e5 2. Cf3 Cf6 3. Cxe5 d6 4. Cf3 Cxe4 5. d4 d5',
          uci: ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6', 'e5f3', 'f6e4', 'd2d4', 'd6d5'],
          freqPct: 55,
          wdl: { w: 33, d: 49, b: 18 },
          evalTag: '+0.3',
          badge: 'Principal teste',
          isBestAgainst: true,
          opponentIdea: 'Busca ligeira iniciativa com Bd3, O-O, c4 e pressão sobre o cavalo em e4.',
          yourCounter: 'Apoie e4 com ...d5, ...Bd6 (ou ...Be7), ...O-O e iguale com desenvolvimento harmonioso.'
        },
        {
          id: 'pet-nc3',
          name: 'Variante Nimzowitsch (5. Cc3)',
          eco: 'C42',
          movesSan: '1. e4 e5 2. Cf3 Cf6 3. Cxe5 d6 4. Cf3 Cxe4 5. Cc3',
          uci: ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6', 'e5f3', 'f6e4', 'b1c3', 'e4c3'],
          freqPct: 24,
          wdl: { w: 35, d: 44, b: 21 },
          evalTag: '+0.3',
          badge: 'Roque oposto (Mundial)',
          isBestAgainst: false,
          opponentIdea: 'Aceita peões dobrados em c3 para jogar Bf4, Dd2 e O-O-O atacando o rei preto.',
          yourCounter: 'Troque em c3, desenvolva ...Be7, ...O-O e ...Cc6 buscando trocas estratégicas de peças.'
        },
        {
          id: 'pet-steinitz',
          name: 'Ataque Steinitz (3. d4)',
          eco: 'C43',
          movesSan: '1. e4 e5 2. Cf3 Cf6 3. d4 Cxe4 4. Bd3 d5',
          uci: ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'd2d4', 'f6e4', 'f1d3', 'd7d5', 'f3e5', 'b8d7'],
          freqPct: 16,
          wdl: { w: 34, d: 46, b: 20 },
          evalTag: '+0.2',
          badge: 'Moderna e flexível',
          isBestAgainst: false,
          opponentIdea: 'Abre o centro cedo evitando as linhas forçadas de 3. Cxe5.',
          yourCounter: 'Responda com 3... Cxe4 4. Bd3 d5 5. Cxe5 Cd7 para neutralizar o cavalo branco em e5.'
        },
        {
          id: 'pet-stafford',
          name: 'Quatro Cavalos (3. Cc3)',
          eco: 'C47',
          movesSan: '1. e4 e5 2. Cf3 Cf6 3. Cc3 Cc6',
          uci: ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'b1c3', 'b8c6', 'f1b5', 'f8b4', 'e1g1', 'e8g8'],
          freqPct: 5,
          wdl: { w: 32, d: 48, b: 20 },
          evalTag: '+0.1',
          badge: 'Calma',
          isBestAgainst: false,
          opponentIdea: 'Transpõe para uma Quatro Cavalos tranquila e sem teoria pesada.',
          yourCounter: 'Jogue 3... Cc6 (ou 3... Bb4) desenvolvendo naturalmente com total igualdade.'
        }
      ]
    },

    'grunfeld-defense': {
      opponentSide: 'w',
      headline: 'O que as Brancas podem jogar contra a Grünfeld',
      bestCounterSummary:
        'A Variante das Trocas (4. cxd5 Cxd5 5. e4) é o grande teste crítico (+0.4), erguendo um centro imponente em e4-d4. O Sistema Russo (4. Cf3 Bg7 5. Db3) é a alternativa favorita para evitar táticas caóticas.',
      weapons: [
        {
          id: 'gr-exchange',
          name: 'Variante das Trocas (4. cxd5 / 5. e4)',
          eco: 'D85',
          movesSan: '1. d4 Cf6 2. c4 g6 3. Cc3 d5 4. cxd5 Cxd5 5. e4 Cxc3 6. bxc3 Bg7',
          uci: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5', 'c4d5', 'f6d5', 'e2e4', 'd5c3', 'b2c3', 'f8g7'],
          freqPct: 48,
          wdl: { w: 38, d: 41, b: 21 },
          evalTag: '+0.4',
          badge: 'Mais crítica contra a Grünfeld',
          isBestAgainst: true,
          opponentIdea: 'Constrói um centro massivo (c3-d4-e4) e tenta avançar d5 ou atacar o rei preto.',
          yourCounter: 'Pressione d4 sem descanso com ...Bg7, ...c5, ...Cc6, ...O-O e crie um peão passado na ala da dama!'
        },
        {
          id: 'gr-russian',
          name: 'Sistema Russo (4. Cf3 Bg7 5. Db3)',
          eco: 'D97',
          movesSan: '1. d4 Cf6 2. c4 g6 3. Cc3 d5 4. Cf3 Bg7 5. Db3',
          uci: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5', 'g1f3', 'f8g7', 'd1b3', 'd5c4', 'b3c4', 'e8g8'],
          freqPct: 24,
          wdl: { w: 36, d: 43, b: 21 },
          evalTag: '+0.3',
          badge: 'Sólida e técnica',
          isBestAgainst: false,
          opponentIdea: 'Pressiona d5 imediatamente evitando os peões dobrados e a teoria afiada de 5. e4.',
          yourCounter: 'Capture 5... dxc4 6. Dxc4 O-O e contra-ataque o centro branco com ...a6/...b5 ou ...Ca6/...c5.'
        },
        {
          id: 'gr-bf4',
          name: 'Sistema Bf4 / Bg5 (4. Bf4)',
          eco: 'D82',
          movesSan: '1. d4 Cf6 2. c4 g6 3. Cc3 d5 4. Bf4 Bg7 5. e3',
          uci: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5', 'c1f4', 'f8g7', 'e2e3', 'c7c5'],
          freqPct: 16,
          wdl: { w: 37, d: 40, b: 23 },
          evalTag: '+0.3',
          badge: 'Popular hoje',
          isBestAgainst: false,
          opponentIdea: 'Desenvolve o bispo para fora da cadeia de peões mirando c7.',
          yourCounter: 'Golpeie o centro imediatamente com 5... c5 (ou 5... O-O 6. Tc1 c5) explorando a ausência do bispo em c1.'
        },
        {
          id: 'gr-h4',
          name: 'Ataque Moderno h4 (4. h4)',
          eco: 'D80',
          movesSan: '1. d4 Cf6 2. c4 g6 3. Cc3 d5 4. h4',
          uci: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5', 'h2h4', 'f8g7', 'c4d5', 'f6d5'],
          freqPct: 12,
          wdl: { w: 40, d: 34, b: 26 },
          evalTag: '+0.3',
          badge: 'Moda de Super-GMs',
          isBestAgainst: false,
          opponentIdea: 'Tenta abrir a coluna h contra o fianqueto de g6 antes de as Pretas rocarem.',
          yourCounter: 'Mantenha a calma com ...c5 e contra-ataque no centro: h4 enfraquece a ala do rei branca.'
        }
      ]
    },

    'london-system': {
      opponentSide: 'b',
      headline: 'Como as Pretas podem jogar contra o Sistema de Londres',
      bestCounterSummary:
        'O golpe imediato com ...c5 e ...Db6 (atacando b2 e d4 ao mesmo tempo) é o teste mais incômodo contra o Londres (0.0), seguido pelo fianqueto estilo Índia do Rei (...Cf6, ...g6, ...Bg7).',
      weapons: [
        {
          id: 'lon-c5-qb6',
          name: 'Contra-ataque ...c5 + ...Db6',
          eco: 'D02',
          movesSan: '1. d4 d5 2. Bf4 Cf6 3. e3 c5 4. c3 Cc6 5. Cd2 Db6',
          uci: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'c7c5', 'c2c3', 'b8c6', 'b1d2', 'd8b6'],
          freqPct: 38,
          wdl: { w: 35, d: 35, b: 30 },
          evalTag: '0.0',
          badge: 'Melhor arma contra o Londres',
          isBestAgainst: true,
          opponentIdea: 'Explora o fato de o bispo de c1 ter saído cedo atacando b2 e pressionando d4.',
          yourCounter: 'Defenda b2 naturalmente com 6. Db3! (se ...c4, troque damas ou recue Dc2 preparando e4).'
        },
        {
          id: 'lon-classical-bf5',
          name: 'Espelhada Sólida (...Bf5 / ...e6)',
          eco: 'D02',
          movesSan: '1. d4 d5 2. Bf4 Cf6 3. e3 Bf5 4. c4 e6',
          uci: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'c8f5', 'c2c4', 'e7e6', 'b1c3', 'f8d6'],
          freqPct: 30,
          wdl: { w: 37, d: 38, b: 25 },
          evalTag: '+0.2',
          badge: 'Simétrica',
          isBestAgainst: false,
          opponentIdea: 'Desenvolve o bispo de casas claras para f5 e troca os bispos em d6.',
          yourCounter: 'Pressione b7 com Db3 e c4, ou aceite a troca em d6 jogando Ce5 e ataque na ala do rei.'
        },
        {
          id: 'lon-kid',
          name: 'Esquema Índia do Rei (...Cf6, ...g6, ...Bg7)',
          eco: 'A48',
          movesSan: '1. d4 Cf6 2. Bf4 g6 3. e3 Bg7 4. Cf3 O-O',
          uci: ['d2d4', 'g8f6', 'c1f4', 'g7g6', 'e2e3', 'f8g7', 'g1f3', 'e8g8', 'h2h3', 'd7d6'],
          freqPct: 22,
          wdl: { w: 38, d: 35, b: 27 },
          evalTag: '+0.2',
          badge: 'Dinâmica',
          isBestAgainst: false,
          opponentIdea: 'Fianqueta o bispo e prepara a ruptura central ...e5 ou ...c5.',
          yourCounter: 'Jogue h3 (para salvar o bispo em h2), Be2, O-O, c3 e lute pelo centro com c4 ou e4.'
        },
        {
          id: 'lon-bd6',
          name: 'Troca Rápida (...Bd6)',
          eco: 'D02',
          movesSan: '1. d4 d5 2. Bf4 Cf6 3. e3 e6 4. Cf3 Bd6',
          uci: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'e7e6', 'g1f3', 'f8d6', 'f4g3', 'e8g8'],
          freqPct: 10,
          wdl: { w: 39, d: 37, b: 24 },
          evalTag: '+0.2',
          badge: 'Troca estratégica',
          isBestAgainst: false,
          opponentIdea: 'Tenta eliminar seu forte bispo do Londres logo no lance 4.',
          yourCounter: 'Recue 5. Bg3! Se capturarem ...Bxg3, você recaptura hxg3 e ganha a coluna h aberta para a torre!'
        }
      ]
    },

    'french-defense': {
      opponentSide: 'w',
      headline: 'O que as Brancas podem jogar contra a Defesa Francesa',
      bestCounterSummary:
        '3. Cc3 (Clássica/Winawer) é a arma mais perigosa e de maior pontuação das Brancas (+0.5), enquanto 3. Cd2 (Tarrasch) e 3. e5 (Avanço) evitam a cravada de ...Bb4 mantendo pressão estável.',
      weapons: [
        {
          id: 'fr-nc3',
          name: 'Variante Clássica / Winawer (3. Cc3)',
          eco: 'C11',
          movesSan: '1. e4 e6 2. d4 d5 3. Cc3 Cf6 4. e5 Cfd7',
          uci: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'g8f6', 'e4e5', 'f6d7', 'f2f4', 'c7c5'],
          freqPct: 42,
          wdl: { w: 40, d: 33, b: 27 },
          evalTag: '+0.5',
          badge: 'Mais perigosa contra a Francesa',
          isBestAgainst: true,
          opponentIdea: 'Defende e4 da forma mais ativa e busca ataque direto com f4-Cf3-Be3 ou Bg5.',
          yourCounter: 'Golpeie o centro imediatamente com ...c5, ...Cc6 e ...Db6 (ou 3... Bb4 Winawer).'
        },
        {
          id: 'fr-tarrasch',
          name: 'Variante Tarrasch (3. Cd2)',
          eco: 'C06',
          movesSan: '1. e4 e6 2. d4 d5 3. Cd2 Cf6 4. e5 Cfd7',
          uci: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1d2', 'g8f6', 'e4e5', 'f6d7', 'f1d3', 'c7c5'],
          freqPct: 26,
          wdl: { w: 38, d: 37, b: 25 },
          evalTag: '+0.4',
          badge: 'Favorita de Karpov',
          isBestAgainst: false,
          opponentIdea: 'Evita a cravada ...Bb4 e reforça d4 com c3.',
          yourCounter: 'Ataque o centro com 3... c5 (ou 3... Cf6 4. e5 Cfd7 5. Bd3 c5) para criar jogo ativo.'
        },
        {
          id: 'fr-advance',
          name: 'Variante do Avanço (3. e5)',
          eco: 'C02',
          movesSan: '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Cc6',
          uci: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4e5', 'c7c5', 'c2c3', 'b8c6', 'g1f3', 'd8b6'],
          freqPct: 20,
          wdl: { w: 38, d: 32, b: 30 },
          evalTag: '+0.3',
          badge: 'Muito comum online',
          isBestAgainst: false,
          opponentIdea: 'Trava o centro cedo para esmagar o bispo preto de c8.',
          yourCounter: 'Empilhe toda a artilharia sobre d4: 3... c5, 4... Cc6, 5... Db6 e 6... Ch6-f5!'
        },
        {
          id: 'fr-exchange',
          name: 'Variante das Trocas (3. exd5)',
          eco: 'C01',
          movesSan: '1. e4 e6 2. d4 d5 3. exd5 exd5',
          uci: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4d5', 'e6d5', 'g1f3', 'g8f6', 'f1d3', 'f8d6'],
          freqPct: 12,
          wdl: { w: 33, d: 42, b: 25 },
          evalTag: '+0.1',
          badge: 'Simétrica',
          isBestAgainst: false,
          opponentIdea: 'Simplifica a estrutura buscando jogo tranquilo sem complicações.',
          yourCounter: 'Agradeça! Seu bispo de c8 fica livre instantaneamente — desenvolva ...Bd6, ...Cf6, ...Bg4 e ...O-O.'
        }
      ]
    },

    'kings-indian': {
      opponentSide: 'w',
      headline: 'O que as Brancas podem jogar contra a Índia do Rei',
      bestCounterSummary:
        'A Variante Clássica (e4 + Cf3 + Be2) e o Sistema Fianqueto (g3 + Bg2) são os maiores testes posicionais (+0.5/+0.6). O Ataque Sämisch (f3) e o Ataque dos 4 Peões (f4) geram guerras táticas ferozes.',
      weapons: [
        {
          id: 'kid-classical',
          name: 'Variante Clássica (5. Cf3 / 6. Be2)',
          eco: 'E97',
          movesSan: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. e4 d6 5. Cf3 O-O 6. Be2 e5',
          uci: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'g1f3', 'e8g8', 'f1e2', 'e7e5'],
          freqPct: 44,
          wdl: { w: 41, d: 33, b: 26 },
          evalTag: '+0.5',
          badge: 'Linha Principal de Mundiais',
          isBestAgainst: true,
          opponentIdea: 'Fecha o centro com d5 e corre com c4-c5 na ala da dama mais rápido que seu ataque.',
          yourCounter: 'Trave com ...e5, recue o cavalo (...Ce8 ou ...Ch5) e lance a tempestade ...f5-f4-g5 no rei branco!'
        },
        {
          id: 'kid-fianchetto',
          name: 'Sistema Fianqueto (g3 + Bg2)',
          eco: 'E62',
          movesSan: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. Cf3 O-O 5. g3 d6 6. Bg2',
          uci: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'g1f3', 'e8g8', 'g2g3', 'd7d6', 'f1g2', 'b8c6'],
          freqPct: 24,
          wdl: { w: 40, d: 39, b: 21 },
          evalTag: '+0.5',
          badge: 'Mais segura para as Brancas',
          isBestAgainst: false,
          opponentIdea: 'Neutraliza o ataque na ala do rei com um rei ultra-protegido em g1 e pressão em d5.',
          yourCounter: 'Não ataque às cegas: lute pelo centro com ...Cc6 + ...a6 + ...Tb8 (Panno) ou ...c5.'
        },
        {
          id: 'kid-samisch',
          name: 'Variante Sämisch (5. f3)',
          eco: 'E81',
          movesSan: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. e4 d6 5. f3 O-O',
          uci: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'f2f3', 'e8g8', 'c1e3', 'c7c5'],
          freqPct: 19,
          wdl: { w: 41, d: 32, b: 27 },
          evalTag: '+0.5',
          badge: 'Agressiva (Be3/Dd2/O-O-O)',
          isBestAgainst: false,
          opponentIdea: 'Constrói centro de aço e prepara g4-h4 com roque grande.',
          yourCounter: 'Contra-ataque a ala da dama com ...c5 ou ...Cc6 + ...a6 + ...Tb8 + ...b5!'
        },
        {
          id: 'kid-four-pawns',
          name: 'Ataque dos Quatro Peões (5. f4)',
          eco: 'E76',
          movesSan: '1. d4 Cf6 2. c4 g6 3. Cc3 Bg7 4. e4 d6 5. f4 O-O',
          uci: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'f2f4', 'e8g8', 'g1f3', 'c7c5'],
          freqPct: 13,
          wdl: { w: 40, d: 28, b: 32 },
          evalTag: '+0.3',
          badge: 'Tudo ou nada',
          isBestAgainst: false,
          opponentIdea: 'Toma todo o centro com quatro peões tentando esmagar você antes de desenvolver.',
          yourCounter: 'Exploda o centro superestendido com 5... O-O 6. Cf3 c5! — se d5, 7... e6! abre linhas contra o rei branco.'
        }
      ]
    },

    'english-opening': {
      opponentSide: 'b',
      headline: 'Como as Pretas podem responder à Abertura Inglesa',
      bestCounterSummary:
        'A Siciliana Invertida (1... e5) é a resposta mais combativa das Pretas, enquanto a Inglesa Simétrica (1... c5) e 1... Cf6 oferecem os índices mais altos de solidez para neutralizar o fianqueto branco.',
      weapons: [
        {
          id: 'eng-e5',
          name: 'Siciliana Invertida (1... e5)',
          eco: 'A28',
          movesSan: '1. c4 e5 2. Cc3 Cf6 3. Cf3 Cc6',
          uci: ['c2c4', 'e7e5', 'b1c3', 'g8f6', 'g1f3', 'b8c6', 'g2g3', 'f8b4', 'f1g2', 'e8g8'],
          freqPct: 38,
          wdl: { w: 36, d: 40, b: 24 },
          evalTag: '+0.2',
          badge: 'Mais combativa contra a Inglesa',
          isBestAgainst: true,
          opponentIdea: 'Ocupa o centro com ...e5 e joga uma Siciliana com cores invertidas.',
          yourCounter: 'Fianquete o bispo em g2 (com um tempo a mais!), controle d5 e expanda com d3-Tb1-b4.'
        },
        {
          id: 'eng-sym',
          name: 'Inglesa Simétrica (1... c5)',
          eco: 'A35',
          movesSan: '1. c4 c5 2. Cc3 Cc6 3. Cf3 Cf6 4. g3',
          uci: ['c2c4', 'c7c5', 'b1c3', 'b8c6', 'g1f3', 'g8f6', 'g2g3', 'd7d5', 'c4d5', 'f6d5'],
          freqPct: 32,
          wdl: { w: 35, d: 44, b: 21 },
          evalTag: '+0.2',
          badge: 'Sólida e técnica',
          isBestAgainst: false,
          opponentIdea: 'Impede d4 fácil e disputa o controle da casa d4 diretamente.',
          yourCounter: 'Jogue g3, Bg2, O-O e quebre a simetria no momento certo com d4 ou e3-d4.'
        },
        {
          id: 'eng-nf6',
          name: 'Esquema Flexível (1... Cf6)',
          eco: 'A15',
          movesSan: '1. c4 Cf6 2. Cc3 e6 3. e4 d5',
          uci: ['c2c4', 'g8f6', 'b1c3', 'e7e6', 'e2e4', 'd7d5', 'e4e5', 'd5d4', 'e5f6', 'd4c3'],
          freqPct: 30,
          wdl: { w: 37, d: 41, b: 22 },
          evalTag: '+0.3',
          badge: 'Transposição rápida',
          isBestAgainst: false,
          opponentIdea: 'Mantém opções para Nimzo-Índia, Índia do Rei ou Catalã.',
          yourCounter: 'Use 2. Cc3 e6 3. e4! (Mikenas) ou 2. Cf3 + g3 para impor o seu estilo de jogo.'
        }
      ]
    },

    'scandinavian-defense': {
      opponentSide: 'w',
      headline: 'O que as Brancas podem jogar contra a Escandinava',
      bestCounterSummary:
        'Aceitar com 2. exd5 Dxd5 3. Cc3 é disparado o melhor caminho das Brancas (+0.6, 44% de vitórias), ganhando tempo imediato sobre a dama preta. O Gambito Leonhardt (2. exd5 Cf6 3. d4 Cxd5 4. c4) é o melhor contra 2... Cf6.',
      weapons: [
        {
          id: 'scand-nc3',
          name: 'Linha Principal (2. exd5 Dxd5 3. Cc3)',
          eco: 'B01',
          movesSan: '1. e4 d5 2. exd5 Dxd5 3. Cc3 Da5 4. d4',
          uci: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5', 'd2d4', 'g8f6', 'g1f3', 'c7c6'],
          freqPct: 72,
          wdl: { w: 44, d: 31, b: 25 },
          evalTag: '+0.6',
          badge: 'Melhor resposta das Brancas',
          isBestAgainst: true,
          opponentIdea: 'Ganha tempo de desenvolvimento atacando a dama com Cc3, d4, Cf3 e Bd2.',
          yourCounter: 'Recue 3... Da5 (ou 3... Dd6 / 3... Dd8), abra saída com ...c6 e monte uma fortaleza tipo Caro-Kann sem o bispo ruim!'
        },
        {
          id: 'scand-nf6',
          name: 'Contra 2... Cf6 (3. d4 Cxd5 4. Cf3)',
          eco: 'B01',
          movesSan: '1. e4 d5 2. exd5 Cf6 3. d4 Cxd5 4. Cf3 Bg4',
          uci: ['e2e4', 'd7d5', 'e4d5', 'g8f6', 'd2d4', 'f6d5', 'g1f3', 'c8g4', 'f1e2', 'e7e6'],
          freqPct: 18,
          wdl: { w: 43, d: 31, b: 26 },
          evalTag: '+0.5',
          badge: 'Moderna (2... Cf6)',
          isBestAgainst: false,
          opponentIdea: 'Toma o centro com d4 e c4 expulsando o cavalo de d5 com ganho de espaço.',
          yourCounter: 'Desenvolva rápido com ...Bg4, ...e6, ...Be7, ...O-O e contra-ataque o centro com ...c5.'
        },
        {
          id: 'scand-b4',
          name: 'Gambito Leonhardt (4. b4)',
          eco: 'B01',
          movesSan: '1. e4 d5 2. exd5 Dxd5 3. Cc3 Da5 4. b4',
          uci: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5', 'b2b4', 'a5b4', 'a1b1', 'b4d6'],
          freqPct: 10,
          wdl: { w: 41, d: 24, b: 35 },
          evalTag: '+0.1',
          badge: 'Gambito surpresa',
          isBestAgainst: false,
          opponentIdea: 'Sacrifica o peão de b4 para ganhar tempos violentos de ataque sobre a dama.',
          yourCounter: 'Aceite 4... Dxb4 5. Tb1 Dd6! mantendo o peão a mais e devolvendo apenas se garantir desenvolvimento completo.'
        }
      ]
    },

    'pirc-defense': {
      opponentSide: 'w',
      headline: 'O que as Brancas podem jogar contra a Defesa Pirc',
      bestCounterSummary:
        'O Ataque Austríaco (4. f4) e o Ataque 150 (4. Be3 + Dd2 + f3) são as armas de maior pressão das Brancas (+0.6), buscando abrir o roque de g6 rapidamente.',
      weapons: [
        {
          id: 'pirc-austrian',
          name: 'Ataque Austríaco (4. f4)',
          eco: 'B09',
          movesSan: '1. e4 d6 2. d4 Cf6 3. Cc3 g6 4. f4 Bg7 5. Cf3 O-O',
          uci: ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'f2f4', 'f8g7', 'g1f3', 'e8g8'],
          freqPct: 38,
          wdl: { w: 43, d: 29, b: 28 },
          evalTag: '+0.6',
          badge: 'Mais forte contra a Pirc',
          isBestAgainst: true,
          opponentIdea: 'Constrói um centro massivo e4-d4-f4 para explodir com e5.',
          yourCounter: 'Responda com ...O-O e golpeie imediatamente o centro com ...c5! (ou ...Ca6-...c5).'
        },
        {
          id: 'pirc-150',
          name: 'Ataque 150 (4. Be3 / Dd2)',
          eco: 'B07',
          movesSan: '1. e4 d6 2. d4 Cf6 3. Cc3 g6 4. Be3 Bg7 5. Dd2',
          uci: ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'c1e3', 'f8g7', 'd1d2', 'c7c6'],
          freqPct: 30,
          wdl: { w: 42, d: 30, b: 28 },
          evalTag: '+0.5',
          badge: 'Favorito online',
          isBestAgainst: false,
          opponentIdea: 'Troca seu bispo de g7 com Bh6, faz O-O-O e empurra h4-h5 direto no seu rei.',
          yourCounter: 'Atrase o roque curto! Jogue ...c6, ...b5 e ...Cbd7 para contra-atacar a ala da dama branca primeiro.'
        },
        {
          id: 'pirc-classical',
          name: 'Sistema Clássico (4. Cf3 / Be2)',
          eco: 'B08',
          movesSan: '1. e4 d6 2. d4 Cf6 3. Cc3 g6 4. Cf3 Bg7 5. Be2 O-O',
          uci: ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'g1f3', 'f8g7', 'f1e2', 'e8g8'],
          freqPct: 22,
          wdl: { w: 40, d: 35, b: 25 },
          evalTag: '+0.5',
          badge: 'Sólida e posicional',
          isBestAgainst: false,
          opponentIdea: 'Mantém o rei seguro em g1 e usa a vantagem de espaço para estrangular suas peças.',
          yourCounter: 'Quebre o centro com ...e5 (ou ...c5 / ...Bg4) para liberar o poderoso bispo de g7.'
        },
        {
          id: 'pirc-byrne',
          name: 'Variante Byrne (4. Bg5)',
          eco: 'B07',
          movesSan: '1. e4 d6 2. d4 Cf6 3. Cc3 g6 4. Bg5 Bg7 5. Dd2',
          uci: ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'c1g5', 'f8g7', 'd1d2', 'h7h6'],
          freqPct: 10,
          wdl: { w: 41, d: 31, b: 28 },
          evalTag: '+0.5',
          badge: 'Tática direta',
          isBestAgainst: false,
          opponentIdea: 'Prepara Bh6, O-O-O e e5 com desenvolvimento ultra-rápido.',
          yourCounter: 'Questione o bispo com ...h6 e prepare contra-jogo imediato na ala da dama com ...c6 e ...b5.'
        }
      ]
    },

    'kings-gambit': {
      opponentSide: 'b',
      headline: 'Como as Pretas podem responder ao Gambito do Rei',
      bestCounterSummary:
        'A Defesa Fischer (2... exf4 3. Cf3 d6) e o Contragambito Falkbeer (2... d5) são os antídotos mais eficazes das Pretas contra o Gambito do Rei, neutralizando o ataque na coluna f.',
      weapons: [
        {
          id: 'kg-accepted-g5',
          name: 'Gambito Aceito Clássico (2... exf4 3. Cf3 g5)',
          eco: 'C37',
          movesSan: '1. e4 e5 2. f4 exf4 3. Cf3 g5',
          uci: ['e2e4', 'e7e5', 'f2f4', 'e5f4', 'g1f3', 'g7g5', 'f1c4', 'g5g4', 'e1g1', 'g4f3'],
          freqPct: 42,
          wdl: { w: 41, d: 23, b: 36 },
          evalTag: '-0.1',
          badge: 'Guerra tática (Muzio)',
          isBestAgainst: false,
          opponentIdea: 'Segura o peão extra de f4 com ...g5 e tenta expulsar seu cavalo com ...g4.',
          yourCounter: 'Jogue 4. h4 g4 5. Ce5 (Kieseritzky) ou o lendário Gambito Muzio (4. Bc4 g4 5. O-O!) atacando f7!'
        },
        {
          id: 'kg-fischer',
          name: 'Defesa Fischer (2... exf4 3. Cf3 d6)',
          eco: 'C34',
          movesSan: '1. e4 e5 2. f4 exf4 3. Cf3 d6 4. d4 g5',
          uci: ['e2e4', 'e7e5', 'f2f4', 'e5f4', 'g1f3', 'd7d6', 'd2d4', 'g7g5', 'h2h4', 'g5g4'],
          freqPct: 24,
          wdl: { w: 36, d: 28, b: 36 },
          evalTag: '-0.3',
          badge: 'Melhor antídoto (Fischer)',
          isBestAgainst: true,
          opponentIdea: 'Cobre a casa e5 antes de ...g5, impedindo o Kieseritzky.',
          yourCounter: 'Jogue 4. Bc4 h6 5. d4 g5 6. O-O Bg7 mantendo forte centro e iniciativa contra a ala do rei enfraquecida.'
        },
        {
          id: 'kg-declined',
          name: 'Gambito Recusado (2... Bc5)',
          eco: 'C30',
          movesSan: '1. e4 e5 2. f4 Bc5 3. Cf3 d6',
          uci: ['e2e4', 'e7e5', 'f2f4', 'f8c5', 'g1f3', 'd7d6', 'c2c3', 'g8f6', 'd2d4', 'e5d4'],
          freqPct: 22,
          wdl: { w: 42, d: 27, b: 31 },
          evalTag: '+0.2',
          badge: 'Sólida e segura',
          isBestAgainst: false,
          opponentIdea: 'Impede seu roque curto ocupando a diagonal a7-g1.',
          yourCounter: 'Prepare d4 com 3. Cf3 d6 4. c3 (ou 4. Cc3) para dominar o centro e expulsar o bispo.'
        },
        {
          id: 'kg-falkbeer',
          name: 'Contragambito Falkbeer (2... d5)',
          eco: 'C31',
          movesSan: '1. e4 e5 2. f4 d5 3. exd5 e4',
          uci: ['e2e4', 'e7e5', 'f2f4', 'd7d5', 'e4d5', 'e5e4', 'd2d3', 'g8f6', 'd3e4', 'f6e4'],
          freqPct: 12,
          wdl: { w: 43, d: 26, b: 31 },
          evalTag: '+0.2',
          badge: 'Contra-ataque central',
          isBestAgainst: false,
          opponentIdea: 'Abre o centro imediatamente punindo o avanço prematuro de f4.',
          yourCounter: 'Capture 3. exd5 e enfrente 3... e4 com 4. d3 Cf6 5. dxe4 Cxe4 6. Cf3 com jogo saudável e peão extra.'
        }
      ]
    }
  };
})(window);
