-- ============================================================================
-- Bharat GST Free Billing — Cloudflare D1 Serverless SQL Schema ($0/month tier)
-- Run locally:  npx wrangler d1 execute bharat-gst-db --local --file=./cloudflare/d1-schema.sql
-- Run remotely: npx wrangler d1 execute bharat-gst-db --remote --file=./cloudflare/d1-schema.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS tenants (
  tenant_id TEXT PRIMARY KEY,
  business_name TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sync_snapshots (
  tenant_id TEXT PRIMARY KEY,
  schema_version TEXT NOT NULL DEFAULT '6.0.2',
  sha256 TEXT NOT NULL DEFAULT '',
  invoice_count INTEGER NOT NULL DEFAULT 0,
  client_count INTEGER NOT NULL DEFAULT 0,
  product_count INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  invoice_number TEXT NOT NULL,
  invoice_date TEXT NOT NULL DEFAULT '',
  invoice_type TEXT NOT NULL DEFAULT 'tax-invoice',
  client_name TEXT NOT NULL DEFAULT '',
  client_gstin TEXT NOT NULL DEFAULT '',
  total_amount REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_invoices_tenant_date
  ON invoices (tenant_id, invoice_date DESC);

CREATE INDEX IF NOT EXISTS idx_invoices_tenant_number
  ON invoices (tenant_id, invoice_number);

CREATE TABLE IF NOT EXISTS r2_backup_index (
  object_key TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_r2_tenant_created
  ON r2_backup_index (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id TEXT NOT NULL DEFAULT 'anonymous',
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  task TEXT NOT NULL DEFAULT 'chat',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
