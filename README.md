# Spotify Video Lyrics

Legendas sincronizadas sobre os videoclipes do Spotify Desktop, usando letras do [LRCLIB](https://lrclib.net/), e tradução abaixo de cada verso na tela de letras do Spotify.

**Para instalar sem compilar:** use o pacote pronto. **Para modificar a extensão:** use o código-fonte.

## Dependências

| Dependência | Pacote pronto | Código-fonte |
| --- | --- | --- |
| Spotify Desktop (reprodução de videoclipes necessária apenas para legendas sobre vídeos) | Obrigatório | Obrigatório |
| [Spicetify](https://spicetify.app/docs/getting-started) instalado e configurado | Obrigatório | Obrigatório |
| Internet para consultar o LRCLIB | Obrigatória | Obrigatória |
| [Node.js LTS e npm](https://nodejs.org/en/download) | Opcional | Obrigatórios |
| Git | Dispensável | Para clonar o repositório |

A extensão roda dentro do Spotify Desktop. Não funciona no Spotify Web nem no aplicativo para celular. Para legendas sobre vídeos, a letra precisa ter timestamps no LRCLIB. A tradução na tela de letras usa os versos exibidos pelo próprio Spotify, inclusive em músicas sem videoclipe e letras sem sincronização; ela não depende do LRCLIB.

## Preparar o Spicetify

Se o Spicetify já funciona no seu Spotify, avance para a instalação da extensão. Caso contrário, abra o Spotify e faça login antes de configurar o Spicetify.

1. Instale o Spicetify com o comando do seu sistema, conforme o [guia oficial](https://spicetify.app/docs/getting-started).

   **Linux e macOS:**

   ```bash
   curl -fsSL https://raw.githubusercontent.com/spicetify/cli/main/install.sh | sh
   ```

   **Windows — PowerShell:**

   ```powershell
   winget install Spicetify.Spicetify
   ```

2. Abra um novo terminal e confira a instalação:

   ```text
   spicetify --version
   ```

3. Faça o backup inicial e aplique o Spicetify:

   ```text
   spicetify backup apply
   ```

No Linux, permissões e caminhos dependem da instalação do Spotify. Para APT, Flatpak, Arch ou Snap, siga a seção correspondente do [guia oficial](https://spicetify.app/docs/getting-started#linux-specific-setup). O pacote Snap não permite a modificação necessária.

## Instalar o pacote pronto

O arquivo `spotify-video-lyrics-0.3.0.tar.gz` contém a extensão compilada, este README e o instalador opcional. O arquivo `.tgz` tem o mesmo conteúdo e formato. Você precisa do Spotify e do Spicetify; Node.js e npm não são necessários para a instalação manual.

1. Extraia o pacote com um descompactador ou pelo terminal, na pasta onde salvou o arquivo:

   ```text
   tar -xzf spotify-video-lyrics-0.3.0.tar.gz
   cd package
   ```

2. Copie `dist/video-lyrics.js` para a pasta `Extensions` do Spicetify.

   **Linux e macOS — Bash/Zsh:**

   ```bash
   spicetify_userdata="$(spicetify path userdata)"
   mkdir -p "$spicetify_userdata/Extensions"
   cp dist/video-lyrics.js "$spicetify_userdata/Extensions/video-lyrics.js"
   ```

   **Windows — PowerShell:**

   ```powershell
   $spicetifyUserdata = (spicetify path userdata).Trim()
   $extensionsPath = Join-Path $spicetifyUserdata 'Extensions'
   New-Item -ItemType Directory -Force -Path $extensionsPath | Out-Null
   Copy-Item .\dist\video-lyrics.js (Join-Path $extensionsPath 'video-lyrics.js') -Force
   ```

3. Registre e aplique a extensão:

   ```text
   spicetify config extensions video-lyrics.js
   spicetify apply
   ```

4. Abra o Spotify e reproduza um videoclipe. Mova o mouse sobre o vídeo para encontrar os botões **CC** e **⚙**.

Se você já tem Node.js, pode substituir os passos 2 e 3 por estes comandos, dentro da pasta `package`:

```text
node install.mjs
spicetify apply
```

Não é necessário executar `npm install` no pacote pronto. O registro de extensões segue o [procedimento oficial do Spicetify](https://spicetify.app/docs/customization/extensions).

## Instalar pelo código-fonte

Use Node.js LTS com npm. O build foi validado com Node.js 26.13.1. As ferramentas de desenvolvimento são instaladas pelo `npm ci`; não é preciso instalar TypeScript ou esbuild globalmente.

1. Confira as ferramentas:

   ```text
   node --version
   npm --version
   git --version
   spicetify --version
   ```

2. Clone e entre no repositório:

   ```text
   git clone https://github.com/spyker5/spotify-video-lyrics.git
   cd spotify-video-lyrics
   ```

3. Instale as dependências de desenvolvimento:

   ```text
   npm ci
   ```

4. Compile, instale e aplique a extensão:

   ```text
   npm run deploy
   ```

5. Abra um videoclipe no Spotify e confira os botões **CC** e **⚙** sobre o vídeo.

O comando `deploy` verifica os tipos, gera `dist/video-lyrics.js`, copia o arquivo para o Spicetify e executa `spicetify apply`.

## Usar as legendas

| Controle | Função |
| --- | --- |
| **CC** | Ativa ou desativa as legendas. |
| **⚙ → Visual** | Ajusta tamanho, cor, opacidade do fundo e posição vertical. |
| **⚙ → Sync** | Adianta ou atrasa a legenda em passos de 0,1 ou 1 segundo. O ajuste fica salvo por videoclipe. |
| **⚙ → Letras** | Mostra as versões encontradas no LRCLIB e permite selecionar uma delas. A escolha fica salva por videoclipe. |
| **⚙ → Tradução** | Ativa a tradução abaixo do verso original, em fonte menor, e escolhe o idioma de destino. |
| **Buscar novamente** | Refaz a consulta ao LRCLIB, ignorando o cache. |

Vídeos com introduções ou cortes diferentes da gravação de áudio podem precisar de um ajuste em **Sync**. Em **Letras**, use **Seleção automática** para desfazer uma escolha manual.

### Tradução sincronizada

Em **⚙ → Tradução**, marque **Mostrar tradução abaixo da letra** e escolha **Português** ou outro idioma em **Traduzir para**. A preferência fica salva entre sessões. O idioma de origem é detectado automaticamente: letras em inglês, espanhol ou alemão, por exemplo, podem ser traduzidas para português.

A tradução aparece abaixo do verso original, com 72% do tamanho da fonte, acompanhando os mesmos timestamps e ajustes de sincronização. Ela é preparada em segundo plano, por grupos de versos; pode demorar alguns segundos para aparecer. Versos repetidos e traduções já consultadas são reaproveitados durante a sessão. Trocar a música, a versão da letra ou o idioma cancela a tradução anterior.

O recurso vem desativado. Quando ativado, envia o texto da letra ao Google Translate usando um endpoint público **não oficial**, sem chave de API. O serviço pode limitar consultas ou mudar sem aviso. Se houver falha, a letra original continua disponível e a aba **Tradução** oferece **Tentar tradução novamente**. Nenhum áudio é enviado.

### Tradução na tela de letras (músicas sem clipe)

1. Reproduza uma música e abra a tela **Letras** do Spotify pelo ícone de microfone.
2. Na barra acima dos versos, escolha o idioma em **Traduzir para**.
3. Clique em **Ativar tradução**. A tradução aparece em fonte menor abaixo de cada verso, com a cor herdada da linha original. O destaque, a rolagem e o clique nos versos continuam sob controle do Spotify.

O botão muda para **Desativar tradução** enquanto o recurso está ativo. A ativação e o idioma ficam salvos e são compartilhados com a tradução dos videoclipes. A barra informa o progresso e oferece **Tentar novamente** em caso de falha. Se o Spotify não exibir a letra, não há versos para traduzir. Mudanças na interface do Spotify podem exigir atualização dos seletores da extensão.

## Atualizar

**Pacote pronto:** extraia a nova versão e repita a cópia, o registro e o `spicetify apply` descritos na instalação manual.

**Código-fonte:** com suas alterações locais já salvas em commits, execute na pasta do repositório:

```text
git pull --ff-only
npm ci
npm run deploy
```

## Gerar um pacote para compartilhar

Na pasta do código-fonte, depois de instalar as dependências:

```text
npm run package
```

O comando verifica os tipos, compila a extensão e gera `dist/spotify-video-lyrics-0.3.0.tgz`. O nome acompanha a versão em `package.json`. Para distribuir com a extensão `.tar.gz`, copie o arquivo `.tgz` com esse novo nome; ambos usam o mesmo formato tar com gzip.

O pacote inclui `dist/video-lyrics.js`, `install.mjs`, `package.json` e `README.md`. Ele não inclui `node_modules` nem exige compilação na máquina de quem instala. Os comandos de desenvolvimento, como `deploy` e `package`, devem ser executados no repositório com o código-fonte.

## Comandos de desenvolvimento

| Comando | Resultado |
| --- | --- |
| `npm test` | Executa os testes locais de letras, tradução e exibição das legendas. |
| `npm run test:browser` | Valida os controles e a tradução da tela de letras em uma reprodução local da interface, com respostas de tradução simuladas. Requer Chromium no PATH ou `CHROMIUM_EXECUTABLE` apontando para o executável. |
| `npm run typecheck` | Verifica os tipos TypeScript. |
| `npm run build` | Gera `dist/video-lyrics.js`. |
| `npm run dev` | Recompila ao salvar arquivos; depois, instale e aplique a nova compilação. |
| `npm run install:local` | Copia o build existente e registra a extensão; finalize com `spicetify apply`. |

## Resolver problemas

| Local / sintoma | Causa possível | O que fazer |
| --- | --- | --- |
| Terminal: `spicetify` não encontrado | Instalação ausente ou comando fora do PATH. | Instale pelo guia oficial e abra um novo terminal. |
| Terminal: `dist/video-lyrics.js` não encontrado | Build ausente ou terminal na pasta errada. | No código-fonte, execute `npm run build`. No pacote pronto, entre na pasta `package` extraída. |
| Spotify: botões **CC** e **⚙** não aparecem | Extensão ainda não aplicada ou vídeo fora do player esperado. | Execute `spicetify apply`, reabra o Spotify e entre em um videoclipe. Mudanças na interface do Spotify podem exigir uma atualização da extensão. |
| Spotify: nenhuma legenda | Falta de letra sincronizada, erro de consulta ou versão inadequada. | Abra **⚙ → Letras → Buscar novamente**, confira o status e escolha uma versão disponível. |
| Spotify: legenda fora do tempo | O vídeo tem introdução ou edição diferente do áudio. | Ajuste **⚙ → Sync** ou selecione outra versão em **Letras**. |

Se o Spicetify deixar de funcionar após uma atualização do Spotify, consulte o [guia oficial](https://spicetify.app/docs/getting-started) para atualizar e reaplicar o Spicetify antes de reinstalar a extensão.

## Desativar a extensão

Execute o procedimento de [remoção de extensões do Spicetify](https://spicetify.app/docs/customization/extensions#removing-extensions):

```text
spicetify config extensions video-lyrics.js-
spicetify apply
```

O `-` no final de `video-lyrics.js-` remove o registro da extensão.
