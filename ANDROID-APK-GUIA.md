# Como gerar e atualizar seu app Android (.apk) sem instalar nada no PC

Seu projeto agora está estruturado para gerar um **`.apk` 100% offline** automaticamente pelo **GitHub Actions** (gratuito) e receber avisos de atualização com **1 toque dentro do próprio app**.

---

## Etapa 1 — Subir o projeto para o GitHub (1ª vez)

1. Crie uma conta (ou entre) no [GitHub](https://github.com).
2. Crie um repositório novo chamado `xadrez-estudo`.
   - **Dica:** para o botão **"Atualizar agora"** dentro do app consultar o GitHub sem precisar de senha/token, deixe o repositório como **Público** (ele contém apenas o código HTML/CSS/JS do seu app pessoal; nenhuma senha nem chave privada vai para o repositório).
3. Envie todos os arquivos da pasta `xadrez-estudo` para esse repositório (pode usar o **GitHub Desktop** ou clicar em **Add file -> Upload files** no site do GitHub).

---

## Etapa 2 — Gerar sua chave de assinatura fixa (1ª vez, leva 1 minuto)

Esse passo garante que todas as futuras atualizações instalem **por cima** no seu Android **mantendo 100% dos seus dados salvos** (conta do Chess.com, progresso das aberturas, curso, puzzles e cache):

1. No seu repositório do GitHub, abra a aba **Actions**.
2. No menu à esquerda, clique em **Gerar Chave de Assinatura (1a vez)** -> **Run workflow**.
3. Quando concluir (~20 segundos), clique na execução e baixe o arquivo **chave-assinatura-android-GUARDE-E-APAGUE** em *Artifacts*.
4. Abra `ANDROID_KEYSTORE_BASE64.txt` e copie todo o conteúdo.
5. No repositório, vá em **Settings -> Secrets and variables -> Actions -> New repository secret**:
   - **Name:** `ANDROID_KEYSTORE_BASE64`
   - **Secret:** cole o texto copiado e clique em **Add secret**.
6. *(Opcional)* Apague o artifact daquela execução no GitHub após salvar o Secret.

---

## Etapa 3 — Gerar e instalar o primeiro `.apk`

1. Ainda na aba **Actions**, clique em **Compilar e Publicar APK Android** -> **Run workflow** (ou ele já roda sozinho assim que você enviar arquivos para `main`).
2. Em ~90 segundos, o `.apk` pronto aparecerá na página **Releases** do seu repositório (`estudo-xadrez-v1.0.0-b....apk`).
3. Abra a página **Releases** no celular Android, baixe o `.apk` e toque para instalar (se o Android pedir, autorize *"Instalar apps desconhecidos"* para o navegador).

---

## Como funcionam as atualizações depois disso

1. Sempre que fizermos melhorias no projeto aqui no PC, basta enviar os arquivos atualizados para o seu repositório no GitHub.
2. O **GitHub Actions** compila automaticamente uma nova versão (`v1.0.0-b...`) em ~90 segundos e publica em **Releases**.
3. Na próxima vez que você abrir o app no celular (com internet), aparecerá uma faixa no topo:
   - **`Nova versão disponível`** -> toque em **`Atualizar agora`**.
4. O próprio app baixa o novo `.apk` e abre o instalador do Android para atualizar **por cima**, mantendo todos os seus dados salvos!
5. Você também pode checar manualmente a qualquer momento em **Configurações -> App Android e Atualizações -> Verificar atualizações**.
