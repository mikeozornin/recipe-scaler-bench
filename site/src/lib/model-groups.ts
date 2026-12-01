import type { Run } from './types';

export type GroupKind = 'lab' | 'family' | 'model';
export const GROUP_KINDS: GroupKind[] = ['lab', 'family', 'model'];

/**
 * Model name without provider / run suffixes: «Opus 4.7 (OpenRouter)», «Grok 4.6 (2)»
 * and «GLM 5.3 (z.ai coding plan)» → «Opus 4.7», «Grok 4.6», «GLM 5.3».
 */
export function baseModel(model: string): string {
  let m = model.trim();
  while (/\s*\([^)]*\)$/.test(m)) m = m.replace(/\s*\([^)]*\)$/, '');
  return m;
}

/**
 * Family and lab per base model. A model missing here (stealth models, router modes)
 * is its own family and its own lab.
 */
const MODEL_GROUPS: Record<string, [family: string, lab: string]> = {
  'Opus 4.6': ['Opus', 'Anthropic'],
  'Opus 4.7': ['Opus', 'Anthropic'],
  'Opus 4.8': ['Opus', 'Anthropic'],
  'Opus 5': ['Opus', 'Anthropic'],
  'Opus 5.5': ['Opus', 'Anthropic'],
  'Sonnet 4.5': ['Sonnet', 'Anthropic'],
  'Sonnet 5.5': ['Sonnet', 'Anthropic'],
  'Haiku 4.5': ['Haiku', 'Anthropic'],
  'Haiku 5.5': ['Haiku', 'Anthropic'],
  'Fable 5': ['Fable', 'Anthropic'],
  'Fable 5.1': ['Fable', 'Anthropic'],
  'Fable 5.2': ['Fable', 'Anthropic'],

  'GPT 5.4': ['GPT', 'OpenAI'],
  'GPT 5.5': ['GPT', 'OpenAI'],
  'GPT 5.6 Sol': ['GPT Sol', 'OpenAI'],
  'GPT 6 Sol': ['GPT Sol', 'OpenAI'],
  'GPT 6.1 Sol': ['GPT Sol', 'OpenAI'],
  'GPT 6.2 Sol': ['GPT Sol', 'OpenAI'],
  'GPT 6 Astra': ['GPT Astra', 'OpenAI'],
  'GPT 6.2 Astra': ['GPT Astra', 'OpenAI'],
  'GPT 6 Luna': ['GPT Luna', 'OpenAI'],
  'GPT 6.1 Terra': ['GPT Terra', 'OpenAI'],

  'Gemini 3.1 Pro': ['Gemini Pro', 'Google'],
  'Gemini 3.5 Flash': ['Gemini Flash', 'Google'],
  'Gemini 3.8 Flash': ['Gemini Flash', 'Google'],
  'Gemini 4 Argon': ['Gemini 4', 'Google'],
  'Gemini 4 Hydrogen': ['Gemini 4', 'Google'],
  'Gemini 4 Neon': ['Gemini 4', 'Google'],
  'Gemini Carbon': ['Gemini 4', 'Google'],

  'GLM 5.1': ['GLM', 'Z.ai'],
  'GLM 5.3': ['GLM', 'Z.ai'],
  'GLM 5.4': ['GLM', 'Z.ai'],
  'GLM 5.3 Flash': ['GLM Flash', 'Z.ai'],

  'DeepSeek V4 Pro': ['DeepSeek Pro', 'DeepSeek'],
  'DeepSeek V4.1 Flash': ['DeepSeek Flash', 'DeepSeek'],
  'DeepSeek V4.1 Flash 1017': ['DeepSeek Flash', 'DeepSeek'],

  'Grok 4.3': ['Grok', 'xAI'],
  'Grok 4.5': ['Grok', 'xAI'],
  'Grok 4.6': ['Grok', 'xAI'],
  'Grok 4.7': ['Grok', 'xAI'],
  'Grok Build 0.1': ['Grok Build', 'xAI'],

  'Kimi 2.6': ['Kimi', 'Moonshot AI'],
  'Kimi 2.8': ['Kimi', 'Moonshot AI'],
  'Kimi 3.1 Pro': ['Kimi', 'Moonshot AI'],
  'Kimi K3': ['Kimi', 'Moonshot AI'],

  'Qwen 3.5 397': ['Qwen', 'Alibaba'],
  'Qwen 3.6 Max Preview': ['Qwen Max', 'Alibaba'],
  'Qwen 3.7 Max Preview': ['Qwen Max', 'Alibaba'],
  'Qwen 4 Max Preview': ['Qwen Max', 'Alibaba'],

  'MiniMax 2.7': ['MiniMax', 'MiniMax'],
  'MiniMax M3': ['MiniMax', 'MiniMax'],
  'MiniMax M3.1 Flash': ['MiniMax Flash', 'MiniMax'],

  'MiMo V2.5 Pro': ['MiMo', 'Xiaomi'],
  'MiMo 2.6 Pro': ['MiMo', 'Xiaomi'],

  'Hy3 preview': ['Hy', 'Tencent'],
  'Hy4': ['Hy', 'Tencent'],
  'hy4 preview': ['Hy', 'Tencent'],
  'Hy4 Flash': ['Hy Flash', 'Tencent'],

  'LongCat 2.0': ['LongCat', 'Meituan'],
  'LongCat 2.5 Preview': ['LongCat', 'Meituan'],

  'Composer 2': ['Composer', 'Cursor'],
  'Composer 2.5': ['Composer', 'Cursor'],

  'GigaChat4-708B-A41B': ['GigaChat', 'Sber'],
  'Mistral Large 4': ['Mistral Large', 'Mistral AI'],
  'Nemotron 3 Ultra': ['Nemotron', 'NVIDIA'],
  'Ling 3.1 Flash': ['Ling', 'Ant Group'],
  'Step 5 Preview Free*': ['Step', 'StepFun'],

  'Amazon Ergo': ['Ergo', 'Amazon'],
};

