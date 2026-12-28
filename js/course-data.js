/**
 * ============================================================================
 * CURSO PROGRESSIVO DE XADREZ ("APRENDIZADO") — DO 400 AO 1900+ ELO
 * ============================================================================
 * 6 níveis crescentes com 12 lições únicas por nível (= 72 lições inéditas!):
 * - Nível 1 (400–700): Fundamentos Essenciais (12 lições)
 * - Nível 2 (700–1000): Tática Básica & Finais Elementares (12 lições)
 * - Nível 3 (1000–1300): Jogo Posicional & Coordenação (12 lições)
 * - Nível 4 (1300–1600): Estrutura de Peões & Planos (12 lições)
 * - Nível 5 (1600–1900): Estratégia Avançada & Profilaxia (12 lições)
 * - Nível 6 (1900+): Maestria — Finais Teóricos & Cálculo Profundo (12 lições)
 *
 * A cada rodada, o curso exibe 4 lições por nível. Ao clicar em "Novas lições",
 * o sistema carrega 4 lições completamente diferentes das anteriores, priorizando
 * sempre lições inéditas que o jogador ainda não fez.
 */

(function (global) {
  'use strict';

  global.CHESS_COURSE_LEVELS = [
    // ========================================================================
    // NÍVEL 1: 400 – 700 ELO (FUNDAMENTOS ESSENCIAIS — 12 LIÇÕES ÚNICAS)
    // ========================================================================
    {
      id: 'level-1',
      number: 1,
      eloRange: '400 – 700 Elo',
      title: 'Fundamentos Essenciais',
      subtitle: 'Pare de perder peças de graça e desenvolva com propósito',
      topicImg: 'img/topics/level-1.svg',
      unlockRule: 'Disponível desde o início',
      lessons: [
        {
          id: 'l1-opening-principles',
          title: 'Os 3 Princípios da Abertura',
          conceptTag: 'Abertura',
          summary: 'Controle o centro (e4/d4/e5/d5), desenvolva cavalos e bispos rapidamente e proteja seu rei com o roque.',
          keyPoints: [
            'Evite mover a mesma peça várias vezes antes de desenvolver o resto do exército.',
            'Não saia cedo demais com a Dama — ela vira alvo e dá tempos grátis ao oponente.',
            'Priorize colocar o Rei em segurança (O-O) até os primeiros 6–8 lances.'
          ],
          commonMistake: 'Mover peões laterais (h3/a3) ou caçar peões com a Dama deixando cavalos e bispos dormindo na 1ª fileira.',
          fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
          side: 'w',
          prompt: 'Você já ocupou o centro (e4) e desenvolveu o Cavalo (Cf3). Desenvolva o Bispo mirando o centro/ponto fraco f7 ou preparando o roque!',
          solutionUcis: ['f1c4', 'f1b5', 'd2d4'],
          primaryUci: 'f1c4',
          badArrow: { from: 'h2', to: 'h3' },
          successMsg: 'Excelente! Você desenvolveu uma peça ativa controlando o centro e abriu caminho imediato para fazer o roque curto (O-O).',
          hintMsg: 'Tire o bispo de casas claras (f1) para uma diagonal ativa (Bc4 ou Bb5) ou lute pelo centro com d4!'
        },
        {
          id: 'l1-knight-rim',
          title: 'Cavalo na Lateral é Mal',
          conceptTag: 'Peças Menores',
          summary: 'Um cavalo na borda do tabuleiro controla no máximo 4 casas; no centro ele domina até 8 casas em todas as direções.',
          keyPoints: [
            'Lembre do ditado clássico: "Cavalo na lateral, posição mal".',
            'Cavalos têm alcance curto — eles precisam estar perto do centro (c3, f3, d5, e5) para influenciar os dois lados.',
            'Só leve um cavalo à borda (a4/h4) se houver uma captura forçada ou rota imediata de volta ao centro.'
          ],
          commonMistake: 'Jogar Ch3 ou Ca3 na abertura com medo de cravadas, deixando o cavalo sem futuro e fora da luta central.',
          fen: 'r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 w kq - 2 6',
          side: 'w',
          prompt: 'Hora de ativar o Cavalo de b1! Evite a lateral (Ca3) e leve o cavalo para uma casa central onde ele controla d5 e e4.',
          solutionUcis: ['b1c3', 'b1d2'],
          primaryUci: 'b1c3',
          badArrow: { from: 'b1', to: 'a3' },
          successMsg: 'Perfeito! Em c3 (ou d2 rumo a f1-g3), o cavalo trabalha pelo centro e coordena com todas as suas peças — bem diferente de ficar preso em a3!',
          hintMsg: 'Desenvolva o cavalo de b1 em direção ao centro (Cc3).'
        },
        {
          id: 'l1-active-rooks',
          title: 'Torres Ativas em Colunas Abertas',
          conceptTag: 'Torres',
          summary: 'Torres inativas presas nos cantos decidem derrotas. Conecte suas torres e coloque-as em colunas abertas ou semiabertas.',
          keyPoints: [
            'Uma coluna aberta não tem peões de nenhuma cor; uma semiaberta tem apenas o peão do adversário.',
            'Sempre conecte as torres (tire todas as peças entre elas após o roque).',
            'Uma torre na coluna aberta controla fileiras inteiras e ameaça invadir a 7ª ou 8ª fileira.'
          ],
          commonMistake: 'Deixar as torres paradas em a1 e f1 o meio-jogo inteiro enquanto o adversário domina a única coluna aberta.',
          fen: 'r2q1rk1/ppp2ppp/2n2n2/2b5/4P3/2N1BN2/PP2QPPP/R4RK1 w - - 0 11',
          side: 'w',
          prompt: 'Suas torres já estão conectadas e a coluna "d" está totalmente aberta! Ative uma das suas torres assumindo imediatamente o controle da coluna aberta d.',
          solutionUcis: ['a1d1', 'f1d1'],
          primaryUci: 'a1d1',
          badArrow: { from: 'a2', to: 'a3' },
          successMsg: 'Ótimo! Td1! coloca sua torre instantaneamente na única coluna aberta, pressionando a dama preta e ativando uma peça que estava dormindo em a1!',
          hintMsg: 'Leve a torre de a1 (ou f1) para a coluna aberta "d" (Td1)!'
        },
        {
          id: 'l1-hanging-pieces',
          title: 'Checklist CCA: Peças Penduradas',
          conceptTag: 'Segurança',
          summary: 'Antes de soltar qualquer peça, faça o checklist CCA: Cheques, Capturas e Ameaças (suas e do adversário).',
          keyPoints: [
            '90% das partidas abaixo de 900 Elo são decididas por peças deixadas sem defesa.',
            'Sempre olhe se a peça que o adversário acabou de mover está atacando algo ou deixou alguma peça indefesa.',
            'Nunca faça um lance "no piloto automático" sem olhar o tabuleiro inteiro.'
          ],
          commonMistake: 'Focar apenas no próprio plano e não perceber que o adversário acabou de deixar uma peça solta ou ameaçar uma sua.',
          fen: 'r1bqk2r/pppp1ppp/2n5/2b1p3/2B1n3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5',
          side: 'w',
          prompt: 'As Pretas acabaram de capturar em e4 sem perceber que o cavalo ficou sem defesa! Aplique o checklist CCA (Capturas!) e ganhe a peça limpa agora.',
          solutionUcis: ['c3e4'],
          primaryUci: 'c3e4',
          badArrow: { from: 'e1', to: 'g1' },
          successMsg: 'Atenção impecável! Cxe4! captura o cavalo pendurado de graça e ainda ataca o bispo em c5 — o checklist CCA acabou de te dar a partida!',
          hintMsg: 'Verifique todas as capturas legais: o cavalo preto em e4 está totalmente desprotegido!'
        },
        {
          id: 'l1-castle-early',
          title: 'Proteja o Rei: Faça o Roque Cedo',
          conceptTag: 'Segurança',
          summary: 'O roque faz duas coisas vitais em um único lance: esconde seu Rei atrás de um escudo de peões e traz sua Torre para o jogo.',
          keyPoints: [
            'Um Rei que fica preso no centro vira alvo fácil de xeques e cravadas pela coluna "e".',
            'Tente rocar antes de iniciar qualquer ataque na ala adversária.',
            'Evite empurrar os peões que protegem seu Rei rocado (f2-g2-h2) sem real necessidade.'
          ],
          commonMistake: 'Partir para um ataque prematuro com Cg5 deixando o próprio Rei exposto no meio do tabuleiro.',
          fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
          side: 'w',
          prompt: 'Seu Bispo e Cavalo da ala do rei já estão desenvolvidos! Coloque seu Rei em segurança e ative sua Torre fazendo o roque curto agora.',
          solutionUcis: ['e1g1'],
          primaryUci: 'e1g1',
          badArrow: { from: 'f3', to: 'g5' },
          successMsg: 'Perfeito! O-O protege seu Rei imediatamente atrás de f2-g2-h2 e coloca a Torre em f1 pronta para entrar na coluna central!',
          hintMsg: 'Mova o Rei de e1 duas casas para a direita (g1) para fazer o roque curto!'
        },
        {
          id: 'l1-control-center',
          title: 'Construa o Centro Ideal de Dois Peões',
          conceptTag: 'Centro',
          summary: 'Sempre que o adversário jogar passivo na abertura, ocupe o centro inteiro colocando seus dois peões centrais lado a lado (e4 + d4).',
          keyPoints: [
            'Os peões em e4 e d4 controlam as 4 casas centrais inimigas (c5, d5, e5, f5) tirando espaço das peças pretas.',
            'Com espaço no centro, seus bispos e dama ganham diagonais livres instantaneamente.',
            'Não desperdice lances iniciais com peões laterais (a3/h3) quando o centro está livre!'
          ],
          commonMistake: 'Responder a um lance passivo com um lance tímido (como d3 ou a3), deixando de dominar o centro.',
          fen: 'rnbqkbnr/ppp1pppp/3p4/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
          side: 'w',
          prompt: 'As Pretas jogaram o passivo 1... d6 sem disputar a casa d4! Aproveite imediatamente para formar o centro ideal de dois peões.',
          solutionUcis: ['d2d4'],
          primaryUci: 'd2d4',
          badArrow: { from: 'a2', to: 'a3' },
          successMsg: 'Excelente! 2. d4! conquista um centro dominante, abre a diagonal do bispo de c1 e dá vantagem imediata de espaço!',
          hintMsg: 'Avance o peão da dama duas casas (d4) para ficar lado a lado com e4!'
        },
        {
          id: 'l1-dont-move-twice',
          title: 'Não Mova a Mesma Peça Duas Vezes',
          conceptTag: 'Desenvolvimento',
          summary: 'Na abertura, cada lance deve colocar uma NOVA peça em combate. Mexer a mesma peça sem motivo entrega tempos grátis ao oponente.',
          keyPoints: [
            'Enquanto você move o mesmo cavalo duas vezes, seu adversário desenvolve duas peças diferentes e faz o roque.',
            'Desenvolva primeiro os dois cavalos e os dois bispos antes de planejar manobras complexas.',
            'Só mova uma peça já desenvolvida se ela estiver sendo atacada ou se ganhar material forçado.'
          ],
          commonMistake: 'Jogar Ca5 tentando caçar o bispo cedo demais enquanto seu bispo de f8 e cavalo de g8 continuam parados.',
          fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
          side: 'b',
          prompt: 'Seu Cavalo de c6 já está desenvolvido. Em vez de mexê-lo novamente (Ca5), desenvolva uma NOVA peça da ala do rei!',
          solutionUcis: ['f8c5', 'g8f6'],
          primaryUci: 'f8c5',
          badArrow: { from: 'c6', to: 'a5' },
          successMsg: 'Muito bom! Bc5 (ou Cf6) coloca uma nova peça ativa no centro e aproxima as Pretas do roque curto!',
          hintMsg: 'Tire o bispo de f8 (Bc5) ou o cavalo de g8 (Cf6) para o jogo!'
        },
        {
          id: 'l1-no-early-queen',
          title: 'Punindo a Saída Prematura da Dama',
          conceptTag: 'Abertura',
          summary: 'Quando o adversário sai cedo demais com a Dama, NÃO entre em pânico — desenvolva suas peças menores ATACANDO a Dama dele com ganho de tempo!',
          keyPoints: [
            'Cada vez que você desenvolve uma peça ameaçando a Dama adversária, você ganha um lance grátis de desenvolvimento.',
            'Antes de atacar a Dama, cheque se algum peão seu (como e4) está indefeso!',
            'Nunca saia com a sua própria Dama nos primeiros 3 lances sem motivo tático concreto.'
          ],
          commonMistake: 'Ficar na defensiva com medo da Dama inimiga em vez de desenvolver um Cavalo expulsando-a.',
          fen: 'rnb1kbnr/pppp1ppp/8/4p3/4P2q/2N5/PPPP1PPP/R1BQKBNR w KQkq - 2 3',
          side: 'w',
          prompt: 'Seu peão de e4 já está protegido por Cc3! Puna a Dama preta em h4 desenvolvendo uma peça menor com ataque direto sobre ela.',
          solutionUcis: ['g1f3'],
          primaryUci: 'g1f3',
          badArrow: { from: 'd1', to: 'e2' },
          successMsg: 'Perfeito! Cf3! desenvolve o cavalo para sua melhor casa e obriga a Dama preta a fugir perdendo mais um tempo precioso!',
          hintMsg: 'Desenvolva o cavalo de g1 para f3 atacando a Dama preta em h4!'
        },
        {
          id: 'l1-capture-center',
          title: 'Capture em Direção ao Centro',
          conceptTag: 'Estrutura',
          summary: 'Quando dois peões seus podem recapturar a mesma peça, prefira o peão da lateral capturando EM DIREÇÃO AO CENTRO!',
          keyPoints: [
            'Capturar para o centro aumenta seu controle central e mantém uma massa compacta de peões.',
            'Recapturar com hxg3 ainda abre a coluna "h" para sua Torre sem enfraquecer a diagonal do seu Rei (e1-h4).',
            'Evite abrir a diagonal f2-e1 (fxg3) enquanto seu Rei ainda está em e1!'
          ],
          commonMistake: 'Recapturar com o peão errado (fxg3), expondo o Rei a xeques perigosos pela diagonal h4-e1.',
          fen: 'r1bqk2r/ppp2ppp/2np1n2/2b1p3/4P3/2NP1Nb1/PPP2P1P/R1BQK2R w KQkq - 0 7',
          side: 'w',
          prompt: 'As Pretas capturaram em g3. Escolha a recaptura de peão correta (capturando em direção ao centro e mantendo o Rei protegido)!',
          solutionUcis: ['h2g3'],
          primaryUci: 'h2g3',
          badArrow: { from: 'f2', to: 'g3' },
          successMsg: 'Impecável! hxg3! captura em direção ao centro, mantém f2 protegendo o Rei e ainda ativa a Torre de h1 na coluna aberta!',
          hintMsg: 'Use o peão da coluna "h" (hxg3) para capturar em direção ao centro!'
        },
        {
          id: 'l1-connect-rooks',
          title: 'Complete o Desenvolvimento Conectando Torres',
          conceptTag: 'Torres',
          summary: 'Seu desenvolvimento só termina oficialmente quando todas as peças entre as duas Torres saem e elas se protegem mutuamente na 1ª fileira!',
          keyPoints: [
            'Torres conectadas se defendem sozinhas e podem dobrar rapidamente em qualquer coluna aberta.',
            'Depois de desenvolver cavalos, bispos e rocar, falta apenas tirar a Dama para uma casa segura (d2 ou e2).',
            'Com as torres conectadas, você está oficialmente pronto para o meio-jogo!'
          ],
          commonMistake: 'Deixar a Dama presa na casa inicial (d1), impedindo as duas Torres de trabalharem juntas.',
          fen: 'r2q1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NPBN2/PPP2PPP/R2Q1RK1 w - - 4 8',
          side: 'w',
          prompt: 'Falta só um lance para conectar suas duas Torres! Mova a Dama para uma casa segura (d2 ou e2) completando 100% do seu desenvolvimento.',
          solutionUcis: ['d1d2', 'd1e2'],
          primaryUci: 'd1d2',
          badArrow: { from: 'a2', to: 'a3' },
          successMsg: 'Desenvolvimento 10/10! Agora Ra1 e Rf1 estão conectadas e prontas para dominar o tabuleiro!',
          hintMsg: 'Tire a Dama de d1 para d2 ou e2 para conectar as duas torres!'
        },
        {
          id: 'l1-trade-value',
          title: 'Valor das Peças: Escolha o Maior Alvo',
          conceptTag: 'Material',
          summary: 'Memorize a tabela de valores: Peão = 1, Cavalo/Bispo = 3, Torre = 5, Dama = 9. Sempre capture a peça mais valiosa indefesa!',
          keyPoints: [
            'Uma Torre (5 pts) vale muito mais do que um peão (1 pt) ou uma peça menor (3 pts).',
            'Olhe as diagonais longas inteiras — muitos iniciantes só enxergam alvos próximos e perdem torres no canto!',
            'Nunca troque sua Torre (5) por um Cavalo ou Bispo (3) sem ganho tático claro.'
          ],
          commonMistake: 'Comer um peão fácil perto do centro e deixar escapar uma Torre inteira indefesa no canto do tabuleiro.',
          fen: 'r3k2r/2p1npp1/8/7p/8/5B2/PPPP1PPP/R1B2RK1 w kq - 0 12',
          side: 'w',
          prompt: 'Seu Bispo em f3 está atacando um peão em h5 (1 pt) E uma peça muito mais valiosa na outra diagonal! Capture o alvo mais valioso agora.',
          solutionUcis: ['f3a8'],
          primaryUci: 'f3a8',
          badArrow: { from: 'f3', to: 'h5' },
          successMsg: 'Visão de águia! Bxa8! ganha uma Torre limpa (+5 pontos) em vez de apenas 1 peão!',
          hintMsg: 'Siga toda a diagonal do seu Bispo de f3 até o canto superior esquerdo (a8)!'
        },
        {
          id: 'l1-scholar-defense',
          title: 'Neutralizando o Mate do Pastor',
          conceptTag: 'Segurança',
          summary: 'Todo jogador até 800 Elo enfrenta o Mate do Pastor (Dh5 + Bc4 mirando f7). A defesa é simples: defenda e5 primeiro e depois expulse a Dama com ...g6!',
          keyPoints: [
            'NUNCA jogue Cf6?? quando a Dama branca estiver em h5 e o Bispo em c4 — você leva Dxf7# na hora!',
            'Como o peão de e5 já está defendido por Cc6, 3... g6! bloqueia f7 e expulsa a Dama sem perder nada.',
            'Depois que a Dama recuar para f3, jogue ...Cf6! e você terá desenvolvimento superior.'
          ],
          commonMistake: 'Jogar Cf6?? tentando expulsar a Dama e levar xeque-mate imediato em f7!',
          fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
          side: 'b',
          prompt: 'ALERTA DE MATE EM 1! As Brancas ameaçam Dxf7#. Defenda f7 e ataque a Dama branca ao mesmo tempo (não jogue Cf6??)!',
          solutionUcis: ['g7g6', 'd8e7', 'd8f6'],
          primaryUci: 'g7g6',
          badArrow: { from: 'g8', to: 'f6' },
          successMsg: 'Defesa perfeita! 3... g6! impede o mate do pastor, ataca a Dama branca e mantém e5 protegido por Cc6!',
          hintMsg: 'Empurre o peão de g7 uma casa (g6) para bloquear a linha da Dama até f7!'
        }
      ]
    },

    // ========================================================================
    // NÍVEL 2: 700 – 1000 ELO (TÁTICA BÁSICA & FINAIS ELEMENTARES — 12 LIÇÕES)
    // ========================================================================
    {
      id: 'level-2',
      number: 2,
      eloRange: '700 – 1000 Elo',
      title: 'Tática Básica & Finais Elementares',
      subtitle: 'Enxergue golpes táticos decisivos e converta finais básicos',
      topicImg: 'img/topics/level-2.svg',
      unlockRule: 'Conclua todas as lições do Nível 1 (4/4)',
      lessons: [
        {
          id: 'l2-fork',
          title: 'Garfo (Ataque Duplo)',
          conceptTag: 'Tática',
          summary: 'Um único lance ataca duas peças adversárias ao mesmo tempo — o oponente só consegue salvar uma.',
          keyPoints: [
            'O Cavalo é o rei dos garfos porque seu salto não pode ser bloqueado e ataca peças sem ser atacado por elas.',
            'Garfos dando Xeque no Rei são os mais letais: o adversário é obrigado a resolver o xeque primeiro.',
            'Fique atento a peças inimigas sem proteção na mesma cor de casa (alvos perfeitos de cavalo!).'
          ],
          commonMistake: 'Trocar peças sem necessidade quando existe um garfo tático ganhando torre ou dama limpa.',
          fen: 'r1b1kb1r/pp3ppp/2n2n2/1N1p4/8/8/PPPP1PPP/R1BQKBNR w KQkq - 0 7',
          side: 'w',
          prompt: 'O Rei preto ainda está em e8 e a Torre em a8 está sem proteção. Encontre o garfo real de Cavalo!',
          solutionUcis: ['b5c7'],
          primaryUci: 'b5c7',
          successMsg: 'Golpe limpo! Cc7+! aplica xeque no Rei e ataca a Torre de a8 ao mesmo tempo — ganho decisivo de material!',
          hintMsg: 'Olhe para a casa c7 com seu Cavalo de b5!'
        },
        {
          id: 'l2-pin',
          title: 'Cravada: Imobilize e Acumule Atacantes',
          conceptTag: 'Tática',
          summary: 'Uma cravada prende uma peça na frente do Rei (absoluta) ou da Dama (relativa). Regra de ouro: ataque a peça cravada ou o que ela "finge" defender!',
          keyPoints: [
            'Na cravada absoluta, a peça simplesmente não pode se mover legalmente.',
            'Não apresse a troca! Mantenha a tensão e adicione mais atacantes ou capture o que a peça cravada não pode defender.',
            'Para sair de uma cravada incômoda, descrave com o Rei/Dama ou quebre a linha com um bloqueio.'
          ],
          commonMistake: 'Trocar o bispo pela peça cravada cedo demais em vez de explorar a imobilidade dela.',
          fen: 'r1bqk2r/ppp2ppp/2n5/1B1pp3/4n3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 6',
          side: 'w',
          prompt: 'O Cavalo preto de c6 está cravado no Rei de e8 pelo seu Bispo em b5. Encontre o lance que explora a cravada ganhando o peão central de e5!',
          solutionUcis: ['f3e5'],
          primaryUci: 'f3e5',
          successMsg: 'Perfeito! Cxe5! ganha o peão e ainda pressiona o cavalo cravado em c6 (que não pode recapturar porque deixaria o Rei em xeque!).',
          hintMsg: 'O cavalo de c6 não pode se mexer para defender e5! Capture em e5 com o cavalo de f3.'
        },
        {
          id: 'l2-backrank',
          title: 'Mate do Corredor na 8ª Fileira',
          conceptTag: 'Tática',
          summary: 'Quando o rei rocado fica preso atrás dos próprios 3 peões sem uma casa de fuga ("respiro"), a 8ª fileira vira armadilha fatal.',
          keyPoints: [
            'Sempre verifique se o rei adversário tem saída antes de jogar uma torre na última fileira.',
            'Para se defender do mate do corredor no meio-jogo, faça um "respiro" (h3 ou g3) no momento certo.',
            'Mesmo estando perdendo material, um mate do corredor vira o jogo em 1 lance!'
          ],
          commonMistake: 'Esquecer a defesa da 1ª fileira ao avançar suas torres para atacar.',
          fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
          side: 'w',
          prompt: 'O Rei preto está preso pelos próprios peões f7, g7 e h7. Aplique o xeque-mate do corredor em 1 lance!',
          solutionUcis: ['d1d8'],
          primaryUci: 'd1d8',
          successMsg: 'Xeque-mate! Td8# pune imediatamente a falta de casa de fuga do rei preto.',
          hintMsg: 'Leve sua torre até a 8ª fileira!'
        },
        {
          id: 'l2-opposition',
          title: 'Finais Elementares: Rei Ativo e Oposição',
          conceptTag: 'Finais',
          summary: 'No final, o Rei é uma peça de ataque! Para promover um peão, coloque seu Rei À FRENTE do peão e conquiste a Oposição.',
          keyPoints: [
            'Oposição direta: os dois Reis ficam frente a frente separados por 1 casa; quem NÃO tem a vez de jogar domina a oposição.',
            'Regra de ouro: se o seu Rei fica à frente do peão na 6ª fileira, você vence independentemente de quem joga.',
            'Nunca empurre o peão na frente do próprio Rei sem calcular se o adversário consegue empatar por afogamento.'
          ],
          commonMistake: 'Empurrar o peão (e5??) cedo demais deixando o rei adversário bloquear na frente e forçar empate.',
          fen: '8/4k3/8/3K4/4P3/8/8/8 w - - 0 1',
          side: 'w',
          prompt: 'Em vez de empurrar o peão (e5?? só empata por afogamento!), conquiste a Oposição Direta colocando seu Rei frente a frente com o Rei preto!',
          solutionUcis: ['d5e5'],
          primaryUci: 'd5e5',
          badArrow: { from: 'e4', to: 'e5' },
          successMsg: 'Brilhante! Re5! toma a oposição direta — agora as Pretas são obrigadas a ceder d6 ou f6, seu Rei entra na 6ª fileira à frente do peão e vence 100% por força!',
          hintMsg: 'Não empurre o peão ainda! Coloque o Rei branco em e5 frente a frente com o Rei preto em e7.'
        },
        {
          id: 'l2-skewer',
          title: 'Espeto (Raio-X na Peça Valiosa)',
          conceptTag: 'Tática',
          summary: 'O espeto é o "inverso da cravada": você ataca a peça MAIS valiosa (Rei ou Dama), obrigando-a a sair da linha e capturando a peça atrás dela!',
          keyPoints: [
            'Sempre observe quando o Rei e a Dama (ou Torre) do oponente ficam alinhados na mesma fila, coluna ou diagonal.',
            'Torres, Bispos e Damas são as 3 peças de longo alcance capazes de aplicar espetos.',
            'Espetos com Xeque no Rei são impossíveis de escapar se a peça atrás não puder bloquear!'
          ],
          commonMistake: 'Não notar que o Rei e a Dama adversários estão na mesma fileira esperando um xeque de Torre.',
          fen: '4k2q/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 30',
          side: 'w',
          prompt: 'O Rei preto em e8 e a Dama preta em h8 estão alinhados na 8ª fileira! Aplique o espeto de Torre para ganhar a Dama limpa!',
          solutionUcis: ['a1a8'],
          primaryUci: 'a1a8',
          successMsg: 'Espeto perfeito! Ta8+! obriga o Rei preto a sair da 8ª fileira e sua Torre captura a Dama em h8 no lance seguinte!',
          hintMsg: 'Dê xeque pela 8ª fileira levando a Torre de a1 para a8!'
        },
        {
          id: 'l2-discovered-attack',
          title: 'Ataque Descoberto com Xeque',
          conceptTag: 'Tática',
          summary: 'Ao mover uma peça da frente de uma Torre/Bispo/Dama, você libera um ataque surpresa da peça de trás. Se a peça que saiu der Xeque, o oponente não consegue salvar o alvo!',
          keyPoints: [
            'Procure peças suas alinhadas em raio-X com a Dama ou Rei adversário (mesmo com peças no meio!).',
            'Quando a peça do meio sai dando Xeque, ela praticamente ganha um "turno grátis" para destruir a posição inimiga.',
            'Cuidado para não cair no golpe inverso: evite deixar sua Dama na mesma coluna de uma Torre adversária!'
          ],
          commonMistake: 'Ignorar o alinhamento em raio-X entre sua Torre em d1 e a Dama inimiga em d8.',
          fen: 'r2qk2r/ppp2ppp/2n5/3B4/8/8/PPP2PPP/R2R2K1 w kq - 0 14',
          side: 'w',
          prompt: 'Sua Torre em d1 está em raio-X com a Dama preta em d8! Mova seu Bispo de d5 dando Xeque para ganhar a Dama preta no próximo lance!',
          solutionUcis: ['d5f7'],
          primaryUci: 'd5f7',
          successMsg: 'Golpe demolidor! Bxf7+! dá xeque forçado ao Rei (desviando-o da defesa de d8!) e sua Torre de d1 captura a Dama preta em seguida!',
          hintMsg: 'Capture em f7 com o Bispo de d5 (Bxf7+!) descobrindo o ataque da Torre sobre d8!'
        },
        {
          id: 'l2-queen-king-mate',
          title: 'Final Elementar: Mate de Dama Sem Afogar!',
          conceptTag: 'Finais',
          summary: 'Com Dama + Rei contra Rei sozinho, você vence sempre — mas o perigo nº 1 até 1000 Elo é dar AFOGAMENTO (empate) na hora de dar o mate!',
          keyPoints: [
            'Antes de soltar a Dama no final, cheque: se não for xeque, o Rei adversário tem pelo menos 1 casa legal?',
            'Com o seu Rei em g6 apoiando a Dama, basta colar a Dama na frente do Rei inimigo (Dg7# ou Dh7#) ou na última fileira (Df8#).',
            'Em caso de dúvida com pouco tempo, dê apenas xeques até enxergar o mate!'
          ],
          commonMistake: 'Jogar Df6?? tirando todas as casas do Rei preto sem dar xeque — empate instantâneo por Rei Afogado!',
          fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',
          side: 'w',
          prompt: 'Cuidado com o afogamento (Df6?? empata)! Aplique o xeque-mate limpo em 1 lance com sua Dama!',
          solutionUcis: ['f7g7', 'f7h7', 'f7f8'],
          primaryUci: 'f7g7',
          badArrow: { from: 'f7', to: 'f6' },
          successMsg: 'Xeque-mate limpo! Sem afogamento e conversão 100% técnica!',
          hintMsg: 'Apoie sua Dama no Rei em g6 (Dg7# ou Dh7#) ou dê mate pela 8ª fileira (Df8#)!'
        },
        {
          id: 'l2-ladder-mate',
          title: 'Mate da Escadinha com Duas Torres',
          conceptTag: 'Finais',
          summary: 'Com duas Torres contra um Rei sozinho, uma Torre "corta" o Rei na fileira e a outra dá xeque na fileira seguinte — como subir degraus de uma escada até o mate!',
          keyPoints: [
            'Você nem precisa usar seu próprio Rei para dar o Mate da Escadinha.',
            'Sempre mantenha uma Torre segurando a fileira anterior para o Rei adversário nunca escapar para o centro.',
            'Se o Rei inimigo chegar perto de uma Torre, leve-a para o outro lado do tabuleiro na mesma fileira e continue subindo!'
          ],
          commonMistake: 'Dar xeques aleatórios permitindo que o Rei adversário volte para o centro do tabuleiro.',
          fen: '4k3/R7/8/8/8/8/1R6/6K1 w - - 0 1',
          side: 'w',
          prompt: 'Sua Torre em a7 já cortou toda a 7ª fileira impedindo o Rei preto de descer! Finalize o Mate da Escadinha em 1 lance!',
          solutionUcis: ['b2b8'],
          primaryUci: 'b2b8',
          successMsg: 'Mate da Escadinha perfeito! Tb8# encerra a partida sem deixar nenhuma casa de fuga!',
          hintMsg: 'Suba a Torre da coluna "b" direto para a 8ª fileira (Tb8#)!'
        },
        {
          id: 'l2-remove-defender',
          title: 'Eliminando o Defensor',
          conceptTag: 'Tática',
          summary: 'Se uma peça inimiga está defendida apenas por UMA peça, você pode eliminar esse defensor primeiro e depois capturar a peça que ficou solta!',
          keyPoints: [
            'Sempre conte quantos defensores protegem uma peça alvo — se houver apenas 1, procure como capturá-lo ou expulsá-lo.',
            'Trocar seu Bispo pelo defensor (Bxc6!) deixa o Bispo inimigo de e5 totalmente pendurado.',
            'A ordem dos lances importa: elimine o defensor PRIMEIRO, capture o alvo DEPOIS!'
          ],
          commonMistake: 'Tentar capturar o alvo diretamente (Cxe5??) e perder a peça para o defensor (Cxe5).',
          fen: 'r2q1rk1/ppp2ppp/2n5/1B2b3/8/2P2N2/PP3PPP/R2Q1RK1 w - - 0 12',
          side: 'w',
          prompt: 'O Bispo preto em e5 está protegido APENAS pelo Cavalo em c6! Elimine esse defensor para ganhar o Bispo preto na sequência!',
          solutionUcis: ['b5c6'],
          primaryUci: 'b5c6',
          badArrow: { from: 'f3', to: 'e5' },
          successMsg: 'Cálculo preciso! 1. Bxc6! elimina o único defensor de e5 — após 1... bxc6, 2. Cxe5! ganha uma peça inteira limpa!',
          hintMsg: 'Capture o Cavalo defensor em c6 com seu Bispo (Bxc6)!'
        },
        {
          id: 'l2-pawn-fork',
          title: 'Garfo de Peão: O Terror das Peças Menores',
          conceptTag: 'Tática',
          summary: 'Um peão custa apenas 1 ponto — quando ele ataca duas peças menores (Bispo e Cavalo) ao mesmo tempo, o prejuízo do adversário é garantido!',
          keyPoints: [
            'Sempre vigie peças adversárias paradas lado a lado com 1 coluna de separação (ex.: c5 e e5) — elas imploram por d4!',
            'Antes de aplicar o garfo de peão, verifique se a casa de avanço está bem defendida (aqui d4 é defendida pela Dama em d1!).',
            'O mesmo vale na defesa: nunca deixe suas duas peças menores vulneráveis a um garfo de peão central!'
          ],
          commonMistake: 'Deixar passar um simples avanço de peão que ganha peça limpa em 1 lance.',
          fen: 'r1bq1rk1/ppp2ppp/3p4/2b1n3/4P3/2NP4/PPP2PPP/R1BQ1RK1 w - - 0 8',
          side: 'w',
          prompt: 'O Bispo preto em c5 e o Cavalo preto em e5 estão alinhados na 5ª fileira! Aplique o garfo de peão ganhando uma peça!',
          solutionUcis: ['d3d4'],
          primaryUci: 'd3d4',
          successMsg: 'Simples e letal! d4! (apoiado pela Dama em d1) ataca Bc5 e Ce5 simultaneamente — as Pretas só podem salvar uma das peças!',
          hintMsg: 'Avance seu peão de d3 para d4 atacando o Bispo e o Cavalo ao mesmo tempo!'
        },
        {
          id: 'l2-double-check',
          title: 'Xeque Duplo: O Rei É Obrigado a Mover!',
          conceptTag: 'Tática',
          summary: 'No Xeque Duplo, DUAS peças suas dão xeque ao mesmo tempo. É impossível bloquear ou capturar as duas — a ÚNICA resposta legal do adversário é mover o Rei!',
          keyPoints: [
            'Por obrigar o Rei a se mover, o Xeque Duplo funciona mesmo quando a peça que avança parece "pendurada"!',
            'Se o Rei adversário não tiver nenhuma casa legal de fuga, o Xeque Duplo é Xeque-Mate instantâneo.',
            'Sempre procure descobertos em que a peça que sai também dá xeque no Rei!'
          ],
          commonMistake: 'Descartar um lance vencedor achando que o adversário pode capturar a peça — esquecendo que é Xeque Duplo!',
          fen: '2rkb2r/ppp1pppp/3N4/8/8/8/PPP2PPP/3R2K1 w - - 0 1',
          side: 'w',
          prompt: 'Sua Torre em d1 e seu Cavalo em d6 formam uma bateria mortal sobre o Rei preto em d8! Aplique o Xeque Duplo que dá Xeque-Mate em 1 lance!',
          solutionUcis: ['d6f7', 'd6b7'],
          primaryUci: 'd6f7',
          successMsg: 'Espetacular! Cf7# (ou Cb7#) é Xeque Duplo e Mate! As Pretas não podem capturar o Cavalo porque a Torre em d1 também está dando xeque!',
          hintMsg: 'Salte com o Cavalo de d6 dando xeque em d8 (Cf7# ou Cb7#) para liberar a Torre de d1 ao mesmo tempo!'
        },
        {
          id: 'l2-rule-of-square',
          title: 'Finais Elementares: A Regra do Quadrado',
          conceptTag: 'Finais',
          summary: 'Quer saber em 2 segundos se o Rei adversário alcança seu peão passado sem contar lance por lance? Desenhe um quadrado da casa do peão até a casa de promoção!',
          keyPoints: [
            'Se o Rei adversário conseguir entrar dentro desse quadrado na vez dele, ele alcança o peão.',
            'Se o Rei ficar FORA do quadrado depois do seu avanço, corra direto com o peão — ele promove sozinho sem precisar do seu Rei!',
            'Dica extra: se o peão ainda está na 2ª fileira, lembre que ele pode andar 2 casas no primeiro lance!'
          ],
          commonMistake: 'Perder tempo movendo o próprio Rei quando o peão já corria sozinho fora do alcance do Rei inimigo.',
          fen: '8/8/2k5/7P/8/8/8/4K3 w - - 0 1',
          side: 'w',
          prompt: 'O Rei preto em c6 está fora do quadrado do seu peão passado em h5! Não perca tempo com o Rei — dispare seu peão rumo à promoção!',
          solutionUcis: ['h5h6'],
          primaryUci: 'h5h6',
          badArrow: { from: 'e1', to: 'e2' },
          successMsg: 'Cálculo instantâneo! h6! encolhe o quadrado para f6-h6-h8-f8 — o Rei preto em c6 nunca alcança e h8=D é imparável!',
          hintMsg: 'Empurre o peão passado da coluna "h" imediatamente (h6)!'
        }
      ]
    },

    // ========================================================================
    // NÍVEL 3: 1000 – 1300 ELO (JOGO POSICIONAL & COORDENAÇÃO — 12 LIÇÕES)
    // ========================================================================
    {
      id: 'level-3',
      number: 3,
      eloRange: '1000 – 1300 Elo',
      title: 'Jogo Posicional & Coordenação',
      subtitle: 'Domine casas fortes, bispos ativos, 7ª fileira e desvios',
      topicImg: 'img/topics/level-3.svg',
      unlockRule: 'Conclua todas as lições do Nível 2 (4/4)',
      lessons: [
        {
          id: 'l3-outpost',
          title: 'Casas Fortes (Outposts) para Cavalos',
          conceptTag: 'Posicional',
          summary: 'Uma casa forte ("outpost") é uma casa central no território inimigo que NENHUM peão adversário consegue mais atacar.',
          keyPoints: [
            'Um Cavalo plantado num outpost central protegido por peão vale quase tanto quanto uma Torre!',
            'Sempre observe quais peões o adversário já avançou (ex.: ...e5 e ...d6 deixam d5 eternamente fraca!).',
            'Troque o bispo ou cavalo adversário que defende o outpost antes de ocupar a casa.'
          ],
          commonMistake: 'Fazer trocas aleatórias em vez de cravar um cavalo imortal em d5/e5.',
          fen: 'r2q1rk1/pp2bppp/2np1n2/4p3/4P3/2N1BP2/PPP1B1PP/R2Q1RK1 w - - 0 11',
          side: 'w',
          prompt: 'As Pretas avançaram ...e5 e ...d6, deixando a casa d5 sem nenhum peão para expulsar suas peças. Plante seu Cavalo no outpost d5!',
          solutionUcis: ['c3d5'],
          primaryUci: 'c3d5',
          successMsg: 'Posicionamento de Mestre! Cd5! instala um cavalo dominante que pressiona e7, b6 e f6 — se trocarem Cxd5, exd5 abre espaço e expulsa o outro cavalo!',
          hintMsg: 'Salte com o cavalo de c3 para a casa central d5!'
        },
        {
          id: 'l3-good-bad-bishop',
          title: 'Bispo Bom vs Bispo Mau',
          conceptTag: 'Peças Menores',
          summary: 'Um bispo é "mau" quando seus próprios peões centrais estão presos na mesma cor de casas que ele, bloqueando suas diagonais.',
          keyPoints: [
            'Se seus peões centrais estão em casas escuras, seu bispo de casas claras é o "bispo bom" e o de escuras é o "mau".',
            'Soluções para um bispo mau: 1) Tire-o para fora da cadeia de peões; 2) Troque-o por uma peça ativa do adversário; 3) Abra diagonais com rupturas.',
            'Preserve o Par de Bispos em posições abertas: juntos eles cobrem todas as 64 casas!'
          ],
          commonMistake: 'Fechar o próprio bispo atrás dos peões (ex.: jogar e6 antes de tirar o bispo de c8 na Caro-Kann!).',
          fen: 'rnbqkbnr/pp2pppp/2p5/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3',
          side: 'b',
          prompt: 'Na Caro-Kann Variante do Avanço (3. e5), seus peões ficarão em casas claras (e6-d5). Tire o bispo de casas claras ANTES de jogar e6!',
          solutionUcis: ['c8f5'],
          primaryUci: 'c8f5',
          badArrow: { from: 'e7', to: 'e6' },
          successMsg: 'Exato! 3... Bf5! desenvolve o bispo para fora da cadeia de peões — agora sim 4... e6 cria uma muralha sólida sem prender o bispo!',
          hintMsg: 'Não jogue e6 ainda! Desenvolva o bispo de c8 para f5.'
        },
        {
          id: 'l3-rook-7th',
          title: 'Torre na 7ª Fileira ("Porco na 7ª")',
          conceptTag: 'Torres',
          summary: 'Uma torre na 7ª fileira (ou 2ª para as Pretas) ataca a base dos peões adversários e corta o rei inimigo na última fileira.',
          keyPoints: [
            'Uma torre na 7ª fileira compensa facilmente 1 peão inteiro em atividade.',
            'Duas torres dobradas na 7ª ("porcos na 7ª") quase sempre forçam xeque-mate ou ganho massivo de peões.',
            'A prioridade nº 1 de uma torre em coluna aberta é achar um ponto de invasão na 7ª ou 8ª fileira.'
          ],
          commonMistake: 'Deixar a torre apenas defendendo passivamente na 1ª fileira quando já existe invasão na 7ª.',
          fen: '4r1k1/pp3ppp/8/8/8/7P/PP3PP1/3R2K1 w - - 0 22',
          side: 'w',
          prompt: 'Você já controla a coluna aberta "d" e tem respiro em h3. Invada imediatamente a 7ª fileira atacando o peão de b7 e prendendo o rei preto!',
          solutionUcis: ['d1d7'],
          primaryUci: 'd1d7',
          successMsg: 'Invasão perfeita! Td7! ataca b7, prende o rei na 8ª fileira e ameaça dobrar torres ou colher os peões da ala da dama.',
          hintMsg: 'Leve a torre de d1 até a 7ª fileira (Td7)!'
        },
        {
          id: 'l3-deflection',
          title: 'Tática de 2 Lances: Desvio do Defensor',
          conceptTag: 'Tática',
          summary: 'Quando uma única peça adversária está sobrecarregada defendendo duas tarefas (ex.: um mate e outra peça), desvie-a com um golpe forçado!',
          keyPoints: [
            'Procure peças "sobrecarregadas" — que não podem abandonar uma casa sem causar desastre.',
            'Sacrifícios de desvio forçam o defensor a capturar e abandonar a casa-chave.',
            'Sempre calcule 1 lance além da captura inicial!'
          ],
          commonMistake: 'Achar que uma casa está bem defendida só porque existe uma peça olhando para ela, sem checar se essa peça está sobrecarregada.',
          fen: '3r2k1/3q1ppp/8/8/8/5Q2/5PPP/3R2K1 w - - 0 1',
          side: 'w',
          prompt: 'A Torre preta em d8 está sobrecarregada: ela defende a Dama em d7 E impede o mate do corredor em a8! Encontre o golpe de desvio que ganha a Dama na hora!',
          solutionUcis: ['d1d7'],
          primaryUci: 'd1d7',
          successMsg: 'Desvio genial! 1. Txd7! vence a Dama — se as Pretas recapturarem 1... Txd7, a torre abandona a 8ª fileira e 2. Da8+ Td8 3. Dxd8# é xeque-mate forçado!',
          hintMsg: 'Capture a Dama em d7 com sua Torre (Txd7): a torre preta em d8 não pode abandonar a 8ª fileira!'
        },
        {
          id: 'l3-double-rooks',
          title: 'Dobrando Torres na Coluna Aberta',
          conceptTag: 'Torres',
          summary: 'Uma torre na coluna aberta é forte; DUAS torres dobradas ("bateria de torres") garantem domínio absoluto e forçam invasão na 7ª/8ª fileira!',
          keyPoints: [
            'Quando uma coluna está aberta e sua primeira torre já avançou para a 2ª fileira, traga imediatamente a outra torre atrás dela.',
            'Torres dobradas protegem uma à outra e tornam quase impossível para o adversário disputar a coluna.',
            'Mesmo sem tática imediata, dobrar torres melhora drasticamente a coordenação das suas peças pesadas.'
          ],
          commonMistake: 'Deixar a segunda torre dormindo no canto em a1 enquanto a primeira torre luta sozinha.',
          fen: 'r3r1k1/ppp2ppp/2n5/8/8/2N5/PPPR1PPP/R5K1 w - - 0 17',
          side: 'w',
          prompt: 'Sua Torre em d2 já abriu espaço na coluna aberta "d". Traga a Torre de a1 para dobrar torres e tomar controle total da coluna!',
          solutionUcis: ['a1d1'],
          primaryUci: 'a1d1',
          successMsg: 'Coordenação impecável! Tad1! forma a bateria de torres na coluna aberta — agora as Pretas não conseguem mais contestar a coluna "d"!',
          hintMsg: 'Leve a Torre de a1 para d1 dobrando com a Torre em d2!'
        },
        {
          id: 'l3-bishop-pair',
          title: 'Abrindo o Centro para o Par de Bispos',
          conceptTag: 'Peças Menores',
          summary: 'Cavalos amam posições fechadas; o Par de Bispos brilha em posições ABERTAS! Quando você tem os dois Bispos, abra o centro com rupturas de peões!',
          keyPoints: [
            'Dois Bispos em posição aberta cortam o tabuleiro de ponta a ponta sem deixar buracos de cor.',
            'Não deixe o adversário trancar o centro — avance d4 ou e4-e5 para abrir diagonais!',
            'Guarde seu Par de Bispos como um tesouro: evite trocar um deles por um Cavalo comum sem motivo.'
          ],
          commonMistake: 'Jogar lento em posições de Par de Bispos deixando os Cavalos inimigos travarem o centro.',
          fen: 'r2q1rk1/ppp2ppp/2np1n2/4p3/2B1P3/2P1BP2/PP1P2PP/R2Q1RK1 w - - 0 10',
          side: 'w',
          prompt: 'Você possui o Par de Bispos (Bc4 + Be3) contra os dois Cavalos pretos! Abra o centro imediatamente com a ruptura de peão clássica!',
          solutionUcis: ['d2d4'],
          primaryUci: 'd2d4',
          successMsg: 'Excelente plano! d4! rompe o centro, libera as diagonais de ambos os Bispos e deixa as Brancas com enorme iniciativa!',
          hintMsg: 'Empurre o peão central d2 para d4 (apoiado por c3) para abrir o tabuleiro!'
        },
        {
          id: 'l3-fianchetto-control',
          title: 'O Poder do Fianqueto na Grande Diagonal',
          conceptTag: 'Posicional',
          summary: 'Colocar o Bispo em g2/b2 (ou g7/b7) cria um "franco-atirador" protegido pelos peões do roque que domina toda a grande diagonal central!',
          keyPoints: [
            'O Bispo em fianqueto (Bg2) protege o roque branco E pressiona d5, c6 e b7 à distância.',
            'Quando você joga g3, quase sempre deve completar o fianqueto com Bg2 rapidamente para cobrir as casas claras f3 e h3.',
            'Nunca troque seu Bispo de fianqueto sem pensar duas vezes — sem ele, as casas ao redor do seu Rei ficam cheias de buracos!'
          ],
          commonMistake: 'Jogar g3 e esquecer de colocar o Bispo em g2, deixando buracos perigosos em f3 e h3.',
          fen: 'rnbqk2r/ppp1ppbp/3p1np1/8/2PP4/2N3P1/PP2PP1P/R1BQKBNR w KQkq - 0 5',
          side: 'w',
          prompt: 'Você preparou o fianqueto com g3 contra o Bispo preto de g7. Complete o fianqueto dominando a grande diagonal h1-a8!',
          solutionUcis: ['f1g2'],
          primaryUci: 'f1g2',
          successMsg: 'Fianqueto perfeito! Bg2! neutraliza o bispo de g7, pressiona o centro e protege o futuro roque branco!',
          hintMsg: 'Coloque o Bispo de casas claras (f1) em g2!'
        },
        {
          id: 'l3-improve-worst-piece',
          title: 'Regra Posicional: Melhore Sua Pior Peça',
          conceptTag: 'Coordenação',
          summary: 'Não sabe o que jogar no meio-jogo quando não há tática imediata? Encontre sua peça MENOS ativa e trace uma rota para colocá-la no jogo!',
          keyPoints: [
            'Uma partida frequentemente é decidida por quem coloca TODAS as peças na luta mais rápido.',
            'Na Espanhola (Ruy López) e Italiana, a manobra clássica de Grande Mestre é Cbd2 → Cf1 → Cg3 (ou Ce3).',
            'Olhe para a 1ª fileira: se ainda existe uma peça parada lá, quase sempre ela é a resposta!'
          ],
          commonMistake: 'Fazer lances aleatórios com peças que já estavam boas enquanto um Cavalo continua parado em b1.',
          fen: 'r1bq1rk1/1ppnbppp/p2p1n2/4p3/4P3/1BPP1N1P/PP3PP1/RNBQR1K1 w - - 1 10',
          side: 'w',
          prompt: 'Posição tranquila de Espanhola (Ruy López)/Italiana sem táticas imediatas. Aplique a regra de ouro: ative sua pior peça iniciando a manobra clássica!',
          solutionUcis: ['b1d2'],
          primaryUci: 'b1d2',
          successMsg: 'Xadrez posicional puro! Cbd2! ativa o último cavalo dormindo e inicia a famosa rota Cd2-Cf1-Cg3 (ou Cc4)!',
          hintMsg: 'Qual peça branca ainda não saiu da casa inicial? Desenvolva o Cavalo de b1 para d2!'
        },
        {
          id: 'l3-greek-gift',
          title: 'O Sacrifício do Presente Grego (Bxh7+!)',
          conceptTag: 'Ataque',
          summary: 'Quando o adversário faz O-O sem ter o Cavalo defensor em f6, e você tem Bispo em d3 + Cavalo em f3 + Dama livre, Bxh7+! destrói a fortaleza do Rei!',
          keyPoints: [
            'Checklist do Presente Grego: 1) Peão em e5 expulsando Cf6; 2) Bd3 mirando h7; 3) Cf3 pronto para pular em g5+; 4) Dama pronta para entrar em h5!',
            'Após 1. Bxh7+ Rxh7 2. Cg5+!, o Rei preto entra em uma rede de mate imparável com Dh5.',
            'É o sacrifício de ataque mais clássico que todo jogador de 1200+ precisa reconhecer!'
          ],
          commonMistake: 'Jogar lances lentos deixando as Pretas se defenderem quando o Presente Grego já está 100% pronto.',
          fen: 'r1bq1rk1/pppn1ppp/3p4/4P3/3P4/3B1N2/PPP2PPP/R1BQ1RK1 w - - 0 9',
          side: 'w',
          prompt: 'Todos os 4 ingredientes do Presente Grego estão no tabuleiro (e5, Bd3, Cf3, Dd1 livre e nenhum Cf6)! Desencadeie o sacrifício clássico agora!',
          solutionUcis: ['d3h7'],
          primaryUci: 'd3h7',
          successMsg: 'Sacrifício lendário!! 1. Bxh7+! Rxh7 2. Cg5+ Rg8 3. Dh5! cria ameaça letal em h7 e f7 — ataque de Grande Mestre!',
          hintMsg: 'Sacrifique seu Bispo de d3 capturando o peão de h7 com xeque (Bxh7+!)!'
        },
        {
          id: 'l3-centralize-queen',
          title: 'Centralização da Dama no Meio-Jogo',
          conceptTag: 'Coordenação',
          summary: 'Quando as peças menores já saíram ou foram trocadas, uma Dama centralizada em d4 ou e5 domina até 27 casas e paralisa o adversário nos dois flancos!',
          keyPoints: [
            'Cedo na abertura a Dama centralizada vira alvo; após trocas de peças menores, ela se torna invencível no centro!',
            'A Dama em d4 bloqueia os peões inimigos, impede ...e5 e irradia pressão para a7 e g7 ao mesmo tempo.',
            'Centralizar antes de atacar multiplica o poder de todas as suas outras peças.'
          ],
          commonMistake: 'Esconder a Dama em uma casa passiva da 1ª/2ª fileira quando o centro está seguro para ela dominar.',
          fen: 'r4rk1/ppp2ppp/4p3/3p4/8/2P5/PP3PPP/R2Q1RK1 w - - 0 18',
          side: 'w',
          prompt: 'Não há mais peças menores para expulsar sua Dama! Coloque a Dama na casa central dominante onde ela bloqueia d5 e controla todo o tabuleiro.',
          solutionUcis: ['d1d4'],
          primaryUci: 'd1d4',
          successMsg: 'Domínio central absoluto! Dd4! bloqueia o peão isolado/central preto, paralisa a posição e prepara as torres em e1 e d1!',
          hintMsg: 'Avance sua Dama diretamente para a casa central d4!'
        },
        {
          id: 'l3-trapped-piece',
          title: 'Armadilha da Arca de Noé (Peça Sem Saída)',
          conceptTag: 'Tática',
          summary: 'Peças presas atrás da própria cadeia de peões ou cercadas por peões adversários morrem sem precisar de xeque! Sempre verifique se um Bispo inimigo ficou sem casa de fuga.',
          keyPoints: [
            'Na famosa Armadilha da Arca de Noé, os peões ...a6-b5-c4 cercam e aprisionam o Bispo branco de casas claras em b3!',
            'Peões avançando juntos formam uma rede mortal contra Bispos presos na ala da dama.',
            'Na defesa, sempre crie uma casa de fuga (como a3 ou a4) antes que ...c4 prenda seu Bispo!'
          ],
          commonMistake: 'Deixar o Bispo inimigo escapar em vez de fechar a gaiola imediatamente com o avanço de peão.',
          fen: 'r1bqk2r/5ppp/2n2n2/ppp5/4P3/1B3N2/PPP2PPP/RNBQ1RK1 b kq - 0 9',
          side: 'b',
          prompt: 'O Bispo branco em b3 está sem casas seguras atrás dos próprios peões! Feche a armadilha da Arca de Noé ganhando o Bispo agora!',
          solutionUcis: ['c5c4', 'a5a4'],
          primaryUci: 'c5c4',
          successMsg: 'Armadilha clássica! 1... c4! (ou 1... a4!) prende completamente o Bispo branco — mesmo após 2. Bxc4 bxc4 você ganha uma peça limpa!',
          hintMsg: 'Avance o peão de c5 para c4 fechando todas as rotas de fuga do Bispo em b3!'
        },
        {
          id: 'l3-zwischenzug',
          title: 'Lance Intermediário (Zwischenzug)',
          conceptTag: 'Tática',
          summary: 'Nunca faça recapturas ou capturas "no piloto automático"! Antes, pergunte: existe um XEQUE ou ameaça mais forte que eu possa inserir primeiro?',
          keyPoints: [
            '"Zwischenzug" (lance intermediário em alemão) é uma das armas que mais separa jogadores de 1000 e 1500 Elo.',
            'Inserir um Xeque ou captura forçada antes da jogada óbvia costuma salvar mates escondidos e ganhar material extra!',
            'Sempre cheque os contra-ataques do oponente (como mate na 1ª fileira!) antes de capturar uma peça aparentemente grátis.'
          ],
          commonMistake: 'Capturar a Torre em d5 no automático (Dxd5??) e levar Dxe1# mate do corredor na hora!',
          fen: '4k3/4qppp/8/3r4/8/8/5PPP/3QR1K1 w - - 0 25',
          side: 'w',
          prompt: 'CUIDADO! Se jogar 1. Dxd5?? você leva 1... Dxe1# mate! Encontre o Zwischenzug (lance intermediário com xeque) que vence a partida na hora!',
          solutionUcis: ['e1e7'],
          primaryUci: 'e1e7',
          badArrow: { from: 'd1', to: 'd5' },
          successMsg: 'Brilhante Zwischenzug!! 1. Txe7+! dá xeque ganhando a Dama e eliminando o mate em e1 — após 1... Rxe7, 2. Dxd5 ganha a Torre também!',
          hintMsg: 'Antes de tocar na Torre em d5, veja o que sua Torre em e1 pode capturar COM XEQUE!'
        }
      ]
    },

    // ========================================================================
    // NÍVEL 4: 1300 – 1600 ELO (ESTRUTURA DE PEÕES & PLANOS — 12 LIÇÕES)
    // ========================================================================
    {
      id: 'level-4',
      number: 4,
      eloRange: '1300 – 1600 Elo',
      title: 'Estrutura de Peões & Planos',
      subtitle: 'Aprenda a criar planos de verdade em vez de jogar lances aleatórios',
      topicImg: 'img/topics/level-4.svg',
      unlockRule: 'Conclua todas as lições do Nível 3 (4/4)',
      lessons: [
        {
          id: 'l4-pawn-chain',
          title: 'Atacando a Base da Cadeia de Peões',
          conceptTag: 'Estrutura',
          summary: 'Em estruturas fechadas (Francesa, Caro-Kann, Índia do Rei), os peões apontam para onde você deve atacar: golpeie a BASE da cadeia adversária!',
          keyPoints: [
            'A cadeia branca d4-e5 tem sua base em d4 — por isso na Francesa e Caro-Kann as Pretas SEMPRE golpeiam com ...c5!',
            'Se você ataca a ponta (e5 com ...f6) sem preparar a base, costuma abrir o próprio rei.',
            'Sem rupturas de peões, suas peças nunca ganham colunas e diagonais para invadir.'
          ],
          commonMistake: 'Jogar passivamente sem nunca preparar a ruptura central ...c5 ou ...f5, ficando sufocado sem espaço.',
          fen: 'rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3',
          side: 'b',
          prompt: 'Na Defesa Francesa do Avanço (3. e5), a cadeia branca é d4-e5. Golpeie imediatamente a BASE dessa cadeia!',
          solutionUcis: ['c7c5'],
          primaryUci: 'c7c5',
          successMsg: 'Suco teórico puro! 3... c5! ataca a base d4 na hora — se 4. dxc5, o centro branco desmorona; se 4. c3, você empilha ...Cc6 e ...Db6 sobre d4!',
          hintMsg: 'Empurre o peão da coluna "c" para atacar d4 (c5)!'
        },
        {
          id: 'l4-iqp',
          title: 'Bloqueando o Peão da Dama Isolado (IQP)',
          conceptTag: 'Estrutura',
          summary: 'Um peão isolado (ex.: peão branco em d4 sem peões em c e e) é FORTE no meio-jogo (espaço e colunas abertas) e FRACO no final (alvo indefeso).',
          keyPoints: [
            'Jogando CONTRA o IQP: bloqueie a casa à frente dele (d5) com um Cavalo ou Bispo e TROQUE peças rumo ao final!',
            'Jogando COM o IQP: mantenha peças no tabuleiro, use as casas e5/c5 e ataque o rei antes do final.',
            'A casa diretamente na frente do peão isolado é um outpost eterno para o bloqueador.'
          ],
          commonMistake: 'Deixar o adversário avançar d4-d5 liquidando o peão isolado antes de bloqueá-lo firmemente.',
          fen: 'r2q1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 b - - 0 11',
          side: 'b',
          prompt: 'As Brancas têm um Peão da Dama Isolado em d4. Qual lance das Pretas bloqueia a casa-chave d5 (ou prepara seu controle absoluto)?',
          solutionUcis: ['f6d5', 'c6b4', 'b7b6'],
          primaryUci: 'f6d5',
          successMsg: 'Excelente! Cd5! bloqueia o peão isolado em sua casa-chave (impedindo d4-d5 para sempre) e deixa o peão de d4 como alvo fixo para o final!',
          hintMsg: 'Plante o cavalo de f6 diretamente na frente do peão isolado branco (em d5)!'
        },
        {
          id: 'l4-minority-attack',
          title: 'Ataque de Minoria na Ala da Dama',
          conceptTag: 'Planos',
          summary: 'Quando você tem menos peões em uma ala (ex.: 2 peões a2-b2 contra 3 peões pretos a7-b7-c6), avance sua minoria (b4-b5!) para criar um peão fraco permanente!',
          keyPoints: [
            'O objetivo não é promover na ala da dama, mas forçar bxc6 criando um peão atrasado em c6 ou isolado em d5.',
            'Esse plano clássico venceu dezenas de partidas em Campeonatos Mundiais no Gambito da Dama e na Caro-Kann.',
            'Apoie b4-b5 com a Torre em b1 e a Dama/Bispo controlando b5.'
          ],
          commonMistake: 'Ficar sem plano no meio-jogo da estrutura Carlsbad empurrando peças sem rumo.',
          fen: 'r2q1rk1/pp1nbppp/2p1pn2/3p4/3P4/2NBPN2/PPQ2PPP/1R3RK1 w - - 0 12',
          side: 'w',
          prompt: 'Estrutura Carlsbad clássica! Sua Torre já está em b1 apoiando a minoria. Inicie o Ataque de Minoria avançando na ala da dama!',
          solutionUcis: ['b2b4'],
          primaryUci: 'b2b4',
          successMsg: 'Plano de Grande Mestre! b4! prepara b5 para estilhaçar a estrutura preta de c6-d5 e criar um alvo crônico para suas torres!',
          hintMsg: 'Avance o peão de b2 duas casas (b4) para preparar b5!'
        },
        {
          id: 'l4-good-trades',
          title: 'A Arte das Trocas (Quando Simplificar)',
          conceptTag: 'Estratégia',
          summary: 'Nunca troque peças sem motivo! Troque quando: 1) Estiver ganho em material; 2) Tiver menos espaço; 3) Trocar sua peça passiva pela peça estrela do adversário.',
          keyPoints: [
            'Se você está ganhando por 1 torre ou 1 peça limpa, simplificar para o final elimina todo contra-jogo do oponente.',
            'Se o adversário tem um bispo monstro em fianqueto (g7/b2), trocar esse bispo frequentemente decide o ataque!',
            'Evite trocas quando estiver com ataque ao rei ou vantagem de espaço.'
          ],
          commonMistake: 'Manter damas no tabuleiro quando está com uma torre inteira a mais, dando chances de perpétuo ou mate surpresa ao oponente.',
          fen: '6k1/5ppp/4q3/8/8/4Q3/5PPP/3R2K1 w - - 0 30',
          side: 'w',
          prompt: 'Você tem uma Torre limpa a mais! Qual lance simplifica na hora (ou dá mate) tirando 100% do contra-jogo preto?',
          solutionUcis: ['d1d8', 'e3e6'],
          primaryUci: 'd1d8',
          successMsg: 'Impecável! Td8+ (dando mate forçado após De8 Txe8#) ou Dxe6 simplifica instantaneamente convertendo a vantagem material sem risco!',
          hintMsg: 'Use a Torre na 8ª fileira (Td8+) ou troque as Damas em e6!'
        },
        {
          id: 'l4-backward-pawn',
          title: 'Explorando um Peão Atrasado',
          conceptTag: 'Estrutura',
          summary: 'Um peão atrasado em uma coluna semiaberta (como o d6 preto sem peão em e7/c7) não pode avançar com segurança e vira um alvo fixo para suas Torres!',
          keyPoints: [
            'Regra nº 1 contra peões atrasados: coloque suas Torres na coluna semiaberta mirando diretamente o alvo (Td1!).',
            'Fixe o peão controlando a casa à frente dele (d5) para que o adversário nunca consiga se livrar da fraqueza.',
            'Quando o oponente amarrar todas as peças defendendo o peão atrasado, ataque em outra frente!'
          ],
          commonMistake: 'Ignorar o peão atrasado em d6 e deixar as Pretas empurrarem ...d5 libertando toda a posição.',
          fen: 'r2q1rk1/pp2bppp/2np1n2/4p3/4P3/2N1BP2/PPP1Q1PP/R4RK1 w - - 0 13',
          side: 'w',
          prompt: 'As Pretas têm um peão atrasado crônico em d6 na coluna semiaberta "d"! Pressione o alvo imediatamente trazendo uma Torre para a coluna "d".',
          solutionUcis: ['f1d1', 'a1d1'],
          primaryUci: 'f1d1',
          successMsg: 'Pressão posicional clássica! Td1! mira diretamente o peão atrasado de d6, impede ...d5 e prepara dobrar torres ou instalar Cd5!',
          hintMsg: 'Coloque uma das suas Torres na coluna semiaberta "d" (Td1)!'
        },
        {
          id: 'l4-isolated-push',
          title: 'Jogando COM o Peão Isolado (Ruptura d4-d5!)',
          conceptTag: 'Planos',
          summary: 'Se VOCÊ tem o Peão da Dama Isolado (d4), não espere o final! Mobilize suas peças e use a ruptura dinâmica d4-d5! para abrir linhas e atacar!',
          keyPoints: [
            'A ruptura d4-d5! liquida o peão isolado de uma vez e transforma sua vantagem de desenvolvimento em ataque direto.',
            'Antes de jogar d5, coloque suas Torres nas colunas centrais (e1 e d1) e os Bispos apontando para o Rei inimigo.',
            'Se o adversário falhou em bloquear d5, puna-o imediatamente avançando o peão!'
          ],
          commonMistake: 'Jogar passivamente com o IQP deixando o adversário trocar todas as peças e explorar d4 no final.',
          fen: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQR1K1 w - - 0 12',
          side: 'w',
          prompt: 'Suas peças estão super ativas e as Pretas não bloquearam a casa d5! Libere toda a energia da sua posição com a ruptura temática!',
          solutionUcis: ['d4d5'],
          primaryUci: 'd4d5',
          successMsg: 'Dinamismo de Mestre! 1. d5! dissolve a fraqueza do peão isolado, abre a coluna "e" para Te1 e ativa todas as suas peças de uma só vez!',
          hintMsg: 'Empurre o peão isolado de d4 para d5 rompendo o centro!'
        },
        {
          id: 'l4-color-complex',
          title: 'Explorando Buracos de Uma Cor no Roque',
          conceptTag: 'Estratégia',
          summary: 'Quando o adversário faz fianqueto (...g6) e perde o Bispo dessa cor, ficam buracos permanentes ao redor do Rei (f6, g7, h6) — invada com seu Bispo!',
          keyPoints: [
            'Plantar seu Bispo em h6 corta o Rei preto em g8 e cria ameaças constantes de mate em g7.',
            'Sem o Bispo de casas escuras para contestar, as Pretas sofrem por toda a partida nessas casas enfraquecidas.',
            'Combine Bh6 com a Dama entrando por f6 ou g7 para finalizar o ataque!'
          ],
          commonMistake: 'Deixar o Bispo de casas escuras passivo em e3 em vez de invadir imediatamente o buraco em h6.',
          fen: 'r2q1rk1/ppp1pp1p/2np2p1/8/3PP3/2N1BQ2/PPP2PPP/R4RK1 w - - 0 12',
          side: 'w',
          prompt: 'As Pretas jogaram ...g6 mas NÃO têm mais o Bispo de casas escuras! Invada o roque preto ocupando o buraco decisivo de casas escuras.',
          solutionUcis: ['e3h6'],
          primaryUci: 'e3h6',
          successMsg: 'Invasão cirúrgica! Bh6! ataca a Torre em f8, crava uma adaga nas casas escuras do roque preto e prepara pressão mortal sobre g7!',
          hintMsg: 'Leve seu Bispo de casas escuras (e3) direto para h6!'
        },
        {
          id: 'l4-hanging-pawns',
          title: 'Pressionando Peões Pendentes (c5-d5)',
          conceptTag: 'Estrutura',
          summary: 'Peões pendentes (dois peões centrais lado a lado sem vizinhos, como c5 e d5) precisam ser atacados pelas peças para forçar um deles a avançar e criar casas fracas!',
          keyPoints: [
            'Peões pendentes imóveis são fortes; quando você os ataca e força ...c4 ou ...d4, a casa ao lado vira um outpost eterno!',
            'Empilhe atacantes sobre o peão mais vulnerável (aqui Ba3 + Ca4 + Tc1 sobre c5!).',
            'Evite capturas prematuras que deixem o adversário reconectar a estrutura.'
          ],
          commonMistake: 'Deixar os peões pendentes pretos avançarem livremente no momento escolhido por eles.',
          fen: 'r2q1rk1/p3bppp/4pn2/2pp4/8/B1N1PN2/P3BPPP/R2Q1RK1 w - - 0 13',
          side: 'w',
          prompt: 'Seu Bispo em a3 já pressiona o peão pendente de c5! Adicione mais um atacante direto sobre c5 para sufocar a estrutura preta.',
          solutionUcis: ['c3a4', 'a1c1'],
          primaryUci: 'c3a4',
          successMsg: 'Técnica impecável! Ca4! (ou Tc1!) dobra a pressão sobre c5, obrigando as Pretas a defenderem passivamente ou avançarem ...c4 cedendo a casa d4!',
          hintMsg: 'Ataque c5 novamente com o Cavalo (Ca4) ou com a Torre (Tc1)!'
        },
        {
          id: 'l4-rook-lift',
          title: 'Elevador de Torre (Rook Lift no Ataque)',
          conceptTag: 'Ataque',
          summary: 'Quando as colunas centrais estão fechadas, não deixe suas Torres presas atrás dos peões: suba a Torre para a 3ª fileira (Tf3) e transfira-a para g3 ou h3!',
          keyPoints: [
            'O "Elevador de Torre" (Rf1-f3-h3/g3) transforma uma Torre defensiva em uma peça de ataque letal em 2 lances!',
            'Funciona especialmente bem quando você já abriu a coluna "f" ou empurrou o peão de f2.',
            'Combine a Torre em h3/g3 com Cavalo em g5 e Dama em h5 para ataques fulminantes.'
          ],
          commonMistake: 'Achar que Torres só servem em colunas abertas e esquecer a manobra pela 3ª fileira.',
          fen: 'r1bq1rk1/ppp2ppp/2n5/3pp1N1/4P3/2NP4/PPP1Q1PP/R1B2RK1 w - - 0 10',
          side: 'w',
          prompt: 'Seu Cavalo já saltou para g5 e a casa f3 está livre! Inicie o Elevador de Torre (Rook Lift) para levar a Torre à coluna "h" ou "g"!',
          solutionUcis: ['f1f3'],
          primaryUci: 'f1f3',
          successMsg: 'Ataque de Mestre! Tf3! prepara Th3 (ou Tg3) somando a Torre ao ataque sobre o roque preto — golpe típico de Kasparov!',
          hintMsg: 'Suba sua Torre de f1 para a 3ª fileira (Tf3)!'
        },
        {
          id: 'l4-space-advantage',
          title: 'O Nó de Maróczy: Estrangulamento de Espaço',
          conceptTag: 'Estratégia',
          summary: 'A formação de peões brancos em c4 + e4 (Nó de Maróczy) controla firmemente d5 e b5, tirando toda a respiração das peças pretas!',
          keyPoints: [
            'Com vantagem de espaço, NÃO troque peças — o adversário ficará sem casas para manobrar suas próprias peças.',
            'Na Siciliana, jogar c4! trava para sempre as duas rupturas libertadoras das Pretas (...d5 e ...b5).',
            'Com o adversário apertado, você pode melhorar calmamente todas as suas peças antes do golpe final.'
          ],
          commonMistake: 'Jogar passivo permitindo ...d5!, o que resolve todos os problemas de espaço das Pretas em 1 lance.',
          fen: 'r1bqk2r/pp2ppbp/2np1np1/8/4P3/2N1BN2/PPP1BPPP/R2QK2R w KQkq - 0 8',
          side: 'w',
          prompt: 'Contra o fianqueto preto em g7, estabeleça a famosa formação "Nó de Maróczy" cravando controle absoluto sobre a casa d5!',
          solutionUcis: ['c2c4'],
          primaryUci: 'c2c4',
          successMsg: 'Clássico Maróczy Bind! c4! forma a pinça c4+e4 dominando d5 — as Pretas terão extrema dificuldade para achar contra-jogo!',
          hintMsg: 'Avance o peão de c2 duas casas (c4) para formar a pinça c4 + e4 sobre d5!'
        },
        {
          id: 'l4-king-in-center',
          title: 'Punindo o Rei Inimigo Preso no Centro',
          conceptTag: 'Ataque',
          summary: 'Quando você já rocou e o adversário deixou o Rei no centro, a regra é absoluta: ABRA O CENTRO IMEDIATAMENTE, mesmo sacrificando um peão!',
          keyPoints: [
            'Com sua Torre já mirando o Rei inimigo em e8 (Te1), abrir colunas centrais decide a partida em poucos lances.',
            'Nunca feche o centro quando estiver à frente no desenvolvimento — posições fechadas dão tempo para o oponente rocar!',
            'Busque rupturas como d4! ou e5! que rasgam linhas direto para o Rei adversário.'
          ],
          commonMistake: 'Jogar lances lentos (como d3 ou h3) permitindo que o adversário faça O-O e escape do perigo.',
          fen: 'r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQR1K1 w kq - 2 7',
          side: 'w',
          prompt: 'Seu Rei já está seguro em g1 com Te1 ativa, enquanto o Rei preto ainda está preso em e8! Rasgue o centro imediatamente!',
          solutionUcis: ['d2d4'],
          primaryUci: 'd2d4',
          badArrow: { from: 'd2', to: 'd3' },
          successMsg: 'Ataque no tempo exato! d4! ataca o bispo em c5 e abre o centro contra o Rei preto sem roque!',
          hintMsg: 'Não jogue d3 lento — avance d2-d4 abrindo o centro imediatamente!'
        },
        {
          id: 'l4-good-knight-vs-bad-bishop',
          title: 'Cavalo Bom vs Bispo Mau no Final',
          conceptTag: 'Finais',
          summary: 'Um final de Cavalo contra Bispo Mau (com os peões do adversário presos na cor do próprio Bispo) é praticamente um peão ou peça a mais!',
          keyPoints: [
            'Coloque seu Cavalo nas casas da COR OPOSTA ao Bispo inimigo — ele nunca poderá ser expulso ou trocado!',
            'Aqui todos os peões pretos estão em casas claras, deixando c5 e e5 como paraísos eternos para o Cavalo branco.',
            'Evite abrir o jogo para o Bispo mau: mantenha os peões inimigos bloqueados na cor dele!'
          ],
          commonMistake: 'Trocar o Cavalo dominante ou avançar peões desbloqueando o Bispo mau adversário.',
          fen: '2b3k1/5ppp/p1p1p3/1p1p4/3P4/3NP3/PP3PPP/6K1 w - - 0 28',
          side: 'w',
          prompt: 'O Bispo preto em c8 está trancado pelos próprios peões em casas claras! Instale seu Cavalo no posto avançado eterno em casa escura!',
          solutionUcis: ['d3c5', 'd3e5'],
          primaryUci: 'd3c5',
          successMsg: 'Final magistral! Cc5! (ou Ce5!) planta um Cavalo intocável em casa escura — o Bispo preto em c8 não passa de um peão grande!',
          hintMsg: 'Salte com o Cavalo de d3 para a casa escura dominante c5 (ou e5)!'
        }
      ]
    },

    // ========================================================================
    // NÍVEL 5: 1600 – 1900 ELO (ESTRATÉGIA AVANÇADA & PROFILAXIA — 12 LIÇÕES)
    // ========================================================================
    {
      id: 'level-5',
      number: 5,
      eloRange: '1600 – 1900 Elo',
      title: 'Estratégia Avançada & Profilaxia',
      subtitle: 'Pense como Karpov e Carlsen: neutralize o plano inimigo antes de atacar',
      topicImg: 'img/topics/level-5.svg',
      unlockRule: 'Conclua todas as lições do Nível 4 (4/4)',
      lessons: [
        {
          id: 'l5-prophylaxis',
          title: 'Profilaxia: Destrua o Plano Inimigo Antes',
          conceptTag: 'Profilaxia',
          summary: 'Antes de executar seu plano, pergunte: "Se fosse a vez do adversário agora, qual seria o lance dos sonhos dele?" — e impeça-o!',
          keyPoints: [
            'Anatoly Karpov e Magnus Carlsen vencem jogos sufocando toda tentativa de contra-jogo adversário.',
            'Um pequeno lance profilático (como a4! impedindo ...b5 ou h3 impedindo ...Bg4) vale ouro.',
            'Quando o oponente fica sem contra-jogo, você tem todo o tempo do mundo para melhorar suas peças.'
          ],
          commonMistake: 'Correr para atacar ignorando a ruptura óbvia do oponente no outro flanco.',
          fen: 'r1bq1rk1/1p1nbppp/p2p1n2/4p3/4P3/1BP2N2/PP1P1PPP/RNBQR1K1 w - - 0 9',
          side: 'w',
          prompt: 'Na Espanhola (Ruy López) / Italiana, as Pretas ameaçam expandir com ...b5! ganhando espaço na ala da dama. Faça o lance profilático clássico que congela ...b5!',
          solutionUcis: ['a2a4'],
          primaryUci: 'a2a4',
          successMsg: 'Profilaxia pura! a4! paralisa a ala da dama preta (se ...b5, axb5 ganha coluna aberta a) e prepara tranquilamente d4!',
          hintMsg: 'Use o peão da coluna "a" (a4) para impedir o avanço preto ...b5!'
        },
        {
          id: 'l5-two-weaknesses',
          title: 'Princípio das Duas Fraquezas',
          conceptTag: 'Estratégia',
          summary: 'Um bom defensor quase sempre consegue segurar UMA única fraqueza. Para vencer, fixe a 1ª fraqueza e abra uma SEGUNDA frente no outro lado do tabuleiro!',
          keyPoints: [
            'Primeiro amarre as peças inimigas defendendo a 1ª fraqueza (ex.: coluna aberta ou peão atrasado).',
            'Depois crie uma ruptura no outro flanco — o defensor não consegue estar em dois lugares ao mesmo tempo!',
            'É o método mais confiável para converter vantagens posicionais em vitórias.'
          ],
          commonMistake: 'Bater na mesma fraqueza por 20 lances sem abrir uma segunda frente, resultando em empate.',
          fen: '2rk4/1p3pp1/p3p2p/3p4/1P1P4/P3PP2/5KPP/2R5 w - - 0 28',
          side: 'w',
          prompt: 'A coluna "c" está disputada entre as torres. Ative sua vantagem trocando torres (ou invadindo c5) para trazer o Rei branco e pressionar nos dois flancos!',
          solutionUcis: ['c1c8', 'c1c5'],
          primaryUci: 'c1c8',
          successMsg: 'Técnica cirúrgica! Txc8+ (ou Tc5!) elimina a defesa ativa preta e abre caminho para o Rei branco invadir os dois lados do tabuleiro!',
          hintMsg: 'Troque a torre ativa preta em c8 (Txc8+) ou domine c5 (Tc5)!'
        },
        {
          id: 'l5-exchange-sac',
          title: 'Sacrifício Posicional de Qualidade',
          conceptTag: 'Avançado',
          summary: 'Entregar uma Torre (5 pts) por um Cavalo/Bispo (3 pts) + peão + domínio absoluto de casas coloridas ou peão passado protegido pode ser completamente vencedor!',
          keyPoints: [
            'Tigran Petrosian popularizou o sacrifício de qualidade defensivo e posicional na elite mundial.',
            'Funciona melhor quando você elimina o único defensor das casas em volta do rei inimigo ou destrói a estrutura rival.',
            'Sem colunas abertas, uma torre adversária vale menos que um bispo/cavalo dominante + peões passados.'
          ],
          commonMistake: 'Contar apenas material bruto ("Torre = 5, Cavalo = 3") ignorando que o cavalo inimigo em c3/d5 está travando todo o seu jogo.',
          fen: '2r2rk1/1p2qppp/p2ppn2/8/4P3/2N2Q2/PPP2PPP/3RR1K1 b - - 0 16',
          side: 'b',
          prompt: 'Tema clássico da Siciliana! O Cavalo branco em c3 protege e4 e d5. Qual sacrifício típico de qualidade na Siciliana destrói a estrutura da ala da dama branca?',
          solutionUcis: ['c8c3'],
          primaryUci: 'c8c3',
          successMsg: 'Lendário tema siciliano! ...Txc3! estilhaça os peões da ala da dama branca e deixa o peão central de e4 vulnerável enquanto as Pretas assumem o controle estratégico!',
          hintMsg: 'Considere o famoso sacrifício siciliano de torre pelo cavalo em c3 (Txc3)!'
        },
        {
          id: 'l5-opposite-castling',
          title: 'Corrida em Roques Opostos',
          conceptTag: 'Ataque',
          summary: 'Quando um lado faz roque curto (O-O) e o outro roque grande (O-O-O), começa uma corrida mortal: quem abrir a primeira coluna sobre o rei adversário vence!',
          keyPoints: [
            'Lance a tempestade de peões imediatamente (g4-h4-h5 contra O-O; b5-a5-b4 contra O-O-O).',
            'Em roques opostos, TEMPO vale mais do que 1 ou 2 peões! Não pare para capturar peões laterais irrelevantes.',
            'Use o "gancho" (ex.: peão preto em h6 ou cavalo em f6) como ponto de contato para rasgar a ala do rei!'
          ],
          commonMistake: 'Jogar lances lentos e defensivos em roques opostos deixando o oponente abrir a coluna primeiro.',
          fen: 'r2q1rk1/pp2bppp/2np1n2/4p3/4P1P1/2N1BP2/PPP1Q2P/2KR1B1R w - - 0 11',
          side: 'w',
          prompt: 'Roques opostos (Rei branco em c1, Rei preto em g8)! Continue a tempestade na ala do rei para abrir linhas sobre o roque preto!',
          solutionUcis: ['h2h4', 'g4g5'],
          primaryUci: 'g4g5',
          successMsg: 'Ataque fulminante! g5! (ou h4!) expulsa o cavalo defensor de f6 e rasga a ala do rei preta com iniciativa imparável!',
          hintMsg: 'Continue avançando a tempestade de peões na ala do rei (g5 ou h4)!'
        },
        {
          id: 'l5-overprotection',
          title: 'Superproteção de Nimzowitsch',
          conceptTag: 'Estratégia',
          summary: 'Proteja seu ponto central mais importante (como o peão de e5) com MAIS peças do que o necessário! As peças que superprotegem ficam automaticamente bem colocadas.',
          keyPoints: [
            'Quando o adversário tentar atacar seu ponto-chave (ex.: ...f6 ou ...c5), suas peças já estarão prontas para punir.',
            'Superproteger e5 com Te1 libera suas peças menores para atacarem a ala do rei sem medo de perder o centro.',
            'A superproteção é a base da profilaxia moderna em estruturas fechadas!'
          ],
          commonMistake: 'Deixar o ponto-chave e5 subprotegido e ver o centro desmoronar assim que o oponente joga ...f6.',
          fen: 'r1bq1rk1/pp1nbppp/2p1pn2/3pP3/3P1B2/2NB1N2/PPP2PPP/R2Q1RK1 w - - 2 9',
          side: 'w',
          prompt: 'O peão de e5 é a espinha dorsal da sua vantagem espacial! Aplique a Superproteção trazendo a Torre para apoiá-lo de forma profilática.',
          solutionUcis: ['f1e1'],
          primaryUci: 'f1e1',
          successMsg: 'Harmonia de Grande Mestre! Te1! superprotege e5, tira a torre da casa passiva e prepara o plano na ala do rei com total segurança!',
          hintMsg: 'Coloque a Torre de f1 na coluna "e" (Te1) superprotegendo o peão de e5!'
        },
        {
          id: 'l5-pawn-sac-activity',
          title: 'Sacrifício Posicional de Peão por Iniciativa',
          conceptTag: 'Dinâmica',
          summary: 'Em nível avançado, 1 peão pode ser investido para ganhar DUAS colunas abertas e pressão duradoura até o final — como no clássico Gambito Benko!',
          keyPoints: [
            'No Gambito Benko (3... b5!), as Pretas entregam o peão b para abrir as colunas "a" e "b" para as Torres e o Bispo de g7.',
            'Diferente de um gambito tático de mate rápido, essa compensação dura o meio-jogo E o final inteiro!',
            'Aprenda a avaliar atividade de peças e colunas abertas acima da simples contagem de peões.'
          ],
          commonMistake: 'Recusar sacrificar um peão por medo e ficar sufocado em uma posição sem contra-jogo.',
          fen: 'rnbqkb1r/pp1ppppp/5n2/2pP4/2P5/8/PP2PPPP/RNBQKBNR b KQkq - 0 3',
          side: 'b',
          prompt: 'As Brancas ganharam espaço no centro com d5. Lance o lendário sacrifício posicional de peão do Gambito Benko para explodir a ala da dama!',
          solutionUcis: ['b7b5'],
          primaryUci: 'b7b5',
          successMsg: 'Brilhante concepção estratégica! 3... b5! sacrifica o peão para conquistar pressão eterna nas colunas "a" e "b"!',
          hintMsg: 'Sacrifique o peão da coluna "b" avançando para b5 (Gambito Benko)!'
        },
        {
          id: 'l5-blockade-passed',
          title: 'O Bloqueador Perfeito de Peão Passado',
          conceptTag: 'Posicional',
          summary: 'Nimzowitsch resumiu: "Um peão passado é um criminoso que deve ser mantido sob chave!" O Cavalo é o melhor bloqueador porque trava o peão sem perder mobilidade.',
          keyPoints: [
            'Uma Torre bloqueando um peão passado fica passiva; um Cavalo bloqueando em e6 irradia poder para d4 e f4!',
            'Nunca deixe um peão passado protegido avançar livremente sem instalar um bloqueador na casa à frente dele.',
            'Depois de bloquear o peão, ele ainda serve de "guarda-chuva" protegendo seu Cavalo contra ataques frontais!'
          ],
          commonMistake: 'Deixar o peão passado branco avançar e5-e6 sufocando toda a defesa preta.',
          fen: 'r4rk1/ppn3pp/8/3pP3/8/5N2/PP3PPP/R4RK1 b - - 0 18',
          side: 'b',
          prompt: 'O peão passado branco em e5 ameaça avançar e sufocar sua posição! Instale o bloqueador perfeito diretamente à frente dele.',
          solutionUcis: ['c7e6'],
          primaryUci: 'c7e6',
          successMsg: 'Bloqueio exemplar! Ce6! paralisa o peão passado branco para sempre e ainda projeta o Cavalo para d4 e f4!',
          hintMsg: 'Salte com o Cavalo de c7 para e6, bloqueando o peão passado branco!'
        },
        {
          id: 'l5-central-counter',
          title: 'Contra-Ataque no Centro vs Ataque na Ala',
          conceptTag: 'Estratégia',
          summary: 'Regra de ouro de Steinitz e Kasparov: a melhor refutação para um ataque prematuro na lateral é um CONTRA-GOLPE IMEDIATO NO CENTRO!',
          keyPoints: [
            'Quem ataca na ala sem proteger o próprio Rei no centro fica completamente exposto quando o centro se abre.',
            'Não perca tempo defendendo passivamente na ala do rei (como ...h6?) quando ...d5! explode o centro!',
            'Um contra-ataque central transforma o atacante em defensor instantaneamente.'
          ],
          commonMistake: 'Jogar lances medrosos na ala do rei (...h6?) dando às Brancas um gancho grátis para g5!',
          fen: 'r1bq1rk1/ppppbppp/2n2n2/4p3/4P1PP/2N2N2/PPPP1P2/R1BQKB1R b KQ - 0 7',
          side: 'b',
          prompt: 'As Brancas lançaram g4-h4 com o Rei ainda preso em e1! Aplique a regra clássica: refute o ataque lateral rompendo o centro agora!',
          solutionUcis: ['d7d5'],
          primaryUci: 'd7d5',
          badArrow: { from: 'h7', to: 'h6' },
          successMsg: 'Refutação perfeita! 7... d5! abre o centro contra o Rei branco sem roque e pune severamente o avanço prematuro g4-h4!',
          hintMsg: 'Contra-ataque no centro empurrando o peão de d7 para d5!'
        },
        {
          id: 'l5-opp-bishops-attack',
          title: 'Bispos de Cores Opostas no Meio-Jogo',
          conceptTag: 'Ataque',
          summary: 'Em finais, Bispos de cores opostas tendem ao empate. Mas no MEIO-JOGO, eles favorecem brutalmente quem ATACA — pois o Bispo defensor não cobre a cor do ataque!',
          keyPoints: [
            'Seu Bispo de casas escuras (Bd4) funciona como uma peça EXTRA no ataque porque o Bispo preto (Be7) nunca consegue tocá-lo.',
            'Alinhe sua Dama com o Bispo mirando g7 (Dg4!) criando ameaça imparável nas casas escuras.',
            'Ao atacar com bispos de cores opostas, evite trocar Damas — mantenha as peças pesadas no tabuleiro!'
          ],
          commonMistake: 'Achar que a posição está empatada só porque existem bispos de cores opostas, perdendo um ataque vencedor.',
          fen: 'r2q1rk1/ppp1bppp/n7/8/3B4/8/PPP1QPPP/R4RK1 w - - 0 16',
          side: 'w',
          prompt: 'Bispos de cores opostas (seu Bd4 nas escuras vs Be7 nas claras)! Ative sua Dama criando ameaça direta de mate em g7 nas casas escuras!',
          solutionUcis: ['e2g4'],
          primaryUci: 'e2g4',
          successMsg: 'Pressão letal! Dg4! coordena com Bd4 ameaçando Dxg7# — o Bispo preto em e7 não consegue ajudar na defesa das casas escuras!',
          hintMsg: 'Leve a Dama de e2 para g4 formando a bateria mortal com Bd4 sobre g7!'
        },
        {
          id: 'l5-transform-advantage',
          title: 'Transformando Vantagens (Estática vs Dinâmica)',
          conceptTag: 'Estratégia',
          summary: 'Grandes Mestres sabem a hora exata de trocar uma vantagem (como o Par de Bispos) por outra mais permanente — como estilhaçar a estrutura de peões inimiga!',
          keyPoints: [
            'Capturar Bxc6! força ...bxc6 criando peões dobrados e isolados (a7, c6, c5) que ficarão fracos até o final.',
            'Depois de criar peões fracos fixos, bloqueie c5 e ataque-os com calma (Ba3, Ca4, Tc1).',
            'Vantagem estrutural é permanente — não evapora como iniciativa temporária!'
          ],
          commonMistake: 'Recuar o Bispo de b5 automaticamente sem perceber que Bxc6! deixa a estrutura preta em ruínas.',
          fen: 'r2q1rk1/pp2bppp/2n1pn2/1Bp5/4P3/2N2N2/PP3PPP/R1BQ1RK1 w - - 0 11',
          side: 'w',
          prompt: 'As Pretas avançaram ...c5 antes de proteger c6 com uma peça! Transforme seu Bispo de b5 em dano estrutural permanente na ala da dama preta.',
          solutionUcis: ['b5c6'],
          primaryUci: 'b5c6',
          successMsg: 'Decisão estratégica de elite! Bxc6! força bxc6 deixando as Pretas com um peão isolado em a7 e peões dobrados vulneráveis em c6-c5!',
          hintMsg: 'Capture o Cavalo em c6 com seu Bispo (Bxc6) para estilhaçar os peões pretos!'
        },
        {
          id: 'l5-queen-trade-endgame',
          title: 'Transição para um Final Estrategicamente Ganho',
          conceptTag: 'Estratégia',
          summary: 'Quando sua estrutura de peões é muito superior, ofereça a troca de Damas ganhando um peão fraco: sem Damas, o adversário perde toda chance tática!',
          keyPoints: [
            'Muitas vitórias posicionais escapam porque o jogador mantém Damas no tabuleiro e leva contra-jogo.',
            'Dxc5! combina tática e estratégia: colhe o peão fraco E força a entrada em um final técnico ganho.',
            'Sempre avalie o final resultante ANTES de propor uma troca de Damas!'
          ],
          commonMistake: 'Evitar a troca de Damas por hábito e permitir que o adversário ative a Dama contra seu Rei.',
          fen: '4r1k1/p3qppp/2p1p3/2p5/4P3/2Q1B3/PP3PPP/3R2K1 w - - 0 24',
          side: 'w',
          prompt: 'A estrutura preta está cheia de ilhas de peões (a7, c6, c5). Colha o peão fraco propondo a troca de Damas rumo ao final ganho!',
          solutionUcis: ['c3c5'],
          primaryUci: 'c3c5',
          successMsg: 'Conversão limpa! Dxc5! ganha o peão fraco e obriga as Pretas a aceitarem um final perdido (após Dxc5 Bxc5) ou cederem domínio total!',
          hintMsg: 'Capture o peão fraco de c5 com sua Dama (Dxc5) oferecendo a troca de Damas!'
        },
        {
          id: 'l5-knight-maneuver',
          title: 'Manobra de Cavalo para Casas Decisivas',
          conceptTag: 'Posicional',
          summary: 'Na Espanhola (Ruy López) e em centros fechados, o Cavalo faz viagens silenciosas de 3 lances (b1-d2-f1-g3/e3) para desembarcar na casa dos sonhos (f5 ou d5)!',
          keyPoints: [
            'Cavalos parecem lentos, mas em centros fechados você tem todo o tempo do mundo para redirecioná-los.',
            'Um Cavalo que chega em f5 paralisa o roque preto e ameaça sacrifícios mortais em g7 e h6.',
            'Treine seu olho para sempre perguntar: "Qual é a casa dos sonhos do meu Cavalo daqui a 2 lances?"'
          ],
          commonMistake: 'Ficar sem plano em posições fechadas enquanto seu Cavalo em f1 aguarda o salto para g3 ou e3.',
          fen: 'r1bq1rk1/1pp2ppp/p1np1n2/4p3/4P3/1BP2N1P/PP1P1PP1/R1BQRNK1 w - - 2 12',
          side: 'w',
          prompt: 'Seu Cavalo já chegou a f1 na clássica manobra espanhola! Complete a rota posicionando-o para saltar à casa dos sonhos f5 (ou d5)!',
          solutionUcis: ['f1g3', 'f1e3'],
          primaryUci: 'f1g3',
          successMsg: 'Manobra de Campeão Mundial! Cg3! (ou Ce3!) prepara Cf5 (ou Cd5) dominando as casas-chave do território preto!',
          hintMsg: 'Avance o Cavalo de f1 para g3 (mirando f5) ou e3 (mirando d5/f5)!'
        }
      ]
    },

    // ========================================================================
    // NÍVEL 6: 1900+ ELO (MAESTRIA: FINAIS & CÁLCULO PROFUNDO — 12 LIÇÕES)
    // ========================================================================
    {
      id: 'level-6',
      number: 6,
      eloRange: '1900+ Elo',
      title: 'Maestria: Finais & Cálculo Profundo',
      subtitle: 'Domine Lucena, Philidor, Zugzwang e técnicas de Grande Mestre',
      topicImg: 'img/topics/level-6.svg',
      unlockRule: 'Conclua todas as lições do Nível 5 (4/4)',
      lessons: [
        {
          id: 'l6-lucena',
          title: 'Posição de Lucena (A Ponte Vencedora)',
          conceptTag: 'Final Teórico',
          summary: 'O final de torres nº 1 que todo mestre conhece: seu peão está na 7ª fileira com seu Rei na frente, mas o Rei precisa sair de d8 sem levar xeques infinitos!',
          keyPoints: [
            'Passo 1: Mantenha o Rei adversário cortado a pelo menos 1 coluna de distância.',
            'Passo 2: Leve sua Torre para a 4ª fileira (Te4!) ANTES de tirar o Rei — essa é a famosa "Ponte"!',
            'Passo 3: Quando o oponente der xeques por trás, seu Rei desce até a 5ª fileira e a Torre bloqueia o xeque na 4ª fileira garantindo a promoção!'
          ],
          commonMistake: 'Sair direto com o Rei sem construir a ponte na 4ª fileira, caindo em xeques perpétuos pela coluna.',
          fen: '3K4/3P1k2/8/8/8/8/8/2r1R3 w - - 0 1',
          side: 'w',
          prompt: 'Posição clássica de Lucena (peão em d7, Rei em d8, sua Torre em e1 cortando o Rei preto em f7). Construa a PONTE levando sua Torre para a 4ª fileira!',
          solutionUcis: ['e1e4'],
          primaryUci: 'e1e4',
          successMsg: 'Perfeição de Mestre! Te4! mantém o Rei preto cortado na coluna "e" e constrói a ponte vencedora: após 1... Td1 2. Rc7 Tc1+ 3. Rd6 Td1+ 4. Rc6 Tc1+ 5. Rd5 Td1+ 6. Td4! o xeque é bloqueado e d8=D vence!',
          hintMsg: 'Leve a torre de e1 exatamente para a 4ª fileira (Te4) para construir a ponte mantendo o rei preto cortado!'
        },
        {
          id: 'l6-philidor',
          title: 'Posição de Philidor (A Defesa Imbatível)',
          conceptTag: 'Final Teórico',
          summary: 'Como empatar 100% das vezes com 1 peão a menos em finais de Torres: mantenha a Torre na 6ª fileira (sua 3ª) impedindo o Rei inimigo de avançar!',
          keyPoints: [
            'Passo 1: Mantenha seu Rei na casa de promoção (e8) e leve sua Torre para a 6ª fileira (Ta6!) cortando o Rei branco.',
            'Passo 2: Espere passivamente na 6ª fileira até o adversário ser obrigado a avançar o peão para a 6ª (e6).',
            'Passo 3: Assim que o peão chegar à 6ª, desça a Torre lá para trás (Ta1!) e dê xeques infinitos nas costas do Rei branco!'
          ],
          commonMistake: 'Descer a torre para trás cedo demais (antes do peão ir para a 6ª), permitindo que o rei branco se esconda na casa e6.',
          fen: '4k3/r7/8/4PK2/8/8/8/4R3 b - - 0 1',
          side: 'b',
          prompt: 'Defesa de Philidor! O Rei branco ameaça entrar em f6. Leve sua Torre preta para a 6ª fileira bloqueando o Rei branco e garantindo o empate teórico!',
          solutionUcis: ['a7a6'],
          primaryUci: 'a7a6',
          badArrow: { from: 'a7', to: 'a1' },
          successMsg: 'Empate garantido! Ta6! corta o Rei branco na 6ª fileira impedindo Rf6 — e assim que as Brancas empurrarem e6, você desce a torre para a 1ª fileira (Ta1!) dando xeques perpétuos!',
          hintMsg: 'Desça a torre preta de a7 exatamente 1 casa para a 6ª fileira (Ta6) impedindo o Rei branco de cruzar!'
        },
        {
          id: 'l6-zugzwang',
          title: 'Zugzwang & Triangulação',
          conceptTag: 'Finais Avançados',
          summary: 'Zugzwang ocorre quando qualquer lance piora a posição de quem joga. Na Triangulação, seu Rei faz um triângulo de 3 lances para voltar à mesma casa devolvendo a vez ao oponente!',
          keyPoints: [
            'É a ferramenta definitiva para quebrar defesas aparentemente impenetráveis em finais de peões.',
            'Funciona quando o seu Rei tem 3 casas disponíveis em triângulo enquanto o Rei adversário só tem 2 casas para oscilar.',
            'Se você precisa da MESMA posição com a vez do adversário, procure uma triangulação!'
          ],
          commonMistake: 'Repetir a posição indo e voltando em linha reta (2 lances) em vez de triangular (3 lances) para perder um tempo.',
          fen: '8/1p6/1k6/1P6/K7/8/8/8 w - - 0 1',
          side: 'w',
          prompt: 'O Rei preto em b6 só segura o peão de b5 se estiver em b6 quando o seu Rei estiver em b4. Jogue o lance que coloca as Pretas em ZUGZWANG imediato!',
          solutionUcis: ['a4b4'],
          primaryUci: 'a4b4',
          successMsg: 'Zugzwang perfeito! Rb4! força o Rei preto a sair da defesa de c5/a5 (se Rc7, Rc5 e invade; se Ra7, Rc5 e conquista b7)!',
          hintMsg: 'Conquiste a oposição lateral avançando o Rei para b4!'
        },
        {
          id: 'l6-outside-passer',
          title: 'Peão Passado Distante (A Isca Mortal)',
          conceptTag: 'Finais Avançados',
          summary: 'Um peão passado afastado do bloco principal de peões funciona como isca: obriga o Rei adversário a correr longe para capturá-lo enquanto seu Rei devora todos os peões do outro lado!',
          keyPoints: [
            'Em finais de Reis e peões, o peão passado mais distante quase sempre decide a partida sozinho.',
            'Você NÃO precisa promover o peão distante — ele só precisa atrair o Rei inimigo para longe!',
            'Troque as peças menores rumo a um final de peões sempre que você tiver o peão passado mais distante.'
          ],
          commonMistake: 'Tentar defender o peão distante com o próprio Rei em vez de sacrificá-lo como isca para invadir a outra ala.',
          fen: '8/5ppp/8/P2k4/8/5P2/6PP/4K3 w - - 0 1',
          side: 'w',
          prompt: 'Você tem um peão passado distante em a5! Avance a isca imediatamente para obrigar o Rei preto a correr até a coluna "a" e abandonar a ala do rei!',
          solutionUcis: ['a5a6'],
          primaryUci: 'a5a6',
          successMsg: 'Conversão de Grande Mestre! a6! obriga o Rei preto a correr para c6-b6-a6 para capturar a isca enquanto o Rei branco marcha tranquilo para comer f7, g7 e h7!',
          hintMsg: 'Empurre seu peão passado distante em a5!'
        },
        {
          id: 'l6-distant-opposition',
          title: 'Oposição Distante (3 Casas de Distância)',
          conceptTag: 'Final Teórico',
          summary: 'A Oposição não existe só a 1 casa de distância! Sempre que os dois Reis estão na mesma coluna separados por um número ÍMPAR de casas (1, 3 ou 5), quem jogou por último domina a oposição!',
          keyPoints: [
            'Se você avançar com pressa (Rd3??), o adversário responde Rd5! tomando a oposição direta e empatando o jogo.',
            'Ao tomar a Oposição Distante em e2 (3 casas até e6: e3, e4, e5), você acompanha o Rei inimigo e converte em oposição direta vencedora!',
            'Finais de Rei e peão se decidem com matemática exata — um único passo errado transforma vitória em empate!'
          ],
          commonMistake: 'Avançar o Rei direto para frente (Rd3??) entregando a oposição ao adversário.',
          fen: '8/8/4k3/8/8/4P3/3K4/8 w - - 0 1',
          side: 'w',
          prompt: 'Se jogar 1. Rd3?? as Pretas empatam com 1... Rd5! Tome a Oposição Distante (3 casas entre os Reis na coluna "e") para vencer por força!',
          solutionUcis: ['d2e2'],
          primaryUci: 'd2e2',
          badArrow: { from: 'd2', to: 'd3' },
          successMsg: 'Precisão cirúrgica! 1. Re2! toma a Oposição Distante — qualquer movimento preto (Re5 ou Rd5) permite Rf3 e a conquista definitiva das casas-chave!',
          hintMsg: 'Coloque seu Rei na coluna "e" com 3 casas entre os Reis (Re2)!'
        },
        {
          id: 'l6-vancura',
          title: 'Defesa de Vancura (Ataque Lateral)',
          conceptTag: 'Final Teórico',
          summary: 'Contra um peão de Torre (a6/h6) em finais de Torres, ficar passivo atrás do peão PERDE! A Defesa de Vancura empata atacando o peão PELA LATERAL na 6ª fileira!',
          keyPoints: [
            'Colocando a Torre em f6, você ataca o peão de a6 pela 6ª fileira e prende o Rei branco na coluna "a".',
            'Se as Brancas tentarem proteger o peão com Tb6, você dá xeques laterais mantendo distância mínima de 3 colunas!',
            'Junto com Lucena e Philidor, a Posição de Vancura completa a tríade obrigatória dos finais de Torres.'
          ],
          commonMistake: 'Ir para a1 atrás do peão (Ta1??), permitindo que o Rei branco escape e vença facilmente.',
          fen: '8/K4k2/P7/8/8/8/1R6/5r2 b - - 0 1',
          side: 'b',
          prompt: 'As Brancas ameaçam Tb7+ para libertar o Rei de a7! Aplique a famosa Defesa de Vancura atacando o peão de a6 pela lateral!',
          solutionUcis: ['f1f6'],
          primaryUci: 'f1f6',
          badArrow: { from: 'f1', to: 'a1' },
          successMsg: 'Técnica de Grande Mestre! 1... Tf6! instala o bloqueio lateral de Vancura — as Brancas nunca conseguem progredir sem perder o peão de a6!',
          hintMsg: 'Suba sua Torre de f1 para a 6ª fileira (Tf6) atacando a6 pela lateral!'
        },
        {
          id: 'l6-shouldering',
          title: 'Ombro a Ombro (Shouldering no Final)',
          conceptTag: 'Finais Avançados',
          summary: '"Shouldering" é a arte de usar seu próprio Rei como barreira física para empurrar o Rei adversário para longe da trajetória do seu peão passado!',
          keyPoints: [
            'Antes de disparar o peão, bloqueie o caminho mais curto do Rei inimigo com o seu Rei.',
            'Aqui 1. a5?? permite 1... Rd7 2. Rb6 Rc8 (empate!); já 1. Rc6! fecha a porta na cara do Rei preto!',
            'Pense sempre na geometria dos Reis: um lance de Rei que custa 2 tempos ao oponente vence o final!'
          ],
          commonMistake: 'Empurrar o peão (a5??) no piloto automático deixando o Rei preto entrar na casa de promoção.',
          fen: '8/8/4k3/2K5/P7/8/8/8 w - - 0 1',
          side: 'w',
          prompt: 'Se jogar 1. a5?? o Rei preto chega em c8 e empata! Dê um "encontrão de ombro" com seu Rei impedindo o Rei preto de cruzar para d7!',
          solutionUcis: ['c5c6'],
          primaryUci: 'c5c6',
          badArrow: { from: 'a4', to: 'a5' },
          successMsg: 'Shouldering magistral! 1. Rc6! corta o Rei preto da casa d7 — agora 1... Re7 2. a5 Rd8 3. Rb7! promove sem resistência!',
          hintMsg: 'Avance o Rei branco para c6 barrando o caminho do Rei preto até d7!'
        },
        {
          id: 'l6-rook-behind-passer',
          title: 'Regra de Tarrasch: Torre Atrás do Peão Passado',
          conceptTag: 'Finais Avançados',
          summary: 'Siegbert Tarrasch imortalizou a regra mais importante dos finais de Torres: "A Torre pertence ATRÁS do peão passado — tanto do seu quanto do adversário!"',
          keyPoints: [
            'Atrás do seu próprio peão passado, a atividade da sua Torre CRESCE a cada casa que o peão avança!',
            'Na frente do peão passado, sua Torre fica sufocada e perde mobilidade a cada lance.',
            'Chegue atrás do peão passado ANTES que a Torre adversária ocupe essa casa (como ...Ta8)!'
          ],
          commonMistake: 'Empurrar o peão antes de ativar a Torre (a6?), deixando o adversário tomar a casa ideal atrás do peão.',
          fen: '1r4k1/5pp1/7p/P7/8/8/5PPP/3R2K1 w - - 0 38',
          side: 'w',
          prompt: 'Seu peão passado está em a5 e as Pretas querem jogar ...Ta8! Aplique a Regra de Tarrasch imediatamente colocando sua Torre na casa ideal!',
          solutionUcis: ['d1a1'],
          primaryUci: 'd1a1',
          successMsg: 'Clássico Tarrasch! 1. Ta1! coloca sua Torre atrás do peão passado — agora cada passo a6-a7-a8 aumenta o poder da Torre branca!',
          hintMsg: 'Leve sua Torre de d1 para a1, exatamente atrás do seu peão passado!'
        },
        {
          id: 'l6-fortress',
          title: 'Fortaleza: Bispo da Cor Errada no Canto',
          conceptTag: 'Defesa Avançada',
          summary: 'Mesmo com 1 Bispo e 1 peão a menos, se o peão for da coluna "a" ou "h" e o Bispo adversário NÃO controlar a casa de promoção, basta estacionar seu Rei no canto!',
          keyPoints: [
            'Aqui a casa de promoção a1 é ESCURA, enquanto o Bispo preto em d5 anda apenas em casas CLARAS!',
            'Assim que seu Rei entrar em a1, nenhuma força do universo consegue expulsá-lo sem dar Rei Afogado (empate)!',
            'Conhecer fortalezas salva dezenas de meios pontos em posições aparentemente perdidas.'
          ],
          commonMistake: 'Ir para o lado errado com o Rei (Rd2??) deixando o Rei preto controlar b2 e promover o peão.',
          fen: '8/8/8/3b4/p7/1k6/8/2K5 w - - 0 60',
          side: 'w',
          prompt: 'Você está com Bispo e peão a menos, mas o Bispo preto é de casas CLARAS e a casa a1 é ESCURA! Corra para a fortaleza invencível do canto!',
          solutionUcis: ['c1b1'],
          primaryUci: 'c1b1',
          badArrow: { from: 'c1', to: 'd2' },
          successMsg: 'Fortaleza impenetrável! 1. Rb1! entra em a1 no próximo lance — o Bispo de casas claras nunca consegue tirar seu Rei de a1! Empate teórico 100%!',
          hintMsg: 'Mova seu Rei para b1 (rumo ao canto seguro a1)!'
        },
        {
          id: 'l6-breakthrough',
          title: 'Cálculo Profundo: Ruptura 3 contra 3',
          conceptTag: 'Cálculo Profundo',
          summary: 'Um dos golpes táticos mais famosos da história dos finais de peões: com 3 peões na 5ª fileira contra 3 na 7ª, um sacrifício duplo de peões força promoção imparável!',
          keyPoints: [
            'O segredo é avançar o peão do MEIO (1. b6!!) forçando uma captura que desestabiliza a barreira inteira.',
            'Se 1... axb6, então 2. c6! bxc6 3. a6! promove; se 1... cxb6, então 2. a6! bxa6 3. c6! promove!',
            'Sempre procure rupturas sacrificando 1 ou 2 peões quando seus peões já passaram da metade do tabuleiro!'
          ],
          commonMistake: 'Jogar lances lentos de Rei permitindo que o Rei preto corra para defender a ala da dama.',
          fen: '6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1',
          side: 'w',
          prompt: 'Cálculo clássico de 3 lances! Os 3 peões brancos estão na 5ª fileira frente a frente com os 3 pretos. Desencadeie a ruptura vencedora!',
          solutionUcis: ['b5b6'],
          primaryUci: 'b5b6',
          successMsg: 'Obra-prima de cálculo!! 1. b6!! quebra tudo: após 1... axb6 2. c6! (ou 1... cxb6 2. a6!) um peão branco promove de forma imparável!',
          hintMsg: 'Sacrifique o peão do meio avançando b5-b6!!'
        },
        {
          id: 'l6-bishop-domination',
          title: 'Dominação Absoluta: Bispo Paralisando Cavalo',
          conceptTag: 'Finais Avançados',
          summary: 'Um Bispo colocado a exatamente 2 casas de distância em linha reta de um Cavalo na borda retira TODAS as 4 casas de salto do Cavalo simultaneamente!',
          keyPoints: [
            'Observe o Cavalo preto em h5: seus únicos 4 saltos são f6, g7, f4 e g3 — e o Bispo em e5 controla TODOS OS 4!',
            'Um Cavalo dominado na lateral vale praticamente ZERO enquanto seu Rei e peões marcham à vontade.',
            'Essa geometria (Bispo a 2 casas em linha reta do Cavalo) decide inúmeros finais técnicos de Grande Mestre!'
          ],
          commonMistake: 'Deixar o Cavalo inimigo saltar livremente de volta para o centro do tabuleiro.',
          fen: '6k1/8/8/7n/8/2B5/5PPP/6K1 w - - 0 40',
          side: 'w',
          prompt: 'O Cavalo preto em h5 quer escapar para f4 ou f6! Coloque seu Bispo na casa geométrica mágica que tira TODAS as 4 casas legais do Cavalo!',
          solutionUcis: ['c3e5'],
          primaryUci: 'c3e5',
          successMsg: 'Geometria de Grande Mestre! Be5! paralisa completamente o Cavalo em h5 — f6, g7, f4 e g3 estão todas controladas pelo seu Bispo!',
          hintMsg: 'Coloque o Bispo exatamente na casa e5 (a 2 casas de distância na mesma fileira do Cavalo em h5)!'
        },
        {
          id: 'l6-underpromotion',
          title: 'Subpromoção Brilhante para Cavalo (=C+!)',
          conceptTag: 'Cálculo Profundo',
          summary: 'Nem sempre promover para Dama é o melhor lance! Quando o adversário ameaça mate ou afogamento, promover para CAVALO dando Xeque e Garfo vence na hora!',
          keyPoints: [
            'Aqui, se você promover no automático para Dama (1. e8=D??), as Pretas dão mate imediato com 1... Tb1+ 2. De1 Txe1#!',
            'Subpromovendo para Cavalo (1. e8=C+!!), você dá XEQUE no Rei em g7 e aplica GARFO na Dama em c7 ao mesmo tempo!',
            'Em posições críticas de promoção, SEMPRE verifique se =C dá um xeque ou garfo decisivo!'
          ],
          commonMistake: 'Clicar em Dama no piloto automático (e8=D??) e levar mate imediato em b1!',
          fen: '8/2q1P1k1/8/8/R7/8/1r3PPP/6K1 w - - 0 40',
          side: 'w',
          prompt: 'ATENÇÃO: 1. e8=D?? leva 1... Tb1+ 2. De1 Txe1# MATE! Faça a subpromoção brilhante que dá Xeque no Rei e ganha a Dama preta no garfo!',
          solutionUcis: ['e7e8n'],
          primaryUci: 'e7e8n',
          successMsg: 'SUBPROMOÇÃO GENIAL!! 1. e8=C+!! dá xeque no Rei em g7 e garfa a Dama em c7 — você evita o mate e fica com uma peça inteira e 3 peões a mais!',
          hintMsg: 'Avance o peão de e7 para e8 e, no menu de promoção, escolha CAVALO (e8=C+!)!'
        }
      ]
    }
  ];
})(window);
