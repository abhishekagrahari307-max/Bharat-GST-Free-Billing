# Run Full-Stack Bharat GST on Cloudflare for `$0/Month` + `24+ Free AI Models`

> **Who this is for:** Solo founders, retail/mandi businesses, MVPs, student projects, and small-to-medium production deployments that want **zero monthly hosting bills (`$0/mo`)**, global edge speed, SQL persistence, zero-egress backups, and free LLM intelligence.

---

## Part 1: The 6-Layer `$0/Month` Full-Stack Cloudflare Blueprint

| # | Layer | Service | Role in Bharat GST | Free-Tier Allowance | Monthly Cost |
|---|---|---|---|---|---|
| **1** | Source & CI/CD | **GitHub** | Hosts your repository and triggers automatic builds on every `git push` | Unlimited public/private repos + 2,000 Actions mins/mo | **`$0/mo`** |
| **2** | Front-End Hosting | **Cloudflare Pages** | Serves the Vite React SPA (`./dist`) from 300+ global edge PoPs | Unlimited static requests, unlimited bandwidth, 500 builds/mo | **`$0/mo`** |
| **3** | Serverless Back-End | **Cloudflare Workers** | Runs `/api/cloud/*` & `/api/ai/chat` (`cloudflare/worker.js`) with 0ms cold starts | **100,000 requests/day** (10 ms CPU/invocation) | **`$0/mo`** |
| **4** | Serverless SQL DB | **Cloudflare D1** | Serverless SQLite (`cloudflare/d1-schema.sql`) for multi-device invoice & ledger sync | **5 GB storage**, **5M row reads/day**, **100K row writes/day** | **`$0/mo`** |
| **5** | Object Storage | **Cloudflare R2** | S3-compatible vault for `.fgsb` encrypted backups, JSON snapshots & PDFs | **10 GB-month storage**, 1M Class A ops, 10M Class B ops, **`$0` egress** | **`$0/mo`** |
| **6** | DNS, SSL & WAF | **Cloudflare DNS** | Universal SSL/TLS, HTTP/3, caching & unmetered DDoS protection (`$0` hosting; domain registrar renewal only if using custom `.com`/`.in`) | Free `*.pages.dev` / `*.workers.dev` subdomain forever | **`$0/mo`** |

---

## Step-by-Step Deployment Guide (Under 10 Minutes)

### Step 1 — Push Code to GitHub
```bash
git add -A
git commit -m "Deploy full-stack Cloudflare $0/mo + Free AI Gateway"
git push origin main
```

### Step 2 — Authenticate Wrangler CLI (Free Cloudflare Account, No Card Needed for Workers/Pages/D1)
```bash
npx wrangler login
```

### Step 3 — Create Your Free Cloudflare D1 SQLite Database
```bash
npx wrangler d1 create bharat-gst-db
```
1. Copy the `database_id` printed in your terminal.
2. Uncomment the `[[d1_databases]]` block in `wrangler.toml` and paste your `database_id`.
3. Initialize all relational tables (`tenants`, `sync_snapshots`, `invoices`, `r2_backup_index`, `ai_usage_logs`):
```bash
npm run cf:d1:init:remote
# (Runs: npx wrangler d1 execute bharat-gst-db --remote --file=./cloudflare/d1-schema.sql)
```

### Step 4 — Create Your Free Cloudflare R2 Bucket (`$0` Egress)
```bash
npx wrangler r2 bucket create bharat-gst-backups
```
Uncomment the `[[r2_buckets]]` block in `wrangler.toml` (`binding = "BACKUP_BUCKET"`).

### Step 5 — (Optional) Set Auth & Free AI Provider Secrets on the Edge
Keep API keys off client devices when deploying for staff counters:
```bash
npx wrangler secret put SYNC_BEARER_TOKEN
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put OPENROUTER_API_KEY
```

### Step 6 — Build & Deploy Full-Stack App in 1 Command
```bash
npm run cf:deploy
# (Runs: npm run build && npx wrangler deploy)
```
Or connect your GitHub repository in **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- `functions/api/[[path]].js` automatically mounts `/api/cloud/*` and `/api/ai/chat` on Cloudflare Pages Functions!

---

## Part 2: `24+ Free-Tier AI Models` Integrated Out of the Box

All 24 models below are pre-wired in `src/utils/freeAiModels.js`, `cloudflare/worker.js` (`/api/ai/chat`), **Connect & Sync → `5. $0 Cloudflare + Free AI`**, and **Voice Billing → `✨ AI Smart Parse (Free LLM)`**:

