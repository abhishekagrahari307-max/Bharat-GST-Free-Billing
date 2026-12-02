// ============================================================================
// Universal Free-Tier AI Models Catalog & Multi-Provider Router (v5.6.0)
// Supports 24+ Zero-Cost / Generous Free-Tier Models across:
//   1. Google Gemini AI Studio (Gemini 3.8/3.6/3.5/3.1/2.5 Flash & Gemma 4 31B / 26B A4B)
//   2. Groq LPU Free Tier (Llama 4 Scout, Llama 3.3 70B, GPT-OSS 120B/20B, QwQ 32B, Qwen 3)
//   3. Cloudflare Workers AI (10,000 free Neurons/day — zero external API key needed on Worker)
//   4. OpenRouter Free Tier (:free models — DeepSeek R1, Mistral Small 3.1, Qwen 3.8/2.5, Nemotron 3, GLM 4.7 Flash)
// NOTE: Keep free of ../store.js and ../components/* imports (Node test isolation).
// ============================================================================

import { parseVoiceTranscript } from './voiceBilling.js';
import { fetchJsonBounded, getAiDailyQuotaStatus, recordAiQuotaUsage } from './networkAndQuotaGuard.js';

async function requestAiJson(url, init, fetchImpl) {
  const quota = getAiDailyQuotaStatus();
  if (quota.exhausted) {
    throw new Error(`Daily free AI allowance reached (${quota.used}/${quota.limit}). Try Ask Munim for an offline answer, or continue tomorrow.`);
  }
  const bodyText = typeof init?.body === 'string' ? init.body : '';
  recordAiQuotaUsage({ estimatedTokens: Math.ceil(bodyText.length / 4) });
  return fetchJsonBounded(url, init, { timeoutMs: 30_000, maxBytes: 4 * 1024 * 1024, fetchImpl });
}

export const FREE_AI_SETTINGS_KEY = 'bharat_gst_free_ai_config_v1';

export const FREE_AI_PROVIDERS = [
  {
    id: 'groq',
    name: 'Groq Cloud (Free LPU Tier)',
    badge: 'Ultra-Fast · Free API Key',
    signupUrl: 'https://console.groq.com/keys',
    freeQuotaNote: 'Generous RPM/RPD free tier (~30 RPM, up to 14,400 req/day on select models), $0 credit card required.',
    requiresApiKey: true,
  },
  {
    id: 'gemini',
    name: 'Google AI Studio (Gemini & Gemma 4)',
    badge: '1M Context · Free Tier',
    signupUrl: 'https://aistudio.google.com/apikey',
    freeQuotaNote: 'Free tier in Google AI Studio for Gemini Flash / Flash-Lite & Gemma 4 open models.',
    requiresApiKey: true,
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare Workers AI (Edge)',
    badge: '10,000 Free Neurons/Day',
    signupUrl: 'https://dash.cloudflare.com/?to=/:account/ai/workers-ai',
    freeQuotaNote: '10,000 Neurons/day included free on Cloudflare Workers (`[ai] binding = "AI"` in wrangler.toml).',
    requiresApiKey: false,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (:free Community Tier)',
    badge: '20+ :free Open Models',
    signupUrl: 'https://openrouter.ai/settings/keys',
    freeQuotaNote: 'Zero-cost `:free` endpoints for DeepSeek R1, Mistral Small 3.1, Qwen, Nemotron 3 & GLM Flash.',
    requiresApiKey: true,
  },
];

