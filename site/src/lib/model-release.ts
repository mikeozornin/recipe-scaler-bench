import type { Run } from './types';
import { baseModel, modelGroups } from './model-groups';

/**
 * Model release dates (YYYY-MM-DD) for sorting runs by model age.
 * Prefer official announce dates; OpenRouter listing date as fallback.
 * Keys are lowercase substrings matched against the run's model string
 * (longest key wins). Unknown / router modes return null → sorted last.
 * Every run model needs a date unless it is a Stealth model or in UNDATED_MODELS,
 * otherwise the build fails (see assertRunsDated).
 */
const MODEL_RELEASE_DATES: Record<string, string> = {
  // Anthropic (Wikipedia / Anthropic)
  'sonnet 4.5': '2025-09-29',
  'sonnet 5.5': '2026-09-28', // anthropic.com/claude-sonnet-5-5
  'haiku 4.5': '2025-10-15',
  'haiku 5.5': '2026-10-07', // anthropic.com/claude-haiku-5-5
  'opus 4.6': '2026-02-05',
  'opus 4.7': '2026-04-16',
  'opus 4.8': '2026-05-28',
  'fable 5.1': '2026-09-01', // anthropic.com — Fable 5.1 / Mythos 5.1 launch
  'fable 5.2': '2026-11-09', // release date confirmed by user in chat
  'fable 5': '2026-06-09',
  'sonnet 5.6': '2026-12-21', // anthropic.com/claude-opus-5-6-and-sonnet-5-6
  'opus 5.6': '2026-12-21', // anthropic.com/claude-opus-5-6-and-sonnet-5-6
  'opus 5.5': '2026-09-22', // anthropic.com/claude-opus-5-5
  'opus 5': '2026-07-24',

  // OpenAI (announce / Wikipedia)
  'gpt-6 astra': '2026-09-03', // openai.com/index/gpt-6-astra — limited 3 Sep, GA 4 Sep
  'gpt 6 astra': '2026-09-03',
  'gpt 6 sol': '2026-09-22', // openai.com GPT-6 family update; system card appendix
  'gpt-6 sol': '2026-09-22',
  'gpt 6 luna': '2026-09-22', // openai.com/index/introducing-gpt-6-sol-and-luna
  'gpt-6 luna': '2026-09-22',
  'gpt 5.4': '2026-03-05',
  'gpt 5.5': '2026-04-24',
  'gpt 5.6 sol': '2026-07-09',
  'gpt 5.6': '2026-07-09',
  'gpt 6.3 astra': '2026-12-11', // openai.com/index/introducing-gpt-6-3-astra/
  'gpt-6.3 astra': '2026-12-11',
  'gpt 6.2 astra': '2026-11-17',
  'gpt-6.2 astra': '2026-11-17',
  'gpt 6.2 sol': '2026-11-17', // openai.com/index/introducing-gpt-6-2-astra-sol/
  'gpt-6.2 sol': '2026-11-17',
  'gpt 6.1 sol': '2026-09-29', // techcrunch.com/2026/09/29/openai-launches-gpt-6-1-sol — DevDay 29 Sep; openrouter.ai listing
  'gpt-6.1 sol': '2026-09-29',
  'gpt 6.1 terra': '2026-10-26', // deploymentsafety.openai.com addendum "Published October 26, 2026"; bleepingcomputer.com 26 Oct 2026
  'gpt-6.1 terra': '2026-10-26',

  // Google
  'gemini 4 helium': '2026-12-18', // openrouter.ai / Google release 2026-12-18 (as Gemini Helium)
  'gemini helium': '2026-12-18',
  'gemini 4 neon': '2026-11-18', // openrouter.ai listing (google/gemini-4-neon); official announce not found
  'gemini neon': '2026-11-18',
  'gemini 4 hydrogen': '2026-11-12', // openrouter.ai listing (google/gemini-4-hydrogen); official announce not found
  'gemini hydrogen': '2026-11-12',
  'gemini 4 carbon': '2026-11-10', // openrouter.ai listing (google/gemini-4-carbon); official announce not found
  'gemini carbon': '2026-11-10',
  'gemini 4 argon': '2026-09-30', // blog.google — Introducing Gemini 4 Argon (Fairwind); public GA 2026-10-13
  'gemini-4-argon': '2026-09-30',
  'gemini 3.8 flash': '2026-09-02', // blog.google — Introducing Gemini 3.8 Flash and 3.8 Flash Cyber
  'gemini 3.1 pro': '2026-02-19',
  'gemini 3.5 flash': '2026-05-19',

  // xAI (x.ai/news)
  'grok 4.7': '2026-09-21',
  'grok 4.6': '2026-08-12', // x.ai/news/grok-4-6
  'grok 4.3': '2026-04-30',
  'grok 4.5': '2026-07-08',
  'grok build 0.1': '2026-05-20',
  'grok build': '2026-05-20',

  // Z.ai (z.ai/blog)
  'glm 5.4': '2026-11-23', // release date confirmed by user in chat
  'glm 5.3 flash': '2026-08-26', // z.ai/blog/glm-5.3-flash
  'glm 5.3': '2026-08-14', // z.ai/blog/glm-5.3 (Max same family)
  'glm 5.1': '2026-04-07',

  // DeepSeek
  'deepseek v4.1 flash 1214': '2026-12-14',
  'deepseek 4.1 1214': '2026-12-14', // user-confirmed release date (2026-12-14)
  'deepseek 4.1': '2026-12-14',
  'deepseek v4.1 flash 1017': '2026-10-17', // 1017 snapshot, user-confirmed release date
  'deepseek v4.1 flash': '2026-09-10', // deepseek.com/news/deepseek-v4-1-flash
  'deepseek v4 pro': '2026-04-24',
  'deepseek v4': '2026-04-24',

  // Qwen / Alibaba
  'qwen 3.5 397': '2026-02-16',
  'qwen 3.5': '2026-02-16',
  'qwen 3.6 max': '2026-04-27',
  'qwen 3.6': '2026-04-27',
  'qwen 3.7 max': '2026-05-21',
  'qwen 3.7': '2026-05-21',
  'qwen 4 max': '2026-11-11', // Qwen4-Max preview on Alibaba Token Plan — first usable Qwen 4 (Apsara Sep 22 was announce-only)
  'qwen 4': '2026-11-11',

  // Moonshot
  'kimi 2.8': '2026-09-11', // kimi.com/code/docs — K2.8 Preview in Kimi Code
  'kimi k2.8': '2026-09-11',
  'kimi 2.6': '2026-04-20',
  'kimi k2.6': '2026-04-20',
  'kimi k3': '2026-07-16',
  'kimi k3.1 pro': '2026-10-23',
  'kimi 3.1 pro': '2026-10-23', // kimi.com/docs/kimi-code/whats-new — K3.1 Pro Series launch
  'kimi 3.1': '2026-10-23',
  'kimi k3.2 flash': '2026-12-25', // OpenRouter listing (no vendor announce yet)
  'kimi k3.2': '2026-12-25',
  'kimi 3.2 flash': '2026-12-25',
  'kimi 3.2': '2026-12-25',

  // Xiaomi
  'mimo v2.6 pro': '2026-09-21', // runtimewire / Xiaomi MiMo-V2.6 open-source
  'mimo 2.6 pro': '2026-09-21',
  'mimo v2.5 pro': '2026-04-22',
  'mimo v2.5': '2026-04-22',

  // MiniMax
  'minimax m4': '2026-12-03', // github.com/MiniMax-AI/MiniMax-M4 + arXiv 2612.11484, 3 Dec 2026; openrouter.ai listing
  'minimax-m4': '2026-12-03',
  'minimax 2.7': '2026-03-18',
  'minimax m2.7': '2026-03-18',
  'minimax m3.1 flash': '2026-10-19', // minimax.io/blog/minimax-m31f — M3.1 Flash announce
  'minimax m3.1': '2026-10-19',
  'minimax m3': '2026-05-31',
  'minimax 3': '2026-05-31',

  // NVIDIA
  'nemotron 3 ultra': '2026-06-04',

  // SubQ (docs.subq.ai/using-the-api/release-notes)
  'subq savant 1.4': '2026-12-02', // public preview announce (early access was 2026-11-11)
  'savant 1.4': '2026-12-02',
  'subq savant 1.5': '2026-12-21', // OpenRouter listing (no vendor announce yet)
  'savant 1.5': '2026-12-21',

  // Tencent
  'hy4.1 flash': '2026-12-24', // OpenRouter listing (no vendor announce yet)
  'hy4.1': '2026-12-24',
  'hy4 flash': '2026-11-16', // hy.tencent.ai/research/hy4-flash — Introducing Hy4 flash
  'hy4 preview': '2026-08-28',
  hy4: '2026-11-04',
  'hy3 preview': '2026-04-22',
  hy3: '2026-04-22',

  // Meituan
  'longcat 2.5': '2026-09-25', // longcat.chat/platform/docs ChangeLog — Version 2026-09-25
  'longcat-2.5': '2026-09-25',
  'longcat 2.0': '2026-06-30', // tech.meituan.com/2026/06/30/LongCat2.0 + longcat.ai blog
  'longcat-2.0': '2026-06-30',
  longcat: '2026-06-30',

  // Cursor (Composer blog)
  'composer 2.5': '2026-05-18',
  'composer 2': '2026-03-19',
  'space bunny alpha': '2026-09-23', // user-confirmed release date (2026-09-23)
  'space bunny': '2026-09-23',

  // Meta
  'muse wonder': '2026-10-12', // about.fb.com/news/2026/10/introducing-muse-wonder-models
  'muse spark 1.3': '2026-09-02', // research.meta.ai/blog/introducing-muse-spark-1-3
  'muse spark': '2026-09-02',
  'muse ember 1.1': '2026-12-08', // openrouter.ai listing (meta/muse-ember-1.1:free); no vendor announce found
  'muse ember 1.0': '2026-11-09', // models.dev / openrouter.ai listing

  // Vercel (vercel.com/changelog)
  'pixel-canary': '2026-09-25', // vercel.com/changelog/pixel-canary-is-now-available-in-stealth-for-free-on-ai-gateway
  'pixel canary': '2026-09-25',

  // OpenCode Zen stealth (cat-jam-free; no vendor announce, date = public catalog listing per X post)
  'cat jam': '2026-10-13',
  'cat-jam': '2026-10-13',
  'beam max': '2026-10-16', // stealth; release date per user
  beam: '2026-10-16',
  'tidepool alpha': '2026-11-18', // models.dev providers/opencode/models/tidepool-alpha-free.toml release_date
  tidepool: '2026-11-18',

  // inclusionAI (OpenRouter listing; no vendor announce found)
  'ling 3.1 flash': '2026-10-02',
  'ling 3.1': '2026-10-02',

  // StepFun (user-confirmed release date 2026-09-16)
  'step 5 preview free': '2026-09-16',
  'step 5 preview': '2026-09-16',
  'step 5': '2026-09-16',

  // Mistral (mistral.ai announce; marktechpost.com/2026/10/06 — public preview)
  'mistral 5 flash': '2026-12-17', // legal.mistral.ai/ai-governance/models/mistral-5-flash/
  'mistral 5': '2026-12-17',
  'mistral large 4': '2026-10-06',
  'mistral-large-4': '2026-10-06',

  // Grok Bot
  'some model': '2026-09-22', // Grok Bot run (placeholder model name, dated like Opus 5.5 per Mike)

  // Recursive (openrouter.ai/recursive/flint-v1.0:free; several reviews give the same 2026-10-21 release date)
  'flint v1.0': '2026-10-21',
  flint: '2026-10-21',

  // Thinking Machines (openrouter.ai listing; no vendor announce found)
  'inkling 2 small': '2026-11-10',
  'inkling 2': '2026-11-10',
  // Inkling 2 Mini — release date given by Mike in chat
  'inkling 2 mini': '2026-11-20',

  // Sber (giga.chat/blog/posts/gigachat-4 — official announce; HF weights repos created 2026-11-20)
  'gigachat4-708b-a41b': '2026-11-26',
  'gigachat 4': '2026-11-26',
  gigachat4: '2026-11-26',

  // Amazon (aws.amazon.com/about-aws/whats-new/2026/11/amazon-ergo-open-weight-foundation-model-amazon-bedrock — "Amazon Ergo open weight
  // foundation model is now available on Amazon Bedrock", 1 Dec 2026; openrouter.ai listing amazon/ergo-1.0 same day)
  'amazon ergo 1.0': '2026-12-01',
  'amazon ergo': '2026-12-01',
};

