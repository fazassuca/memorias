#!/usr/bin/env node
/**
 * Gera o SQL inicial para migrar memorias.json + config.json para o Cloudflare D1
 * sob um slug (padrão: joaofaissal) e opcionalmente envia as imagens para o Cloudflare R2.
 *
 * Uso:
 *   node scripts/migrate-to-cloudflare.mjs joaofaissal joao@exemplo.com
 *   node scripts/migrate-to-cloudflare.mjs joaofaissal joao@exemplo.com --upload
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const slug = (process.argv[2] || "joaofaissal").trim().toLowerCase();
const email = (process.argv[3] || "joao@neopopimaginaria.com").trim().toLowerCase();
const shouldUpload = process.argv.includes("--upload");
const bucketName = "arquivopessoal-media";

function sqlStr(val) {
  if (val === null || val === undefined) return "NULL";
  return `'${String(val).replace(/'/g, "''")}'`;
}

function normalizeBaseName(filePath) {
  const file = filePath.split("/").pop().split("?")[0];
  return file
    .replace(/^\d{13}-(?:\d+-)?/, "")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .toLowerCase();
}

const memorias = JSON.parse(fs.readFileSync("memorias.json", "utf-8"));
const cfg = fs.existsSync("config.json")
  ? JSON.parse(fs.readFileSync("config.json", "utf-8"))
  : { privado: false, titulo: "Arquivo Pessoal" };

const nowIso = new Date().toISOString();
const mediaToUpload = new Map();

function rewriteMediaPath(imgPath) {
  if (!imgPath || /^https?:\/\//i.test(imgPath) || imgPath.startsWith("/media/")) {
    return imgPath;
  }
  const cleanRel = imgPath.replace(/^\/+/, "");
  const fileName = path.basename(cleanRel);
  const r2Key = `archives/${slug}/${fileName}`;
  if (!mediaToUpload.has(r2Key)) {
    mediaToUpload.set(r2Key, cleanRel);
  }
  return `/media/${r2Key}`;
}

const rewrittenMemories = memorias.map((m) => {
  const imgs = (m.imagens || []).map(rewriteMediaPath);
  const capa = m.capa ? rewriteMediaPath(m.capa) : null;
  return { ...m, imagens: imgs, capa };
});

const firstOg =
  rewrittenMemories.find((m) => m.imagens.length)?.capa ||
  rewrittenMemories.find((m) => m.imagens.length)?.imagens[0] ||
  null;

const lines = [];
lines.push("-- Migração gerada por scripts/migrate-to-cloudflare.mjs");
lines.push(
  `INSERT INTO archives (slug, owner_email, title, is_public, og_image_key, created_at, updated_at) VALUES (${sqlStr(slug)}, ${sqlStr(email)}, ${sqlStr(cfg.titulo || "Arquivo Pessoal")}, ${cfg.privado ? 0 : 1}, ${sqlStr(firstOg)}, ${sqlStr(nowIso)}, ${sqlStr(nowIso)});`
);

rewrittenMemories.forEach((m, idx) => {
  lines.push(
    `INSERT INTO memories (archive_id, position, titulo, ano, lugar, coords_json, tags_json, imagens_json, capa, indicacoes_json, texto) SELECT id, ${idx}, ${sqlStr(m.titulo)}, ${Number(m.ano) || 0}, ${sqlStr(m.lugar)}, ${sqlStr(Array.isArray(m.coords) && m.coords.length === 2 ? JSON.stringify(m.coords) : null)}, ${sqlStr(JSON.stringify(m.tags || []))}, ${sqlStr(JSON.stringify(m.imagens || []))}, ${sqlStr(m.capa)}, ${sqlStr(Array.isArray(m.indicacoes) && m.indicacoes.length ? JSON.stringify(m.indicacoes) : null)}, ${sqlStr(m.texto)} FROM archives WHERE slug = ${sqlStr(slug)};`
  );
});

for (const [r2Key, localPath] of mediaToUpload.entries()) {
  const baseName = normalizeBaseName(localPath);
  let sha256 = "";
  let sizeBytes = 0;
  if (fs.existsSync(localPath)) {
    const buf = fs.readFileSync(localPath);
    sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    sizeBytes = buf.byteLength;
  }
  lines.push(
    `INSERT OR IGNORE INTO media_files (archive_id, r2_key, base_name, sha256, size_bytes, created_at) SELECT id, ${sqlStr(r2Key)}, ${sqlStr(baseName)}, ${sqlStr(sha256)}, ${sizeBytes}, ${sqlStr(nowIso)} FROM archives WHERE slug = ${sqlStr(slug)};`
  );
}

const outSql = `seed-${slug}.sql`;
fs.writeFileSync(outSql, lines.join("\n") + "\n", "utf-8");
console.log(`Arquivo ${outSql} gerado (${rewrittenMemories.length} memórias, ${mediaToUpload.size} imagens).`);

if (shouldUpload) {
  let uploaded = 0;
  for (const [r2Key, localPath] of mediaToUpload.entries()) {
    if (!fs.existsSync(localPath)) {
      console.warn(`Aviso: arquivo local não encontrado: ${localPath}`);
      continue;
    }
    execFileSync("npx", ["wrangler", "r2", "object", "put", `${bucketName}/${r2Key}`, "--file", localPath, "--remote"], {
      stdio: "inherit"
    });
    uploaded++;
  }
  console.log(`Concluído: ${uploaded} imagem(ns) enviada(s) para o bucket R2 ${bucketName}.`);
} else {
  console.log(`Para enviar as imagens para o R2, rode:\n  node scripts/migrate-to-cloudflare.mjs ${slug} ${email} --upload`);
}
