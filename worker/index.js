const MAX_FOTOS_MEMORIA = 40;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 45 * 1000;
const SESSION_TTL_SEC = 60 * 60 * 24 * 30; // 30 dias
const SESSION_COOKIE = "ap_session";

const RESERVED_SLUGS = new Set([
  "api",
  "media",
  "editor",
  "login",
  "admin",
  "assets",
  "imagens",
  "config",
  "sobre",
  "about",
  "robots.txt",
  "sitemap.xml",
  "favicon.ico",
  "index.html",
  "editor.html",
  "style.css",
  "script.js",
  "memorias.json",
  "config.json",
  "private-bg.svg"
]);

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function normalizeSlug(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]/g, "");
}

function isValidSlug(slug) {
  return (
    slug.length >= 3 &&
    slug.length <= 32 &&
    /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(slug) &&
    !RESERVED_SLUGS.has(slug)
  );
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function base64UrlEncode(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function base64ToUint8Array(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function signSessionToken(payload, secret) {
  const dataB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(dataB64));
  return `${dataB64}.${base64UrlEncode(sig)}`;
}

async function verifySessionToken(token, secret) {
  if (!token || !secret || !token.includes(".")) return null;
  const [dataB64, sigB64] = token.split(".");
  if (!dataB64 || !sigB64) return null;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const ok = await crypto.subtle.verify(
    "HMAC",
    key,
    base64UrlDecode(sigB64),
    new TextEncoder().encode(dataB64)
  );
  if (!ok) return null;

  const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(dataB64)));
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

function parseCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function buildSessionCookie(token, isHttps) {
  const flags = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${SESSION_TTL_SEC}`
  ];
  if (isHttps) flags.push("Secure");
  return flags.join("; ");
}

function clearSessionCookie(isHttps) {
  const flags = [
    `${SESSION_COOKIE}=`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    "Max-Age=0"
  ];
  if (isHttps) flags.push("Secure");
  return flags.join("; ");
}

async function getAuthenticatedSession(request, env, expectedSlug = "") {
  const token = parseCookie(request, SESSION_COOKIE);
  if (!token || !env.SESSION_SECRET) return null;
  const session = await verifySessionToken(token, env.SESSION_SECRET);
  if (!session) return null;
  if (expectedSlug && session.slug !== expectedSlug) return null;
  return session;
}

function generateNumericCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

async function ensurePendingSignupsTable(db) {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS pending_signups (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL, email TEXT NOT NULL, code_hash TEXT NOT NULL, salt TEXT NOT NULL, terms_accepted_at TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);"
  );
}

async function ensurePageViewsTable(db) {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS page_views (id INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT NOT NULL, item_key TEXT, created_at INTEGER NOT NULL);"
  );
}

async function recordPageView(db, scope, itemKey = "") {
  try {
    await ensurePageViewsTable(db);
    await db
      .prepare("INSERT INTO page_views (scope, item_key, created_at) VALUES (?, ?, ?)")
      .bind(scope, itemKey, Date.now())
      .run();
  } catch {}
}

async function verifyTurnstileToken(token, env, request) {
  if (!env.TURNSTILE_SECRET_KEY) {
    // Enquanto o segredo não estiver configurado no painel, evita travar o site em produção
    return { ok: true, skipped: true };
  }
  if (!token) {
    return { ok: false, message: "Confirme a verificação de segurança (Turnstile) antes de continuar." };
  }

  const formData = new FormData();
  formData.append("secret", env.TURNSTILE_SECRET_KEY);
  formData.append("response", token);
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) formData.append("remoteip", ip);

  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: formData
  });
  const outcome = await res.json().catch(() => ({}));
  if (!outcome.success) {
    return { ok: false, message: "Falha na verificação de segurança. Recarregue a página e tente novamente." };
  }
  return { ok: true };
}

async function sendGenericEmail(env, toEmail, subject, text, html) {
  if (!env.RESEND_API_KEY) return;
  const from = env.FROM_EMAIL || "Arquivo Pessoal <acesso@arquivopessoal.de>";
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ from, to: [toEmail], subject, text, html })
  }).catch(() => {});
}

async function notifyAdminNewUser(env, slug, userEmail) {
  const adminEmail = env.ADMIN_EMAIL || "joao.faissal@gmail.com";
  const domain = (env.SITE_DOMAIN || "https://arquivopessoal.de").replace(/\/+$/, "");
  const subject = `Novo cadastro no Arquivo Pessoal: /${slug}`;
  const text = `Um novo arquivo pessoal foi criado!\n\nEndereço: ${domain}/${slug}\nE-mail: ${userEmail}`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 28px 24px; color: #1A1A1A; background: #FAF9F6;">
      <p style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #6E6A63; margin: 0 0 6px;">Arquivo Pessoal · Novo usuário</p>
      <h2 style="font-family: Georgia, serif; font-weight: 400; font-size: 24px; margin: 0 0 14px;">Novo cadastro: /${escapeHtml(slug)}</h2>
      <p style="font-size: 14px; line-height: 1.6; margin: 0 0 8px;"><strong>Endereço:</strong> <a href="${escapeHtml(domain)}/${escapeHtml(slug)}">${escapeHtml(domain)}/${escapeHtml(slug)}</a></p>
      <p style="font-size: 14px; line-height: 1.6; margin: 0;"><strong>E-mail cadastrado:</strong> ${escapeHtml(userEmail)}</p>
    </div>
  `;
  await sendGenericEmail(env, adminEmail, subject, text, html);
}

async function sendWeeklyReport(env) {
  const adminEmail = env.ADMIN_EMAIL || "joao.faissal@gmail.com";
  const totalArchivesRow = await env.DB.prepare("SELECT COUNT(*) as c FROM archives").first();
  const totalArchives = Number(totalArchivesRow?.c || 0);

  // Só envia o relatório semanal a partir de mais de 10 cadastros
  if (totalArchives <= 10) return;

  const weekAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

  await ensurePageViewsTable(env.DB);
  const [
    newUsersRow,
    totalMemoriesRow,
    totalMediaRow,
    newMediaRow,
    totalBytesRow,
    weeklyOtpsRow,
    rootViewsWeekRow,
    rootViewsTotalRow,
    topMemoryRow
  ] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) as c FROM archives WHERE created_at >= ?").bind(weekAgoIso).first(),
    env.DB.prepare("SELECT COUNT(*) as c FROM memories").first(),
    env.DB.prepare("SELECT COUNT(*) as c FROM media_files").first(),
    env.DB.prepare("SELECT COUNT(*) as c FROM media_files WHERE created_at >= ?").bind(weekAgoIso).first(),
    env.DB.prepare("SELECT COALESCE(SUM(size_bytes), 0) as s FROM media_files").first(),
    env.DB.prepare("SELECT COUNT(*) as c FROM otp_codes WHERE created_at >= ?").bind(weekAgoMs).first(),
    env.DB.prepare("SELECT COUNT(*) as c FROM page_views WHERE scope = 'root' AND created_at >= ?").bind(weekAgoMs).first(),
    env.DB.prepare("SELECT COUNT(*) as c FROM page_views WHERE scope = 'root'").first(),
    env.DB.prepare(
      "SELECT item_key, COUNT(*) as c FROM page_views WHERE scope = 'memory:joaofaissal' AND created_at >= ? GROUP BY item_key ORDER BY c DESC LIMIT 1"
    )
      .bind(weekAgoMs)
      .first()
  ]);

  const newUsers = Number(newUsersRow?.c || 0);
  const totalMemories = Number(totalMemoriesRow?.c || 0);
  const totalMedia = Number(totalMediaRow?.c || 0);
  const newMedia = Number(newMediaRow?.c || 0);
  const totalMB = (Number(totalBytesRow?.s || 0) / (1024 * 1024)).toFixed(2);
  const weeklyOtps = Number(weeklyOtpsRow?.c || 0);
  const rootViewsWeek = Number(rootViewsWeekRow?.c || 0);
  const rootViewsTotal = Number(rootViewsTotalRow?.c || 0);
  const topMemoryLabel = topMemoryRow?.item_key
    ? `${topMemoryRow.item_key} (${topMemoryRow.c} visualizações)`
    : "Sem visualizações registradas nos últimos 7 dias";

  const r2FreeLimitMB = 10 * 1024;
  const r2Pct = ((Number(totalBytesRow?.s || 0) / (r2FreeLimitMB * 1024 * 1024)) * 100).toFixed(2);
  const resendWeeklyEstimate = weeklyOtps + newUsers * 2;
  const resendMonthlyFree = 3000;

  const subject = `Relatório semanal · Arquivo Pessoal (${totalArchives} contas)`;
  const text = [
    `Resumo semanal — Arquivo Pessoal`,
    ``,
    `Acessos na página raiz (/): ${rootViewsWeek} nos últimos 7 dias (total: ${rootViewsTotal})`,
    `Memória mais vista em /joaofaissal (7 dias): ${topMemoryLabel}`,
    `Contas cadastradas (total): ${totalArchives}`,
    `Novos cadastros (7 dias): ${newUsers}`,
    `Memórias criadas (todos os arquivos): ${totalMemories}`,
    `Fotos adicionadas (todos os arquivos): ${totalMedia} (últimos 7 dias: +${newMedia})`,
    ``,
    `Uso estimado de infraestrutura:`,
    `- Cloudflare R2 (armazenamento): ${totalMB} MB de 10 GB grátis (${r2Pct}%)`,
    `- Resend (e-mails OTP/avisos na semana): ~${resendWeeklyEstimate} (plano grátis: ${resendMonthlyFree}/mês)`
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 540px; margin: 0 auto; padding: 28px 24px; color: #1A1A1A; background: #FAF9F6;">
      <p style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #6E6A63; margin: 0 0 6px;">Relatório semanal</p>
      <h2 style="font-family: Georgia, serif; font-weight: 400; font-size: 26px; margin: 0 0 18px;">Arquivo Pessoal</h2>
      <table style="width: 100%; border-collapse: collapse; background: #FFFFFF; border: 1px solid #E2DED5; margin-bottom: 18px;">
        <tr><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5;">Acessos na raiz (7 dias / total)</td><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5; text-align: right; font-weight: 600;">${rootViewsWeek} / ${rootViewsTotal}</td></tr>
        <tr><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5;">Mais vista em /joaofaissal (7 dias)</td><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5; text-align: right; font-weight: 600;">${escapeHtml(topMemoryLabel)}</td></tr>
        <tr><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5;">Total de cadastros</td><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5; text-align: right; font-weight: 600;">${totalArchives}</td></tr>
        <tr><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5;">Novos cadastros (7 dias)</td><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5; text-align: right; font-weight: 600;">${newUsers}</td></tr>
        <tr><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5;">Memórias criadas (todos os arquivos)</td><td style="padding: 10px 14px; border-bottom: 1px solid #E2DED5; text-align: right; font-weight: 600;">${totalMemories}</td></tr>
        <tr><td style="padding: 10px 14px;">Fotos adicionadas (total / 7 dias)</td><td style="padding: 10px 14px; text-align: right; font-weight: 600;">${totalMedia} / +${newMedia}</td></tr>
      </table>
      <p style="font-size: 13px; color: #6E6A63; margin: 0 0 6px;"><strong>Cloudflare R2 (armazenamento):</strong> ${totalMB} MB de 10 GB grátis (${r2Pct}%)</p>
      <p style="font-size: 13px; color: #6E6A63; margin: 0;"><strong>Resend (e-mails na semana):</strong> ~${resendWeeklyEstimate} (limite grátis: ${resendMonthlyFree}/mês)</p>
    </div>
  `;

  await sendGenericEmail(env, adminEmail, subject, text, html);
}

async function sendOtpEmail(env, toEmail, slug, code) {
  if (!env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY não configurada no servidor.");
  }

  const domain = (env.SITE_DOMAIN || "https://arquivopessoal.de").replace(/\/+$/, "");
  const from = env.FROM_EMAIL || "Arquivo Pessoal <acesso@arquivopessoal.de>";

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject: `Seu código de acesso: ${code} — ${slug}`,
      text: `Seu código de acesso para editar ${domain}/${slug} é: ${code}\n\nEle expira em 10 minutos.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; color: #1A1A1A; background: #FAF9F6;">
          <p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.12em; color: #6E6A63; margin: 0 0 8px;">Arquivo Pessoal</p>
          <h1 style="font-family: Georgia, serif; font-weight: 400; font-size: 28px; margin: 0 0 16px;">Código de acesso</h1>
          <p style="font-size: 15px; line-height: 1.6; margin: 0 0 24px;">Use o código abaixo para entrar no gerenciador de <strong>${escapeHtml(domain)}/${escapeHtml(slug)}</strong>:</p>
          <div style="font-size: 32px; letter-spacing: 0.22em; font-weight: 600; padding: 16px 20px; background: #FFFFFF; border: 1px solid #E2DED5; text-align: center; margin-bottom: 24px;">${code}</div>
          <p style="font-size: 13px; color: #6E6A63; margin: 0;">Este código expira em 10 minutos. Se você não solicitou este acesso, ignore este e-mail.</p>
        </div>
      `
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Falha ao enviar e-mail via Resend (${res.status})`);
  }
}