export const FREE_AI_MODELS = [
  // ── Google Gemini & Gemma 4 ──────────────────────────────────────────────
  {
    id: 'gemini-3.8-flash',
    fallbackModelIds: ['gemini-2.5-flash', 'gemini-2.5-flash-lite'],
    provider: 'gemini',
    family: 'Google Gemini',
    label: 'Gemini 3.8 Flash',
    bestFor: 'Fast Hinglish GST billing, OCR cleanup & CA explanations',
    contextWindow: '1M',
  },
  {
    id: 'gemini-3.6-flash',
    fallbackModelIds: ['gemini-2.5-flash', 'gemini-2.5-flash-lite'],
    provider: 'gemini',
    family: 'Google Gemini',
    label: 'Gemini 3.6 Flash',
    bestFor: 'Balanced reasoning, GSTR-2B mismatch & ITR-3/4 Q&A',
    contextWindow: '1M',
  },
  {
    id: 'gemini-3.5-flash-lite',
    fallbackModelIds: ['gemini-2.5-flash-lite'],
    provider: 'gemini',
    family: 'Google Gemini',
    label: 'Gemini 3.5 Flash-Lite',
    bestFor: 'High-volume voice-to-invoice parsing at ultra-low latency',
    contextWindow: '1M',
  },
  {
    id: 'gemini-3.1-flash-lite',
    fallbackModelIds: ['gemini-2.5-flash-lite'],
    provider: 'gemini',
    family: 'Google Gemini',
    label: 'Gemini 3.1 Flash-Lite',
    bestFor: 'Lightweight HSN lookup & WhatsApp order extraction',
    contextWindow: '1M',
  },
  {
    id: 'gemini-2.5-flash-lite',
    fallbackModelIds: ['gemini-2.5-flash'],
    provider: 'gemini',
    family: 'Google Gemini',
    label: 'Gemini 2.5 Flash-Lite',
    bestFor: 'Rock-solid GA free-tier workhorse with high daily request quota',
    contextWindow: '1M',
  },
  {
    id: 'gemini-2.5-flash',
    fallbackModelIds: ['gemini-2.5-flash-lite'],
    provider: 'gemini',
    family: 'Google Gemini',
    label: 'Gemini 2.5 Flash',
    bestFor: 'Multimodal GST invoice analysis & structured JSON extraction',
    contextWindow: '1M',
  },
  {
    id: 'gemma-4-31b-it',
    fallbackModelIds: ['gemma-3-27b-it', 'gemini-2.5-flash-lite'],
    provider: 'gemini',
    family: 'Gemma 4',
    label: 'Gemma 4 31B',
    bestFor: 'Dense 31B open-weights model for Hindi/English accounting tasks',
    contextWindow: '128K',
  },
  {
    id: 'gemma-4-26b-a4b-it',
    fallbackModelIds: ['gemma-3-27b-it', 'gemini-2.5-flash-lite'],
    provider: 'gemini',
    family: 'Gemma 4',
    label: 'Gemma 4 26B A4B (MoE)',
    bestFor: 'Fast 4B-active MoE open model for instant POS & stock queries',
    contextWindow: '128K',
  },

  // ── Groq LPU Free Tier ───────────────────────────────────────────────────
  {
    id: 'meta-llama/llama-4-scout-17b-16e-instruct',
    fallbackModelIds: ['llama-3.3-70b-versatile'],
    provider: 'groq',
    family: 'Meta Llama 4',
    label: 'Llama 4 Scout (17B×16E)',
    bestFor: 'Sub-second Hinglish voice invoice JSON extraction on Groq LPU',
    contextWindow: '131K',
  },
  {
    id: 'llama-3.3-70b-versatile',
    fallbackModelIds: ['meta-llama/llama-4-scout-17b-16e-instruct'],
    provider: 'groq',
    family: 'Meta Llama 3.3',
    label: 'Llama 3.3 70B Versatile',
    bestFor: 'High-accuracy GST/ITR statutory advice & multi-item parsing',
    contextWindow: '128K',
  },
  {
    id: 'openai/gpt-oss-120b',
    fallbackModelIds: ['openai/gpt-oss-20b', 'llama-3.3-70b-versatile'],
    provider: 'groq',
    family: 'GPT-OSS',
    label: 'GPT-OSS 120B',
    bestFor: 'Flagship open-weight reasoning for complex CA & tax workflows',
    contextWindow: '128K',
  },
  {
    id: 'openai/gpt-oss-20b',
    fallbackModelIds: ['llama-3.3-70b-versatile'],
    provider: 'groq',
    family: 'GPT-OSS',
    label: 'GPT-OSS 20B',
    bestFor: 'Fast, low-latency tool calling & structured invoice line parsing',
    contextWindow: '128K',
  },
  {
    id: 'qwen-qwq-32b',
    fallbackModelIds: ['qwen/qwen3-32b', 'llama-3.3-70b-versatile'],
    provider: 'groq',
    family: 'Qwen / QwQ',
    label: 'QwQ 32B (Reasoning)',
    bestFor: 'Step-by-step tax math, Sec 44AD vs ITR-3 comparison & audit checks',
    contextWindow: '128K',
  },
  {
    id: 'qwen/qwen3-32b',
    fallbackModelIds: ['llama-3.3-70b-versatile'],
    provider: 'groq',
    family: 'Qwen 3',
    label: 'Qwen 3 32B',
    bestFor: 'Multilingual Indian business chat & ledger classification',
    contextWindow: '128K',
  },

  // ── Cloudflare Workers AI (Zero External API Key Needed on Worker) ───────
  {
    id: '@cf/meta/llama-4-scout-17b-16e-instruct',
    fallbackModelIds: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
    provider: 'cloudflare',
    family: 'Meta Llama 4',
    label: 'Llama 4 Scout (Workers AI)',
    bestFor: 'Runs natively inside your Cloudflare Worker (10k free neurons/day)',
    contextWindow: '128K',
  },
  {
    id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    fallbackModelIds: ['@cf/mistralai/mistral-small-3.1-24b-instruct'],
    provider: 'cloudflare',
    family: 'Meta Llama 3.3',
    label: 'Llama 3.3 70B FP8 Fast (Workers AI)',
    bestFor: 'Zero-key serverless edge AI for GST & invoice automation',
    contextWindow: '128K',
  },
  {
    id: '@cf/deepseek-ai/deepseek-r1-distill-qwen-32b',
    fallbackModelIds: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
    provider: 'cloudflare',
    family: 'DeepSeek R1',
    label: 'DeepSeek R1 Distill Qwen 32B (Workers AI)',
    bestFor: 'Edge chain-of-thought reasoning for tax & reconciliation',
    contextWindow: '64K',
  },
  {
    id: '@cf/mistralai/mistral-small-3.1-24b-instruct',
    fallbackModelIds: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
    provider: 'cloudflare',
    family: 'Mistral Small 3.1',
    label: 'Mistral Small 3.1 24B (Workers AI)',
    bestFor: 'Fast European/Global & Indian GST structured text generation',
    contextWindow: '128K',
  },
  {
    id: '@cf/qwen/qwq-32b',
    fallbackModelIds: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
    provider: 'cloudflare',
    family: 'QwQ',
    label: 'QwQ 32B (Workers AI)',
    bestFor: 'Serverless quantitative tax & profit-margin reasoning',
    contextWindow: '64K',
  },

  // ── OpenRouter :free Community Models ────────────────────────────────────
  {
    id: 'deepseek/deepseek-r1:free',
    fallbackModelIds: ['mistralai/mistral-small-3.1-24b-instruct:free'],
    provider: 'openrouter',
    family: 'DeepSeek R1',
    label: 'DeepSeek R1 (:free)',
    bestFor: 'Full DeepSeek R1 reasoning model at $0/token via OpenRouter',
    contextWindow: '128K',
  },
  {
    id: 'mistralai/mistral-small-3.1-24b-instruct:free',
    fallbackModelIds: ['qwen/qwen-2.5-72b-instruct:free'],
    provider: 'openrouter',
    family: 'Mistral Small 3.1',
    label: 'Mistral Small 3.1 24B (:free)',
    bestFor: 'Clean instruction following & JSON output at $0 cost',
    contextWindow: '96K',
  },
  {
    id: 'qwen/qwen-3.8-32b-instruct:free',
    fallbackModelIds: ['qwen/qwen-2.5-72b-instruct:free'],
    provider: 'openrouter',
    family: 'Qwen 3.8',
    label: 'Qwen 3.8 32B Instruct (:free)',
    bestFor: 'Next-gen Qwen 3.8 multilingual & tabular accounting extraction',
    contextWindow: '128K',
  },
  {
    id: 'qwen/qwen-2.5-72b-instruct:free',
    fallbackModelIds: ['mistralai/mistral-small-3.1-24b-instruct:free'],
    provider: 'openrouter',
    family: 'Qwen 2.5',
    label: 'Qwen 2.5 72B Instruct (:free)',
    bestFor: 'Proven 72B flagship open model for GST & ledger JSON generation',
    contextWindow: '128K',
  },
  {
    id: 'nvidia/llama-3.3-nemotron-super-49b-v1:free',
    fallbackModelIds: ['deepseek/deepseek-r1:free'],
    provider: 'openrouter',
    family: 'NVIDIA Nemotron 3',
    label: 'NVIDIA Nemotron 3 Super (:free)',
    bestFor: 'High-efficiency enterprise agentic reasoning & audit checks',
    contextWindow: '128K',
  },
  {
    id: 'thudm/glm-4.7-flash:free',
    fallbackModelIds: ['mistralai/mistral-small-3.1-24b-instruct:free'],
    provider: 'openrouter',
    family: 'GLM 4.7 Flash',
    label: 'GLM 4.7 Flash (:free)',
    bestFor: 'Ultra-lightweight multilingual chat & quick HSN suggestions',
    contextWindow: '128K',
  },
];

