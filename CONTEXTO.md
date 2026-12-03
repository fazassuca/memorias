# Contexto do Projeto: Arquivo Pessoal (Diário Biográfico)

## Visão Geral
Site estático pessoal hospedado no GitHub Pages (`fazassuca/memorias`), construído em HTML, CSS e JavaScript puro (sem frameworks ou build steps).

## Identidade Visual
- Estilo: minimalista / editorial.
- Tipografia: `Instrument Serif` (títulos e citações) + `Manrope` (texto corrido e interface).
- Temas: Modo Claro (`#FAF9F6`) e Modo Escuro (`#141413`), alternável na barra superior.

## Estrutura dos Arquivos
- `index.html`: Meta tags Open Graph/Twitter usando foto do acervo, 6 views em página única (`reader`, `timeline`, `map`, `references`, `about`, `create`) + drawer lateral de filtros.
- `style.css`: Layout responsivo, tela dividida no leitor, timeline horizontal com atalhos de ano, mapa em escala de cinza com pinos coloridos por década e legenda, seção/view de indicações, tela "Crie o seu" e modo escuro.
- `script.js`:
  - Modo aleatório sem repetição (Fisher-Yates).
  - Slideshow de imagens com setas, dots e atalhos de teclado.
  - Filtros clicáveis por Ano, Lugar e Tag (abrem drawer lateral).
  - Timeline horizontal agrupada por ano com botões de atalho por ano e uso de `capa` (fallback `imagens[0]`).
  - Mapa interativo com Leaflet + OpenStreetMap (`coords: [lat, lng]`), clusterização por proximidade e cores por década.
  - Exibição de referências ("Essa memória indica:") e página "Indicações" apontando para as memórias.
  - Formulário "Crie o seu" preparado para integração futura com backend (`arquivopessoal.de/<slug>`).
  - Formatação de texto simples no corpo (`**negrito**`, `*itálico*`, `> citação`).
- `memorias.json`: Base de dados das memórias (`titulo`, `ano`, `lugar`, `coords`, `tags`, `imagens`, `texto`; campos opcionais: `capa`, `indicacoes`).
- `editor.html`: CMS estático protegido por GitHub Fine-grained Token. Salva direto no `memorias.json` via API do GitHub, faz upload/compressão de fotos para `imagens/` (máx. 40 fotos por memória, verificação de duplicatas na memória e no repositório GitHub), preview visual com remoção (`✕`) e seleção de capa na timeline, campos de indicações (`Nome` e `Autor / Artista`), busca coordenadas via Nominatim, exibe tags já usadas como botões clicáveis e tem barra de formatação.

## Regras para alterações
- Responder sempre em português (pt-BR).
- Manter o projeto 100% estático (HTML/CSS/JS puro), sem exigir Node/npm para rodar.
- Nunca quebrar a compatibilidade com a estrutura atual do `memorias.json`.
- Manter localmente na pasta `_versoes/` (ignorada no `.gitignore`) as 2 versões anteriores mais recentes de `index.html`, `style.css`, `script.js` e `editor.html` antes de cada nova implementação.