async function issueAndSendOtp(env, archive, email) {
  const now = Date.now();
  const recent = await env.DB.prepare(
    "SELECT created_at FROM otp_codes WHERE archive_id = ? ORDER BY created_at DESC LIMIT 1"
  )
    .bind(archive.id)
    .first();

  if (recent && now - Number(recent.created_at) < OTP_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - Number(recent.created_at))) / 1000);
    throw Object.assign(new Error(`Aguarde ${waitSec}s antes de pedir outro código.`), { status: 429 });
  }

  const code = generateNumericCode();
  const salt = crypto.randomUUID();
  const codeHash = await sha256Hex(`${salt}:${code}`);

  await env.DB.prepare(
    "INSERT INTO otp_codes (archive_id, email, code_hash, salt, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  )
    .bind(archive.id, email, codeHash, salt, now + OTP_TTL_MS, now)
    .run();

  await sendOtpEmail(env, email, archive.slug, code);
}

function mapMemoryRow(row) {
  const item = {
    titulo: row.titulo,
    ano: Number(row.ano),
    lugar: row.lugar,
    tags: JSON.parse(row.tags_json || "[]"),
    imagens: JSON.parse(row.imagens_json || "[]"),
    texto: row.texto
  };
  if (row.coords_json) item.coords = JSON.parse(row.coords_json);
  if (row.capa) item.capa = row.capa;
  if (row.indicacoes_json) item.indicacoes = JSON.parse(row.indicacoes_json);
  return item;
}

