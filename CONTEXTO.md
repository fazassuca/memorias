# Contexto do Projeto: Arquivo Pessoal (Diário Biográfico)

## Visão Geral
Site pessoal minimalista construído em HTML, CSS e JavaScript puro (sem frameworks ou build steps), funcionando tanto no GitHub Pages (`fazassuca/memorias`) quanto em modo multi-usuário (`arquivopessoal.de/<usuario>`) via Cloudflare Workers + D1 + R2 + Resend.

## Identidade Visual
- Estilo: minimalista / editorial.
- Tipografia: `Instrument Serif` (títulos e citações) + `Manrope` (texto corrido e interface).
- Temas: Modo Claro (`#FAF9F6`) e Modo Escuro (`#141413`), alternável na barra superior e no menu mobile.

## Estrutura dos Arquivos
- `index.html`: Meta tags Open Graph/Twitter, 7 views (`reader`, `timeline`, `cloud`, `map`, `references`, `about`, `create`), tela privada com topo "Arquivo Pessoal" e paralaxe (`private-screen`), botão flutuante do Editor (`editor-fab`), menu mobile em tela cheia, painel de acessibilidade, modais de Doação (Pix + PicPay) e Termos de Uso, e aviso discreto de privacidade/cookies.
- `style.css`: Layout responsivo, leitor em tela dividida, timeline com régua deslizante de décadas, Nuvem em múltiplas profundidades com paralaxe, mapa com pinos coloridos por década, mosaico de indicações em ordem alfabética, landing page `Sobre` com vitrine visual (`demo-*.svg`), tela privada com paralaxe e controles de acessibilidade.
- `script.js`:
  - Modo aleatório sem repetição (Fisher-Yates).
  - Slideshow com setas, dots, teclado e swipe por toque no mobile.
  - Filtros clicáveis por Ano, Lugar e Tag (drawer lateral).
  - Timeline horizontal com régua deslizante e salto rápido por década (usando `capa` ou `imagens[0]`).
  - Nuvem flutuante com paralaxe no mouse/toque e tamanhos/profundidades distintas.
  - Mapa interativo (Leaflet + OpenStreetMap), clusterização por proximidade, cores por década (preto para clusters multi-década) e legenda.
  - Exibição de referências ("Essa memória indica:") e mosaico alfabético em `Indicações`.
  - Suporte dual-mode (GitHub Pages estático com `config.json`/`memorias.json` + Cloudflare Workers `/api/...`).
- `editor.html`: Gerenciador com autenticação por GitHub Token (modo estático) ou código OTP por e-mail via Resend (modo Cloudflare), toggle Público/Privado, preview visual com remoção (`✕`) e escolha de capa, limite de 40 fotos por memória, compressão automática, deduplicação no repositório e campos de indicações (`Nome` e `Autor / Artista`).
- `memorias.json` e `config.json`: Base estática das memórias e visibilidade (`privado: false`).
- `pix-qr.svg`, `private-bg.svg`, `demo-*.svg`: Assets SVG do QR Code Pix, fundo desfocado da tela privada e ilustrações da landing page `Sobre`.
- `worker/index.js`, `wrangler.toml`, `schema.sql`, `.assetsignore`, `scripts/migrate-to-cloudflare.mjs`, `CLOUDFLARE_SETUP.md`: Infraestrutura multi-usuário para `arquivopessoal.de/<slug>` em Cloudflare Workers + D1 + R2 + Resend.

## Regras para alterações
- Responder sempre em português (pt-BR).
- Manter o frontend 100% estático (HTML/CSS/JS puro), sem exigir build steps para rodar.
- Nunca quebrar a compatibilidade com a estrutura atual do `memorias.json`.
- Sempre atualizar a landing page `Sobre` (`view-about` no `index.html`) quando novas funções forem adicionadas ao site.
- Manter localmente na pasta `_versoes/` (ignorada no `.gitignore`) as 2 versões anteriores mais recentes de `index.html`, `style.css`, `script.js` e `editor.html` antes de cada nova implementação.