export function getModelsByProvider(providerId) {
  return FREE_AI_MODELS.filter((m) => m.provider === providerId);
}

export function readFreeAiSettings() {
  const defaults = {
    provider: 'groq',
    model: 'meta-llama/llama-4-scout-17b-16e-instruct',
    routeViaWorker: false,
    workerBaseUrl: '',
    apiKeys: {
      groq: '',
      gemini: '',
      openrouter: '',
    },
  };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const saved = JSON.parse(localStorage.getItem(FREE_AI_SETTINGS_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return defaults;
    return {
      ...defaults,
      ...saved,
      apiKeys: { ...defaults.apiKeys, ...(saved.apiKeys || {}) },
    };
  } catch {
    return defaults;
  }
}

export function saveFreeAiSettings(next) {
  const clean = {
    provider: String(next?.provider || 'groq'),
    model: String(next?.model || 'meta-llama/llama-4-scout-17b-16e-instruct'),
    routeViaWorker: Boolean(next?.routeViaWorker),
    workerBaseUrl: String(next?.workerBaseUrl || '').trim().replace(/\/+$/, ''),
    apiKeys: {
      groq: String(next?.apiKeys?.groq || '').trim(),
      gemini: String(next?.apiKeys?.gemini || '').trim(),
      openrouter: String(next?.apiKeys?.openrouter || '').trim(),
    },
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FREE_AI_SETTINGS_KEY, JSON.stringify(clean));
    }
  } catch { /* ignore quota */ }
  return clean;
}

