# Estudo de Xadrez — Aberturas, Setas e Análise (Local)

Aplicação web completa para estudo pessoal de xadrez no navegador, inspirada na experiência visual e interativa do **Chess.com**. Funciona 100% localmente, sem backend e sem etapas de build.

## Como executar

### Opção 1 — Direto no navegador (mais simples)
1. Abra a pasta `xadrez-estudo`.
2. Dê um **duplo clique** no arquivo `index.html` (ou arraste-o para o Chrome, Edge ou Firefox).

> **Observação:** Na abertura, o navegador carrega `chess.js`, `chessboard.js` e `jQuery` via CDN e consulta a API pública do Chess.com para o perfil `miguelmendessi` (ou qualquer conta escolhida no painel de **Perfil**). As peças do tabuleiro são vetoriais (`.svg`) armazenadas localmente em `img/chesspieces/`.

### Opção 2 — Servidor estático local (opcional)
Se preferir servir via HTTP local (por exemplo, com extensão **Live Server** do VS Code, Python ou Node):

- **VS Code:** clique com o botão direito em `index.html` → *Open with Live Server*
- **Python:** `python -m http.server 8000` e acesse `http://localhost:8000`
- **Node:** `npx serve .`

## Recursos incluídos

- **Perfil, Elo e Histórico do Chess.com (`miguelmendessi` — trocável na interface):**
  - Consulta as APIs públicas `api.chess.com/pub/player/<username>`, `/stats` e `/games/archives`.
  - No painel **Perfil**, basta digitar qualquer username do Chess.com e clicar em **Atualizar conta** para trocar automaticamente o perfil, Elo, últimos 25 jogos e análises.
  - Botão **↻ Atualizar** no cabeçalho e na aba **Partidas** para recarregar avatar, Elo (Rápidas, Blitz, Bullet, Diário e Táticas) e suas últimas 25 partidas padrão em 1 clique.
  - Em caso de falha de rede/CORS, exibe de forma elegante apenas o link do perfil e permite colar qualquer PGN manualmente (ou testar com a partida exemplo).
- **Treinadores por Elo & IAs de Campeões Mundiais (`js/bots-data.js` + `js/engine.js`):**
  - 5 Treinadores calibrados por Elo (**400, 800, 1200, 1600 e 2000 Elo**) + 7 IAs lendárias com estilos posicionais próprios (**Magnus Carlsen 2830, Garry Kasparov 2812, Bobby Fischer 2785, Mikhail Tal 2700, Anatoly Karpov 2780, Hikaru Nakamura 2800 e Computador Força Máxima**).
  - Motor reescrito com **Busca Alfa-Beta Profundidade 3 + Quiescence Search completa (5 plies extras de capturas)**, ordenação MVV-LVA, par de bispos, segurança do rei e peões passados — eliminando erros de efeito horizonte (como entregar Dama/peças em capturas desprotegidas).
  - Classificação completa em tempo real e na revisão: **💎 Brilhante (`!!`)**, **🤖 Lance de Computador**, **⭐ Melhor Jogada (Dourado)**, **🔵 Jogada Ótima (Azul)**, **🟢 Aceitável (Verde)**, **❓ Imprecisão**, **⚠️ Erro** e **❌ Erro Grave**.
  - Ao selecionar qualquer abertura (como **Caro-Kann**, Siciliana ou Francesa), sua cor muda automaticamente para a cor da abertura (ex.: Pretas na Caro-Kann, Brancas na Italiana/Londres).
- **16 Aberturas Reais da Elite Mundial & Modo Aprender (estilo Chessreps):**
  - Inclui as 16 aberturas mais relevantes em Campeonatos Mundiais e bancos Masters: Caro-Kann, Siciliana (Najdorf, Sveshnikov, Dragão, Alapin), Gambito da Dama (Ortodoxa, Tartakower, Eslava, Aceito), Ruy Lopez (Morphy, Berlim, Aberta, Trocas), Italiana, Catalã, Nimzoíndia, Petrov, Grünfeld, Índia do Rei, Sistema de Londres, Francesa (incluindo Gukesh vs Ding 2024), Inglesa, Escandinava, Pirc e Gambito do Rei.
  - **Modo Aprender / Praticar estilo Chessreps:** tela limpa com barra de progresso, balão explicativo simples mostrando **o porquê** de cada movimento e a jogada recomendada, seletor de variações de Campeonatos Mundiais (`#1`, `#2`, `#3`...), botão **💡 Dica** e modo **Praticar (Memória)**.
  - **Base de Estudo Real:** frequência em partidas Masters, barra de resultados Brancas/Empate/Pretas, partidas reais de Campeonatos Mundiais e planos estratégicos.
  - **Cores das setas e classificações:** **Dourado** (Melhor jogada), **Azul** (Jogada ótima), **Verde** (Aceitável), **Turquesa `!!`** (Jogada Brilhante — detectada automaticamente por sacrifícios táticos reais nos replays e ao vivo) e **Vermelho** (Erro jogado na revisão).
  - Controles de **Pausar / Retomar**, **Avançar +1 lance**, **Velocidade (Lenta / Normal / Rápida)** e **Treino livre**.
- **Revisão Completa de Partidas (Game Review):**
  - Revise qualquer partida do seu histórico do Chess.com, qualquer PGN colado ou a própria partida que acabou de jogar no tabuleiro (**🔍 Revisar esta**).
  - **Barra de Avaliação vertical** ao lado do tabuleiro e **Gráfico de Vantagem SVG clicável**.
  - **Ponto de Virada:** identifica exatamente em qual lance você começou a perder e permite saltar direto para a comparação visual no tabuleiro (**seta vermelha** = lance jogado vs **seta verde** = melhor lance / lance da sua abertura).
  - **Detector de Xeque-Mate Perdido:** identifica oportunidades forçadas de **Mate em 1, Mate em 2 e Mate em 3** que escaparam, com a sequência completa.
  - **Diagnóstico por Fase e Dicas Personalizadas:** calcula precisão (%) separada para **Início de Jogo (Abertura)**, **Meio-Jogo** e **Final de Jogo**, indica qual fase priorizar, compara com sua abertura (com opção de selecionar manualmente a abertura de referência) e gera dicas práticas em português.

## Estrutura de arquivos

```text
xadrez-estudo/
├── index.html             # Interface em português-brasileiro (Aberturas, Partidas e Revisão)
├── README.md              # Instruções de uso e personalização
├── css/
│   └── styles.css         # Tema escuro estilo Chess.com + Barra/Gráfico de avaliação + responsivo
├── img/
│   └── chesspieces/       # 12 peças vetoriais locais (wP..bK em SVG)
└── js/
    ├── openings-data.js   # Dados das 12 aberturas (PGN, UCI, comentários e variantes)
    ├── engine.js          # Motor de teoria, heurística alfa-beta e detector de mate (1-3 lances)
    ├── review.js          # Revisão de partidas, parser PGN, ponto de virada, fases e dicas
    ├── arrows.js          # Renderização das setas SVG (melhor, alternativa, aceitável e erro)
    ├── profile.js         # Sincronização do perfil, Elo e partidas recentes do Chess.com
    └── app.js             # Controlador principal do tabuleiro, demo pausável e revisão
```

## Como adicionar ou editar aberturas

Edite apenas o arquivo `js/openings-data.js`, adicionando um novo objeto ao array `window.OPENINGS_DATA` seguindo o mesmo formato (`id`, `name`, `shortName`, `eco`, `side`, `pgn`, `uci`, `steps` e `variations`) — sem precisar alterar a lógica da interface.
