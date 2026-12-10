# Deploy no Cloudflare (arquivopessoal.de) + Resend

Este guia coloca no ar a versão multi-usuário em `https://arquivopessoal.de/<usuario>` usando Cloudflare Workers, D1, R2 e Resend, mantendo o frontend 100% compatível com o GitHub Pages.

## 1. Login no Wrangler
No terminal, dentro da pasta do projeto:
```bash
npx wrangler login
```

## 2. Criar banco D1 e bucket R2
```bash
npx wrangler d1 create arquivopessoal-db
npx wrangler r2 bucket create arquivopessoal-media
```
Copie o `database_id` retornado pelo comando `d1 create` e cole em `wrangler.toml` no lugar de `PREENCHER_COM_SEU_DATABASE_ID`.

## 3. Aplicar as tabelas no D1
```bash
npx wrangler d1 execute arquivopessoal-db --remote --file=schema.sql
```

## 4. Configurar segredos (Resend e sessão)
Gere uma senha longa aleatória para `SESSION_SECRET` (ex.: `openssl rand -hex 32`) e informe sua chave do Resend:
```bash
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put SESSION_SECRET
```
*(No painel do Resend, certifique-se de que o domínio `arquivopessoal.de` está verificado para enviar a partir de `acesso@arquivopessoal.de`.)*

## 5. Migrar suas memórias atuais para `/joaofaissal`
```bash
node scripts/migrate-to-cloudflare.mjs joaofaissal SEU_EMAIL_AQUI --upload
npx wrangler d1 execute arquivopessoal-db --remote --file=seed-joaofaissal.sql
```

## 6. Publicar e ligar ao domínio `arquivopessoal.de`
```bash
npx wrangler deploy
```
No painel da Cloudflare:
1. Vá em **Workers & Pages > arquivopessoal > Settings > Domains & Routes**.
2. Clique em **Add > Custom domain** e adicione `arquivopessoal.de` (e opcionalmente `www.arquivopessoal.de`).

Pronto!
- `https://arquivopessoal.de/` abrirá a página para criar novos arquivos pessoais.
- `https://arquivopessoal.de/joaofaissal` abrirá o seu arquivo.
- `https://arquivopessoal.de/joaofaissal/editor` abrirá o gerenciador com código de 6 dígitos enviado via Resend.