function stripReasoningTags(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

async function callDirectProviderOnce({ provider, model, messages, apiKey, workerBaseUrl, temperature = 0.2, maxTokens = 900, fetchImpl = fetch }) {
  if (provider === 'cloudflare') {
    const base = String(workerBaseUrl || '').replace(/\/+$/, '');
    const endpoint = `${base}/api/ai/chat`;
    const { response: resp, data } = await requestAiJson(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'cloudflare', model, messages, temperature, maxTokens }),
    }, fetchImpl);
    if (!resp.ok || data?.ok === false) {
      throw new Error(data?.error || `Cloudflare Worker AI HTTP ${resp.status}`);
    }
    return { provider: 'cloudflare', model: data.model || model, text: stripReasoningTags(data.text) };
  }

  if (!apiKey) {
    throw new Error(`Paste your free ${provider.toUpperCase()} API key first (or switch to Cloudflare Workers AI).`);
  }

  if (provider === 'groq') {
    const { response: resp, data } = await requestAiJson('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
    }, fetchImpl);
    if (!resp.ok) throw new Error(data?.error?.message || `Groq HTTP ${resp.status}`);
    return { provider: 'groq', model, text: stripReasoningTags(data?.choices?.[0]?.message?.content || '') };
  }

  if (provider === 'gemini') {
    const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '') }],
      }));
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const { response: resp, data } = await requestAiJson(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(systemMsg ? { systemInstruction: { parts: [{ text: systemMsg }] } } : {}),
        contents: contents.length ? contents : [{ role: 'user', parts: [{ text: 'Hello' }] }],
        generationConfig: { temperature, maxOutputTokens: maxTokens },
      }),
    }, fetchImpl);
    if (!resp.ok) throw new Error(data?.error?.message || `Gemini HTTP ${resp.status}`);
    const raw = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    return { provider: 'gemini', model, text: stripReasoningTags(raw) };
  }

  if (provider === 'openrouter') {
    const { response: resp, data } = await requestAiJson('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
    }, fetchImpl);
    if (!resp.ok) throw new Error(data?.error?.message || `OpenRouter HTTP ${resp.status}`);
    return { provider: 'openrouter', model, text: stripReasoningTags(data?.choices?.[0]?.message?.content || '') };
  }

  throw new Error(`Unsupported provider: ${provider}`);
}