### 1. Groq Cloud Free Tier (`https://console.groq.com/keys` — LPU Ultra-Low Latency)
- `llama-3.3-70b-versatile` — **Llama 3.3 70B Versatile** (128K context)
- `meta-llama/llama-4-scout-17b-16e-instruct` — **Llama 4 Scout 17B 16E** (131K context)
- `openai/gpt-oss-120b` — **GPT-OSS 120B** (128K context — complex ITR & GST audit reasoning)
- `openai/gpt-oss-20b` — **GPT-OSS 20B** (128K context — ultra-fast JSON extraction)
- `qwen/qwen3-32b` — **Qwen 3 32B** (128K context — structured accounting math)
- `llama-3.1-8b-instant` — **Llama 3.1 8B Instant** (128K context — sub-200ms POS voice parsing)

### 2. Google AI Studio Free Tier (`https://aistudio.google.com/apikey` — 1M Token Context)
- `gemini-2.5-flash` — **Gemini 2.5 Flash** (1M context)
- `gemini-2.5-flash-lite` — **Gemini 2.5 Flash-Lite** (1M context — highest free daily request quota)
- `gemini-3.1-flash-lite-preview` — **Gemini 3.1 Flash-Lite** (1M context)
- `gemini-3.5-flash-lite` — **Gemini 3.5 Flash-Lite** (1M context)
- `gemini-3.6-flash` — **Gemini 3.6 Flash** (1M context)
- `gemini-3.8-flash` — **Gemini 3.8 Flash** (1M context)
- `gemma-4-31b-it` — **Gemma 4 31B Instruct** (128K context — open-weights dense model)
- `gemma-4-26b-a4b-it` — **Gemma 4 26B A4B MoE** (128K context — fast 4B active parameters)

### 3. Cloudflare Workers AI (`env.AI` Binding — Zero External API Key Needed!)
- `@cf/meta/llama-3.3-70b-instruct-fp8-fast` — **Llama 3.3 70B FP8 Fast** (10,000 free neurons/day)
- `@cf/meta/llama-4-scout-17b-16e-instruct` — **Llama 4 Scout 17B**
- `@cf/mistralai/mistral-small-3.1-24b-instruct` — **Mistral Small 3.1 24B**
- `@cf/deepseek-ai/deepseek-r1-distill-qwen-32b` — **DeepSeek R1 Distill Qwen 32B**
- `@cf/qwen/qwq-32b` — **Qwen QwQ 32B Reasoning**

### 4. OpenRouter Free Models (`https://openrouter.ai/settings/keys` — `:free` Suffix = `$0` Token Cost)
- `deepseek/deepseek-r1:free` — **DeepSeek R1 (`:free`)**
- `google/gemma-4-31b-it:free` — **Google Gemma 4 31B (`:free`)**
- `google/gemma-4-26b-a4b-it:free` — **Google Gemma 4 26B A4B (`:free`)**
- `mistralai/mistral-small-3.1-24b-instruct:free` — **Mistral Small 3.1 24B (`:free`)**
- `qwen/qwen-3.8-32b-instruct:free` — **Qwen 3.8 32B Instruct (`:free`)**
- `qwen/qwen-2.5-72b-instruct:free` — **Qwen 2.5 72B Instruct (`:free`)**
- `nvidia/llama-3.1-nemotron-nano-8b-v1:free` — **NVIDIA Nemotron 3 / Nano (`:free`)**
- `thudm/glm-4-9b-chat:free` — **GLM 4.7 / GLM-4 Flash (`:free`)**

---

## Important Free-Tier Limits & Production Best Practices

1. **When `$0/month` stays `$0/month`:** Side projects, MVPs, solo founders, CA client portals, and single/multi-counter retail or mandi shops easily stay under **100K Worker requests/day**, **5M D1 row reads/day**, **10 GB R2 storage**, and free daily LLM RPM/RPD caps.
2. **Automatic Graceful Fallbacks:** Both `src/utils/freeAiModels.js` and `cloudflare/worker.js` automatically retry fallback models (and fall back to deterministic offline parsing in Voice Billing) if any free-tier model hits a per-minute rate limit (`HTTP 429`) or preview model rename.
3. **Scaling Beyond Free Limits:** If your SaaS grows past 100K daily API requests or 5 GB SQLite data, Cloudflare Workers Paid starts at **`$5/month`** (10M requests + 25B D1 reads included) with zero code changes.