export type ModelGroups = Record<GroupKind, string>;

export function modelGroups(model: string): ModelGroups {
  const m = baseModel(model);
  const [family, lab] = MODEL_GROUPS[m] ?? [m, m];
  return { lab, family, model: m };
}

export function groupKey(run: Pick<Run, 'model'>, kind: GroupKind): string {
  return modelGroups(run.model)[kind];
}

/** Distinct values of one group kind, A→Z (numbers compared naturally). */
export function groupOptions(list: Run[], kind: GroupKind): string[] {
  return [...new Set(list.map((r) => groupKey(r, kind)))].sort((a, b) =>
    a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }),
  );
}

/** Values of one kind grouped by lab, labs A→Z: for dropdown sections. */
export function groupOptionsByLab(list: Run[], kind: Exclude<GroupKind, 'lab'>): { lab: string; values: string[] }[] {
  return groupOptions(list, 'lab').map((lab) => ({
    lab,
    values: groupOptions(
      list.filter((r) => groupKey(r, 'lab') === lab),
      kind,
    ),
  }));
}

/**
 * Breadcrumb groups for a run, widest first: lab › family › model. A wider group that
 * holds exactly the same runs as the narrower one is dropped (stealth models collapse
 * to a single crumb).
 */
export function runGroupCrumbs(run: Run, list: Run[]): { kind: GroupKind; key: string }[] {
  const out: { kind: GroupKind; key: string; ids: string }[] = [];
  for (const kind of ['model', 'family', 'lab'] as GroupKind[]) {
    const key = groupKey(run, kind);
    const ids = list
      .filter((r) => groupKey(r, kind) === key)
      .map((r) => r.id)
      .sort()
      .join();
    if (out.length && out[out.length - 1].ids === ids) continue;
    out.push({ kind, key, ids });
  }
  return out.reverse().map(({ kind, key }) => ({ kind, key }));
}