async function getArchiveWithMemories(env, slug) {
  const archive = await env.DB.prepare("SELECT * FROM archives WHERE slug = ?").bind(slug).first();
  if (!archive) return null;

  const rows = await env.DB.prepare(
    "SELECT * FROM memories WHERE archive_id = ? ORDER BY position ASC, id ASC"
  )
    .bind(archive.id)
    .all();

  return {
    archive,
    memories: (rows.results || []).map(mapMemoryRow)
  };
}

async function renderInjectedAsset(request, env, assetPath, configPayload, metaOverrides = null) {
  const origin = new URL(request.url).origin;
  const assetUrl = new URL(assetPath, origin);
  const assetRes = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: "GET" }));
  if (!assetRes.ok) return assetRes;

  const configScript = `<base href="/" />\n<script>window.__ARCHIVE_CONFIG__ = ${JSON.stringify(configPayload).replace(/</g, "\\u003c")};</script>`;

  let rewriter = new HTMLRewriter().on("head", {
    element(el) {
      el.prepend(configScript, { html: true });
    }
  });

  if (metaOverrides) {
    if (metaOverrides.title) {
      rewriter = rewriter
        .on("title", {
          element(el) {
            el.setInnerContent(metaOverrides.title);
          }
        })
        .on('meta[property="og:title"], meta[name="twitter:title"]', {
          element(el) {
            el.setAttribute("content", metaOverrides.title);
          }
        });
    }
    if (metaOverrides.url) {
      rewriter = rewriter.on('meta[property="og:url"]', {
        element(el) {
          el.setAttribute("content", metaOverrides.url);
        }
      });
    }
    if (metaOverrides.image) {
      rewriter = rewriter.on('meta[property="og:image"], meta[name="twitter:image"]', {
        element(el) {
          el.setAttribute("content", metaOverrides.image);
        }
      });
    }
  }

  return rewriter.transform(assetRes);
}