/** Keys sorted longest-first so more specific families win. */
const RELEASE_KEYS = Object.keys(MODEL_RELEASE_DATES).sort((a, b) => b.length - a.length);

/** Normalize model name for matching (lowercase, drop parentheses). */
function normalizeModelLabel(model: string): string {
  return model
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Resolve release date for a run model string, or null if unknown
 * (Auto / Default / router modes, etc.).
 */
export function getModelReleaseDate(model: string): string | null {
  const n = normalizeModelLabel(model);
  // Agent router / opaque defaults — not real model releases
  if (
    n === 'auto' ||
    n === 'default' ||
    n.startsWith('default ')
  ) {
    return null;
  }
  for (const key of RELEASE_KEYS) {
    if (n.includes(key)) return MODEL_RELEASE_DATES[key];
  }
  return null;
}

/** Router modes with no model release behind them. Stealth models are allowed without a date too. */
const UNDATED_MODELS = new Set(['Auto', 'Default']);

/** Fails the build when a run's model has no release date, so model-age sorting stays honest. */
export function assertRunsDated(list: Pick<Run, 'id' | 'model'>[]): void {
  const missing = list.filter((r) => {
    if (getModelReleaseDate(r.model)) return false;
    return !UNDATED_MODELS.has(baseModel(r.model)) && modelGroups(r.model).lab !== 'Stealth';
  });
  if (missing.length) {
    const lines = missing.map((r) => `  ${r.id}: "${r.model}"`).join('\n');
    throw new Error(
      `Models without release date in MODEL_RELEASE_DATES (site/src/lib/model-release.ts):\n${lines}\n` +
        'Add a lowercase key with the YYYY-MM-DD announce date (OpenRouter listing as fallback).',
    );
  }
}

/** Epoch ms for compare; null → sorted last. */
export function modelReleaseTimestamp(model: string): number | null {
  const d = getModelReleaseDate(model);
  if (!d) return null;
  const t = Date.parse(d + 'T00:00:00Z');
  return Number.isFinite(t) ? t : null;
}