/**
 * Invokes the chosen Free AI model with automatic fallback across `fallbackModelIds`
 * if a preview tag or free-tier RPM window returns an error.
 */
export async function invokeFreeAiChat({
  messages,
  settings = null,
  temperature = 0.2,
  maxTokens = 900,
  fetchImpl = fetch,
} = {}) {
  const cfg = settings || readFreeAiSettings();
  const provider = cfg.provider || 'groq';
  const catalogEntry = FREE_AI_MODELS.find((m) => m.id === cfg.model && m.provider === provider)
    || FREE_AI_MODELS.find((m) => m.provider === provider);
  const primaryModel = cfg.model || catalogEntry?.id || 'llama-3.3-70b-versatile';
  const candidateModels = [primaryModel, ...(catalogEntry?.fallbackModelIds || [])].filter(
    (v, idx, arr) => v && arr.indexOf(v) === idx
  );
  const apiKey = cfg.apiKeys?.[provider] || '';

  if (cfg.routeViaWorker && provider !== 'cloudflare') {
    const base = String(cfg.workerBaseUrl || '').replace(/\/+$/, '');
    const { response: resp, data } = await requestAiJson(`${base}/api/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'X-AI-Api-Key': apiKey } : {}),
      },
      body: JSON.stringify({
        provider,
        model: primaryModel,
        fallbacks: candidateModels.slice(1).map((m) => ({ provider, model: m })),
        messages,
        temperature,
        maxTokens,
      }),
    }, fetchImpl);
    if (!resp.ok || data?.ok === false) {
      throw new Error(data?.error || `Worker AI proxy HTTP ${resp.status}`);
    }
    return { provider: data.provider || provider, model: data.model || primaryModel, text: stripReasoningTags(data.text) };
  }

  let lastErr = null;
  for (const modelId of candidateModels) {
    try {
      return await callDirectProviderOnce({
        provider,
        model: modelId,
        messages,
        apiKey,
        workerBaseUrl: cfg.workerBaseUrl,
        temperature,
        maxTokens,
        fetchImpl,
      });
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Free AI call failed.');
}

/**
 * Parses messy Hinglish / Hindi / WhatsApp / Voice text into structured GST invoice items
 * using the configured Free AI model, falling back cleanly to deterministic offline regex.
 */
export async function parseInvoiceWithFreeAi(
  transcript,
  { products = [], clients = [], defaultGst = 18, settings = null, fetchImpl = fetch } = {}
) {
  const cleanText = String(transcript || '').trim();
  if (!cleanText) return { clientName: '', matchedClient: null, items: [], unparsed: [], source: 'empty' };

  const productHints = products
    .slice(0, 30)
    .map((p) => `${p.name} (HSN:${p.hsn || ''}, ₹${p.sellingPrice ?? p.price ?? 0}, GST:${p.gstRate ?? p.taxPercent ?? defaultGst}%)`)
    .join('; ');
  const systemPrompt =
    'You are an Indian GST Billing parser. Convert the user Hinglish/Hindi/English order into ONLY valid JSON with shape: ' +
    '{"clientName":"","items":[{"description":"","hsn":"","quantity":1,"unit":"Nos","rate":0,"gstRate":18}]}. ' +
    'Allowed GST slabs: 0, 5, 12, 18, 28, 40. Do not wrap in markdown fences if possible.';

  let aiError = '';
  try {
    const res = await invokeFreeAiChat({
      settings,
      temperature: 0.1,
      maxTokens: 700,
      fetchImpl,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Known catalog: ${productHints || 'None'}\nOrder text: ${cleanText}` },
      ],
    });
    const jsonMatch = res.text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const items = (Array.isArray(parsed.items) ? parsed.items : [])
        .filter((it) => it && String(it.description || it.name || '').trim())
        .map((it) => {
          const rawDesc = String(it.description || it.name || '').trim();
          const savedProd = products.find((p) => {
            const pName = String(p?.name || '').toLowerCase();
            const qName = rawDesc.toLowerCase();
            return pName && (pName.includes(qName) || qName.includes(pName));
          });
          const rawGst = Number(it.gstRate ?? it.taxPercent ?? savedProd?.gstRate ?? savedProd?.taxPercent ?? defaultGst);
          const validGst = [0, 0.1, 0.25, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40].includes(rawGst) ? rawGst : defaultGst;
          const rawRate = Number(it.rate);
          const finalRate = Number.isFinite(rawRate) && rawRate > 0
            ? rawRate
            : Number(savedProd?.sellingPrice ?? savedProd?.price ?? savedProd?.rate ?? 0);
          return {
            description: savedProd?.name || rawDesc,
            hsn: String(it.hsn || savedProd?.hsn || savedProd?.hsnCode || '').replace(/\D/g, '').slice(0, 8),
            quantity: Math.max(0.01, Number(it.quantity) || 1),
            unit: String(it.unit || savedProd?.unit || 'Nos').trim(),
            rate: Math.max(0, finalRate),
            discount: Math.max(0, Number(it.discount) || 0),
            gstRate: validGst,
            matchedFromCatalog: Boolean(savedProd),
          };
        });
      const cName = String(parsed.clientName || '').trim();
      const matchedClient = cName
        ? clients.find((c) => {
            const cn = String(c?.name || '').toLowerCase();
            const qn = cName.toLowerCase();
            return cn && (cn.includes(qn) || qn.includes(cn));
          }) || null
        : null;
      if (items.length > 0 || cName) {
        return {
          clientName: matchedClient?.name || cName,
          matchedClient,
          items,
          unparsed: [],
          source: 'free-ai',
          provider: res.provider,
          model: res.model,
        };
      }
    }
  } catch (err) {
    aiError = err?.message || 'Free AI request failed';
  }

  const offline = parseVoiceTranscript(cleanText, { products, clients, defaultGst });
  return { ...offline, source: 'offline-regex', aiError };
}

/**
 * Answers GST, GSTR-1/3B, ITR-3/4 (Sec 44AD), Sec 40A(3), Sec 269ST, MSME 43B(h) & Cash-Flow questions.
 */
export async function askAiCaMunim(question, { summaryContext = {}, settings = null, fetchImpl = fetch } = {}) {
  const systemPrompt =
    'You are Bharat AI CA Munim — an expert Indian GST & Income Tax assistant (CGST Act, NIC e-Way Bill, GSTR-1/3B V3.2.4, ITR-3/4 Sec 44AD ₹3Cr/₹2Cr 6%/8%, Sec 40A(3) ₹10k cash limit, Sec 269ST ₹2L cash receipt limit, MSMED Sec 43B(h) 45-day rule). ' +
    'Reply concisely and practically in clear Hinglish/English with exact section numbers.';
  const ctxLine = JSON.stringify(summaryContext || {});
  return invokeFreeAiChat({
    settings,
    temperature: 0.25,
    maxTokens: 800,
    fetchImpl,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Business Snapshot: ${ctxLine}\n\nQuestion: ${String(question || '').trim()}` },
    ],
  });
}