function notFoundArchiveHtml(slug) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Arquivo não encontrado · Arquivo Pessoal</title>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Manrope:wght@400;500&display=swap" rel="stylesheet" />
  <style>
    body { margin: 0; font-family: 'Manrope', sans-serif; background: #FAF9F6; color: #1A1A1A; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 2rem; text-align: center; }
    main { max-width: 520px; }
    h1 { font-family: 'Instrument Serif', serif; font-weight: 400; font-size: clamp(2.2rem, 5vw, 3.4rem); margin: 0 0 1rem; }
    p { color: #6E6A63; line-height: 1.65; margin: 0 0 2rem; }
    a { display: inline-block; padding: 0.75rem 1.4rem; border: 1px solid #1A1A1A; color: #1A1A1A; text-decoration: none; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.08em; }
    a:hover { background: #1A1A1A; color: #FAF9F6; }
  </style>
</head>
<body>
  <main>
    <h1>Este endereço ainda está livre.</h1>
    <p>Nenhum arquivo pessoal foi criado em <strong>arquivopessoal.de/${escapeHtml(slug)}</strong> ainda.</p>
    <a href="/">Criar meu arquivo pessoal</a>
  </main>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const isHttps = url.protocol === "https:";

    // 1. Servir mídias armazenadas no Cloudflare R2 (/media/...)
    if (pathname.startsWith("/media/") && request.method === "GET") {
      const key = decodeURIComponent(pathname.slice("/media/".length));
      if (!key) return new Response("Not Found", { status: 404 });
      const obj = await env.MEDIA.get(key);
      if (!obj) return new Response("Not Found", { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set("ETag", obj.httpEtag);
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
      return new Response(obj.body, { headers });
    }

    // 2. Rotas da API (/api/...)
    if (pathname === "/api/auth/create" && request.method === "POST") {
      try {
        const body = await request.json();
        const turnstileCheck = await verifyTurnstileToken(body.turnstileToken, env, request);
        if (!turnstileCheck.ok) {
          return jsonResponse({ message: turnstileCheck.message }, 403);
        }
        const slug = normalizeSlug(body.slug);
        const email = String(body.email || "").trim().toLowerCase();
        const acceptedTerms = body.acceptedTerms === true;

        if (!acceptedTerms) {
          return jsonResponse({ message: "É necessário concordar com os Termos de Uso e Responsabilidade." }, 400);
        }
        if (!isValidSlug(slug)) {
          return jsonResponse({ message: "Endereço inválido ou reservado. Escolha outro nome." }, 400);
        }
        if (!isValidEmail(email)) {
          return jsonResponse({ message: "Informe um e-mail válido." }, 400);
        }

        const existing = await env.DB.prepare("SELECT id FROM archives WHERE slug = ?").bind(slug).first();
        if (existing) {
          return jsonResponse({ message: `O endereço arquivopessoal.de/${slug} já está em uso.` }, 409);
        }

        await ensurePendingSignupsTable(env.DB);
        const now = Date.now();
        const recentPending = await env.DB.prepare(
          "SELECT created_at FROM pending_signups WHERE slug = ? AND email = ? ORDER BY created_at DESC LIMIT 1"
        )
          .bind(slug, email)
          .first();

        if (recentPending && now - Number(recentPending.created_at) < OTP_COOLDOWN_MS) {
          const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - Number(recentPending.created_at))) / 1000);
          return jsonResponse({ message: `Aguarde ${waitSec}s antes de pedir outro código.` }, 429);
        }

        const code = generateNumericCode();
        const salt = crypto.randomUUID();
        const codeHash = await sha256Hex(`${salt}:${code}`);
        const nowIso = new Date().toISOString();

        // Envia o e-mail ANTES de gravar o pré-cadastro; se falhar, nada é criado no banco
        await sendOtpEmail(env, email, slug, code);

        await env.DB.batch([
          env.DB.prepare("DELETE FROM pending_signups WHERE slug = ? AND email = ?").bind(slug, email),
          env.DB.prepare(
            "INSERT INTO pending_signups (slug, email, code_hash, salt, terms_accepted_at, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).bind(slug, email, codeHash, salt, nowIso, now + OTP_TTL_MS, now)
        ]);

        return jsonResponse({ ok: true, slug });
      } catch (err) {
        return jsonResponse({ message: err.message || "Erro ao criar arquivo." }, err.status || 500);
      }
    }

    if (pathname === "/api/auth/request-code" && request.method === "POST") {
      try {
        const body = await request.json();
        const slug = normalizeSlug(body.slug);
        const email = String(body.email || "").trim().toLowerCase();
        if (!slug || !isValidEmail(email)) {
          return jsonResponse({ message: "Informe um e-mail válido." }, 400);
        }

        const archive = await env.DB.prepare("SELECT * FROM archives WHERE slug = ?").bind(slug).first();
        if (!archive || archive.owner_email.toLowerCase() !== email) {
          return jsonResponse({ message: "E-mail não corresponde ao dono deste arquivo." }, 403);
        }

        await issueAndSendOtp(env, archive, email);
        return jsonResponse({ ok: true });
      } catch (err) {
        return jsonResponse({ message: err.message || "Erro ao enviar código." }, err.status || 500);
      }
    }

    if (pathname === "/api/auth/verify-code" && request.method === "POST") {
      try {
        const body = await request.json();
        const slug = normalizeSlug(body.slug);
        const email = String(body.email || "").trim().toLowerCase();
        const code = String(body.code || "").trim();

        if (!env.SESSION_SECRET) {
          return jsonResponse({ message: "SESSION_SECRET não configurada no servidor." }, 500);
        }

        let archive = await env.DB.prepare("SELECT * FROM archives WHERE slug = ?").bind(slug).first();
        const now = Date.now();

        if (archive) {
          if (archive.owner_email.toLowerCase() !== email) {
            return jsonResponse({ message: "Dados inválidos." }, 403);
          }

          const otp = await env.DB.prepare(
            "SELECT * FROM otp_codes WHERE archive_id = ? AND email = ? AND used = 0 ORDER BY created_at DESC LIMIT 1"
          )
            .bind(archive.id, email)
            .first();

          if (!otp || Number(otp.expires_at) < now || Number(otp.attempts) >= 5) {
            return jsonResponse({ message: "Código expirado ou inválido. Solicite um novo." }, 401);
          }

          const expectedHash = await sha256Hex(`${otp.salt}:${code}`);
          if (expectedHash !== otp.code_hash) {
            await env.DB.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").bind(otp.id).run();
            return jsonResponse({ message: "Código incorreto." }, 401);
          }

          await env.DB.prepare("UPDATE otp_codes SET used = 1 WHERE id = ?").bind(otp.id).run();
        } else {
          await ensurePendingSignupsTable(env.DB);
          const pending = await env.DB.prepare(
            "SELECT * FROM pending_signups WHERE slug = ? AND email = ? ORDER BY created_at DESC LIMIT 1"
          )
            .bind(slug, email)
            .first();

          if (!pending || Number(pending.expires_at) < now || Number(pending.attempts) >= 5) {
            return jsonResponse({ message: "Código expirado ou inválido. Refaça o cadastro." }, 401);
          }

          const expectedHash = await sha256Hex(`${pending.salt}:${code}`);
          if (expectedHash !== pending.code_hash) {
            await env.DB.prepare("UPDATE pending_signups SET attempts = attempts + 1 WHERE id = ?")
              .bind(pending.id)
              .run();
            return jsonResponse({ message: "Código incorreto." }, 401);
          }

          const nowIso = new Date().toISOString();
          const insert = await env.DB.prepare(
            "INSERT INTO archives (slug, owner_email, title, is_public, terms_accepted_at, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?)"
          )
            .bind(slug, email, "Arquivo Pessoal", pending.terms_accepted_at || nowIso, nowIso, nowIso)
            .run();

          await env.DB.prepare("DELETE FROM pending_signups WHERE slug = ? AND email = ?").bind(slug, email).run();
          archive = { id: insert.meta.last_row_id, slug, owner_email: email };
          await notifyAdminNewUser(env, slug, email);
        }

        const token = await signSessionToken(
          {
            archiveId: archive.id,
            slug: archive.slug,
            email,
            exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC
          },
          env.SESSION_SECRET
        );

        return jsonResponse(
          { ok: true, slug: archive.slug },
          200,
          { "Set-Cookie": buildSessionCookie(token, isHttps) }
        );
      } catch (err) {
        return jsonResponse({ message: err.message || "Erro ao verificar código." }, 500);
      }
    }

    if (pathname === "/api/auth/session" && request.method === "GET") {
      const slug = normalizeSlug(url.searchParams.get("slug"));
      const session = await getAuthenticatedSession(request, env, slug);
      return jsonResponse({ authenticated: Boolean(session), slug: session?.slug || null });
    }

    if (pathname === "/api/auth/logout" && request.method === "POST") {
      return jsonResponse({ ok: true }, 200, { "Set-Cookie": clearSessionCookie(isHttps) });
    }

    // Rotas por arquivo: /api/archives/:slug...
    const archiveApiMatch = pathname.match(/^\/api\/archives\/([a-z0-9-]+)(?:\/(settings|memories|media|upload))?$/);
    if (archiveApiMatch) {
      const slug = normalizeSlug(archiveApiMatch[1]);
      const action = archiveApiMatch[2] || "";

      if (!action && request.method === "GET") {
        const isEditorMode = url.searchParams.get("editor") === "1";
        const data = await getArchiveWithMemories(env, slug);
        if (!data) return jsonResponse({ message: "Arquivo não encontrado." }, 404);

        const { archive, memories } = data;
        if (isEditorMode) {
          const session = await getAuthenticatedSession(request, env, slug);
          if (!session) return jsonResponse({ message: "Não autenticado." }, 401);
          return jsonResponse({
            slug: archive.slug,
            titulo: archive.title,
            privado: archive.is_public === 0,
            memories
          });
        }

        if (archive.is_public === 0) {
          const session = await getAuthenticatedSession(request, env, slug);
          if (!session) {
            return jsonResponse({
              slug: archive.slug,
              titulo: archive.title,
              privado: true,
              memories: []
            });
          }
          return jsonResponse({
            slug: archive.slug,
            titulo: archive.title,
            privado: false,
            ownerViewingPrivate: true,
            memories
          });
        }

        return jsonResponse({
          slug: archive.slug,
          titulo: archive.title,
          privado: false,
          memories
        });
      }

      // Demais ações exigem dono autenticado
      const session = await getAuthenticatedSession(request, env, slug);
      if (!session) return jsonResponse({ message: "Não autenticado." }, 401);

      const archive = await env.DB.prepare("SELECT * FROM archives WHERE slug = ?").bind(slug).first();
      if (!archive) return jsonResponse({ message: "Arquivo não encontrado." }, 404);

      if (action === "settings" && request.method === "PUT") {
        const body = await request.json();
        const isPublic = body.privado ? 0 : 1;
        const title = body.titulo ? String(body.titulo).trim().slice(0, 80) : archive.title;
        await env.DB.prepare("UPDATE archives SET is_public = ?, title = ?, updated_at = ? WHERE id = ?")
          .bind(isPublic, title, new Date().toISOString(), archive.id)
          .run();
        return jsonResponse({ ok: true, privado: isPublic === 0, titulo: title });
      }

      if (action === "memories" && request.method === "PUT") {
        const body = await request.json();
        const lista = Array.isArray(body.memories) ? body.memories : null;
        if (!lista) return jsonResponse({ message: "Formato inválido." }, 400);

        for (const mem of lista) {
          if (Array.isArray(mem.imagens) && mem.imagens.length > MAX_FOTOS_MEMORIA) {
            return jsonResponse({ message: `Limite de ${MAX_FOTOS_MEMORIA} fotos por memória excedido.` }, 400);
          }
        }

        const stmts = [env.DB.prepare("DELETE FROM memories WHERE archive_id = ?").bind(archive.id)];
        let firstOgImage = null;

        lista.forEach((mem, idx) => {
          const imgs = Array.isArray(mem.imagens) ? mem.imagens.slice(0, MAX_FOTOS_MEMORIA) : [];
          if (!firstOgImage && imgs.length) {
            firstOgImage = (mem.capa && imgs.includes(mem.capa) ? mem.capa : imgs[0]);
          }
          stmts.push(
            env.DB.prepare(
              `INSERT INTO memories (archive_id, position, titulo, ano, lugar, coords_json, tags_json, imagens_json, capa, indicacoes_json, texto)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).bind(
              archive.id,
              idx,
              String(mem.titulo || "").trim(),
              Number(mem.ano) || 0,
              String(mem.lugar || "").trim(),
              Array.isArray(mem.coords) && mem.coords.length === 2 ? JSON.stringify(mem.coords) : null,
              JSON.stringify(Array.isArray(mem.tags) ? mem.tags : []),
              JSON.stringify(imgs),
              mem.capa ? String(mem.capa) : null,
              Array.isArray(mem.indicacoes) && mem.indicacoes.length ? JSON.stringify(mem.indicacoes) : null,
              String(mem.texto || "")
            )
          );
        });

        stmts.push(
          env.DB.prepare("UPDATE archives SET og_image_key = ?, updated_at = ? WHERE id = ?").bind(
            firstOgImage,
            new Date().toISOString(),
            archive.id
          )
        );

        await env.DB.batch(stmts);
        return jsonResponse({ ok: true });
      }

      if (action === "media" && request.method === "GET") {
        const rows = await env.DB.prepare(
          "SELECT r2_key, base_name, sha256 FROM media_files WHERE archive_id = ? ORDER BY id DESC"
        )
          .bind(archive.id)
          .all();

        const files = (rows.results || []).map((row) => ({
          url: `/media/${row.r2_key}`,
          baseName: row.base_name,
          sha256: row.sha256 || ""
        }));
        return jsonResponse({ files });
      }

      if (action === "upload" && request.method === "POST") {
        const body = await request.json();
        const filename = String(body.filename || "foto.jpg").replace(/[^a-zA-Z0-9._-]/g, "_");
        const baseName = String(body.baseName || "").toLowerCase();
        const sha256 = String(body.sha256 || "");
        const contentType = String(body.contentType || "image/jpeg");
        const contentBase64 = String(body.contentBase64 || "");

        if (!contentBase64) return jsonResponse({ message: "Imagem vazia." }, 400);

        if (sha256) {
          const dupHash = await env.DB.prepare(
            "SELECT r2_key FROM media_files WHERE archive_id = ? AND sha256 = ? LIMIT 1"
          )
            .bind(archive.id, sha256)
            .first();
          if (dupHash) return jsonResponse({ url: `/media/${dupHash.r2_key}`, deduplicated: true });
        }

        if (baseName) {
          const dupBase = await env.DB.prepare(
            "SELECT r2_key FROM media_files WHERE archive_id = ? AND base_name = ? LIMIT 1"
          )
            .bind(archive.id, baseName)
            .first();
          if (dupBase) return jsonResponse({ url: `/media/${dupBase.r2_key}`, deduplicated: true });
        }

        const bytes = base64ToUint8Array(contentBase64);
        const r2Key = `archives/${slug}/${filename}`;

        await env.MEDIA.put(r2Key, bytes, {
          httpMetadata: { contentType }
        });

        await env.DB.prepare(
          "INSERT INTO media_files (archive_id, r2_key, base_name, sha256, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)"
        )
          .bind(archive.id, r2Key, baseName, sha256, bytes.byteLength, new Date().toISOString())
          .run();

        return jsonResponse({ url: `/media/${r2Key}`, deduplicated: false });
      }

      return jsonResponse({ message: "Rota não encontrada." }, 404);
    }

    // 2a. Contagem anônima de visualização de memória (para o relatório semanal)
    if (pathname === "/api/stats/memory-view" && request.method === "POST") {
      try {
        const body = await request.json().catch(() => ({}));
        const slug = normalizeSlug(body.slug);
        const titulo = String(body.titulo || "").trim().slice(0, 120);
        if (slug && titulo) {
          await recordPageView(env.DB, `memory:${slug}`, titulo);
        }
      } catch {}
      return jsonResponse({ ok: true });
    }

    // 3. Página inicial (/) -> tela "Crie o seu" / landing
    if (pathname === "/" && (request.method === "GET" || request.method === "HEAD")) {
      if (request.method === "GET") {
        await recordPageView(env.DB, "root", "/");
      }
      return renderInjectedAsset(
        request,
        env,
        "/index.html",
        { mode: "cloudflare", slug: "", rootLanding: true },
        {
          title: "Arquivo Pessoal",
          url: `${(env.SITE_DOMAIN || url.origin).replace(/\/+$/, "")}/`,
          image: `${(env.SITE_DOMAIN || url.origin).replace(/\/+$/, "")}/ORBIT.gif`
        }
      );
    }

    // 3b. Atalho /editor -> redireciona para /:slug/editor se já autenticado, ou pede endereço
    if ((pathname === "/editor" || pathname === "/editor/") && request.method === "GET") {
      const session = await getAuthenticatedSession(request, env);
      if (session?.slug) {
        return Response.redirect(`${url.origin}/${encodeURIComponent(session.slug)}/editor`, 302);
      }
      return new Response(
        `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Acessar Editor · Arquivo Pessoal</title><link href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Manrope:wght@400;500&display=swap" rel="stylesheet"/><style>body{margin:0;font-family:'Manrope',sans-serif;background:#FAF9F6;color:#1A1A1A;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:2rem;text-align:center}main{max-width:440px;width:100%}h1{font-family:'Instrument Serif',serif;font-weight:400;font-size:2.6rem;margin:0 0 .75rem}p{color:#6E6A63;line-height:1.6;margin:0 0 1.5rem}div{display:flex;border:1px solid #E2DED5;margin-bottom:1rem}span{padding:.8rem;background:#EFECE6;color:#6E6A63;font-size:.9rem;border-right:1px solid #E2DED5}input{flex:1;border:none;padding:.8rem;font-family:inherit;font-size:.95rem;min-width:0}button{width:100%;padding:.8rem 1.2rem;border:1px solid #1A1A1A;background:#1A1A1A;color:#FAF9F6;font-family:inherit;font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;cursor:pointer}a{display:inline-block;margin-top:1.25rem;color:#6E6A63;font-size:.82rem}</style></head><body><main><h1>Abrir Gerenciador</h1><p>Digite o endereço do seu arquivo pessoal para entrar com código no e-mail.</p><form onsubmit="event.preventDefault();const s=document.getElementById('s').value.trim().toLowerCase().replace(/[^a-z0-9-]/g,'');if(s)location.href='/'+s+'/editor';"><div><span>arquivopessoal.de/</span><input id="s" required placeholder="joaofaissal" autocomplete="off"/></div><button type="submit">Continuar para o editor</button></form><a href="/">← Voltar para a página inicial</a></main></body></html>`,
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }

    // 4. Arquivos estáticos reais (style.css, script.js, private-bg.svg, etc.)
    const staticFileCheck = pathname.slice(1);
    if (staticFileCheck.includes(".")) {
      return env.ASSETS.fetch(request);
    }

    // 5. Rotas por usuário: /:slug e /:slug/editor
    const userRoute = pathname.match(/^\/([a-z0-9-]+)(?:\/(editor))?\/?$/i);
    if (userRoute && (request.method === "GET" || request.method === "HEAD")) {
      const slug = normalizeSlug(userRoute[1]);
      const isEditor = Boolean(userRoute[2]);

      const archive = await env.DB.prepare("SELECT * FROM archives WHERE slug = ?").bind(slug).first();
      if (!archive) {
        return new Response(notFoundArchiveHtml(slug), {
          status: 404,
          headers: { "Content-Type": "text/html; charset=utf-8" }
        });
      }

      if (isEditor) {
        return renderInjectedAsset(request, env, "/editor.html", { mode: "cloudflare", slug });
      }

      const siteOrigin = (env.SITE_DOMAIN || url.origin).replace(/\/+$/, "");
      const ogImage =
        archive.is_public === 1 && archive.og_image_key
          ? archive.og_image_key.startsWith("http")
            ? archive.og_image_key
            : `${siteOrigin}${archive.og_image_key.startsWith("/") ? "" : "/"}${archive.og_image_key}`
          : `${siteOrigin}/private-bg.svg`;

      return renderInjectedAsset(
        request,
        env,
        "/index.html",
        { mode: "cloudflare", slug },
        {
          title: archive.title || "Arquivo Pessoal",
          url: `${siteOrigin}/${slug}`,
          image: ogImage
        }
      );
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(sendWeeklyReport(env));
  }
};
