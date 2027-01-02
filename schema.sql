-- Banco D1 do Arquivo Pessoal (arquivopessoal.de)

CREATE TABLE IF NOT EXISTS archives (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  owner_email TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Arquivo Pessoal',
  about_text TEXT,
  is_public INTEGER NOT NULL DEFAULT 1,
  og_image_key TEXT,
  terms_accepted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  archive_id INTEGER NOT NULL REFERENCES archives(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  ano INTEGER NOT NULL,
  lugar TEXT NOT NULL,
  coords_json TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  imagens_json TEXT NOT NULL DEFAULT '[]',
  capa TEXT,
  indicacoes_json TEXT,
  texto TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_memories_archive_pos ON memories(archive_id, position);

CREATE TABLE IF NOT EXISTS media_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  archive_id INTEGER NOT NULL REFERENCES archives(id) ON DELETE CASCADE,
  r2_key TEXT UNIQUE NOT NULL,
  base_name TEXT NOT NULL,
  sha256 TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_archive_base ON media_files(archive_id, base_name);
CREATE INDEX IF NOT EXISTS idx_media_archive_sha ON media_files(archive_id, sha256);

CREATE TABLE IF NOT EXISTS otp_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  archive_id INTEGER NOT NULL REFERENCES archives(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_otp_archive ON otp_codes(archive_id, created_at);

CREATE TABLE IF NOT EXISTS pending_signups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  terms_accepted_at TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pending_slug_email ON pending_signups(slug, email);

CREATE TABLE IF NOT EXISTS page_views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL,
  item_key TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_page_views_scope_time ON page_views(scope, created_at);
