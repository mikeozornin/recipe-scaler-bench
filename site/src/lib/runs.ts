import runsData from '../../data/runs.json';
import imageManifest from '../../data/images-manifest.json';
import { assertRunsDated, getModelReleaseDate } from './model-release';
import { assertRunsGrouped } from './model-groups';
import type { Locale, QualityTier, Run } from './types';

/** Format a YYYY-MM-DD date for display. Empty if missing. */
export function formatRunDate(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString(locale === 'en' ? 'en-GB' : 'ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Model announce / listing date shown on cards and run pages. */
export function formatModelReleaseDate(model: string, locale: Locale): string {
  return formatRunDate(getModelReleaseDate(model), locale);
}

export const runs = runsData as Run[];
assertRunsGrouped(runs);
assertRunsDated(runs);

/** «Opus 5.5, xhigh + Frontend Design» — model, reasoning and skills in one label. */
export function runLabel(run: Pick<Run, 'model' | 'reasoning' | 'skills'>): string {
  const reasoning = run.reasoning ? `, ${run.reasoning}` : '';
  const skills = run.skills.map((s) => ` + ${s}`).join('');
  return `${run.model}${reasoning}${skills}`;
}

type ManifestEntry = { hashed?: string; width?: number; height?: number; bytes?: number };
const manifest = imageManifest as Record<string, ManifestEntry>;

/** Resolve a logical image name (e.g. `thumbs/paper__x__all.webp`) to its hashed on-disk path. */
function resolveHashedPath(category: 'thumbs' | 'full', file: string): string {
  const key = `${category}/${file}`;
  const entry = manifest[key];
  return entry?.hashed ?? `${category}/${file}`;
}

export function getRunById(id: string): Run | undefined {
  return runs.find((r) => r.id === id);
}

export function sortedRuns(list: Run[] = runs): Run[] {
  return [...list].sort((a, b) => {
    if (a.tool !== b.tool) return a.tool.localeCompare(b.tool);
    if (a.agent !== b.agent) return a.agent.localeCompare(b.agent);
    return runLabel(a).localeCompare(runLabel(b));
  });
}

export function getAdjacentRuns(id: string): { prev: Run | null; next: Run | null } {
  const list = sortedRuns();
  const idx = list.findIndex((r) => r.id === id);
  if (idx < 0) return { prev: null, next: null };
  return {
    prev: idx > 0 ? list[idx - 1] : null,
    next: idx < list.length - 1 ? list[idx + 1] : null,
  };
}

export function runHasImages(run: Run): boolean {
  return Boolean(run.images.all || run.images.desktop || run.images.mobile || run.images.promo);
}

export function primaryThumbFile(run: Run): string | null {
  const name = run.images.all || run.images.desktop || run.images.mobile || run.images.promo;
  if (!name) return null;
  return name.replace(/@2x\.png$/, '.webp');
}

export function fullImagePath(file: string, base: string): string {
  const b = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${b}/images/${resolveHashedPath('full', file)}`;
}

/** Pixel size of a full @2x PNG from the image manifest (0×0 if unknown). */
export function fullImageSize(file: string): { width: number; height: number } {
  const entry = manifest[`full/${file}`];
  return { width: entry?.width ?? 0, height: entry?.height ?? 0 };
}

export function thumbImagePath(file: string, base: string): string {
  const b = base.endsWith('/') ? base.slice(0, -1) : base;
  const webp = file.endsWith('.webp') ? file : file.replace(/@2x\.png$/, '.webp');
  return `${b}/images/${resolveHashedPath('thumbs', webp)}`;
}

export function runHref(id: string, locale: Locale, base: string): string {
  const b = base.endsWith('/') ? base.slice(0, -1) : base;
  if (locale === 'en') return `${b}/en/run/${id}/`;
  return `${b}/run/${id}/`;
}

export function homeHref(locale: Locale, base: string): string {
  const b = base.endsWith('/') ? base.slice(0, -1) : base;
  return locale === 'en' ? `${b}/en/` : `${b}/`;
}

export function aboutHref(locale: Locale, base: string): string {
  const b = base.endsWith('/') ? base.slice(0, -1) : base;
  return locale === 'en' ? `${b}/en/about/` : `${b}/about/`;
}

/** Map a pathname to the other locale, preserving query/hash when provided. */
export function switchLocaleHref(
  pathname: string,
  base: string,
  target: Locale,
  search = '',
  hash = '',
): string {
  const b = base.endsWith('/') ? base.slice(0, -1) : base;
  let path = pathname;
  if (path.startsWith(b)) path = path.slice(b.length) || '/';
  if (!path.startsWith('/')) path = `/${path}`;

  const isEn = path === '/en' || path.startsWith('/en/');
  let rest = isEn ? path.slice(3) || '/' : path;
  if (!rest.startsWith('/')) rest = `/${rest}`;
  if (rest === '') rest = '/';

  const qs =
    !search || search === '?'
      ? ''
      : search.startsWith('?')
        ? search
        : `?${search}`;
  const frag = !hash || hash === '#' ? '' : hash.startsWith('#') ? hash : `#${hash}`;

  let href: string;
  if (target === 'en') {
    href = rest === '/' ? `${b}/en/` : `${b}/en${rest.endsWith('/') ? rest : `${rest}/`}`;
  } else {
    href = rest === '/' ? `${b}/` : `${b}${rest.endsWith('/') ? rest : `${rest}/`}`;
  }
  return `${href}${qs}${frag}`;
}

/**
 * Normalize a model name to its base identity: drop provider and cloud
 * annotations ("(OpenRouter)", "(z.ai coding plan)", "(Kilo cloud)") and
 * duplicate markers "(1)"/"(2)". Reasoning and skills live in their own fields.
 * Different model versions ("4.5" vs "4.6") stay distinct.
 */
function normalizeModelName(model: string): string {
  let s = model;
  s = s.replace(/\s*\((?:openrouter|z\.ai coding plan|kilo cloud)\)/gi, ' ');
  s = s.replace(/\s*\(\d+\)/g, ' ');
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function kpis(list: Run[] = runs) {
  const withImages = list.filter(runHasImages).length;
  let imageCount = 0;
  for (const r of list) {
    imageCount += Object.values(r.images).filter(Boolean).length;
  }
  return {
    runs: list.length,
    withImages,
    imageSlots: imageCount,
    agents: new Set(list.map((r) => r.agent)).size,
    models: new Set(list.map((r) => normalizeModelName(r.model))).size,
    paper: list.filter((r) => r.tool === 'paper').length,
    figma: list.filter((r) => r.tool === 'figma').length,
    html: list.filter((r) => r.tool === 'html').length,
    pen: list.filter((r) => r.tool === 'pen').length,
    openpencil: list.filter((r) => r.tool === 'openpencil').length,
  };
}

export const TIER_ORDER: QualityTier[] = ['fancy', 'mid', 'weak', 'failed_tools', 'unknown'];
