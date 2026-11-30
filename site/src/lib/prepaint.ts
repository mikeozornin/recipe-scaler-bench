import type { Locale, QualityTier, Run } from './types';
import type { SortKey } from './prefs';
import { compareRuns, SKILL_NONE } from './filter';
import { normalizeSearchString } from './search';
import { PREFS_STORAGE_KEY } from './prefs';
import { runLabel, TIER_ORDER } from './runs';
import { GROUP_KINDS, groupOptions, modelGroups } from './model-groups';

const SORT_KEYS: SortKey[] = [
  'cost-desc',
  'cost-asc',
  'tier-good',
  'tier-bad',
  'date-desc',
  'date-asc',
  'alpha-asc',
  'alpha-desc',
];

/** Style element id; ResultsExplorer removes it once React state matches the URL. */
export const PREPAINT_STYLE_ID = 'rsb-prepaint';

/**
 * Inline script for the results page. Static HTML is rendered with the default
 * filter; this runs before first paint, reads the URL + saved prefs and injects
 * a stylesheet that reorders/hides runs by `data-run-id` (CSS `order`), so the
 * page paints the right list without touching React's DOM before hydration.
 * Filter semantics mirror `filterAndSortRuns`; sort ranks are precomputed here.
 */
export function explorerPrepaintScript(
  runs: Run[],
  locale: Locale,
  skillOptions: string[],
  tierOptions: string[],
): string {
  const ranks: Record<string, number[]> = {};
  for (const key of SORT_KEYS) {
    const order = runs.map((_, i) => i);
    order.sort((a, b) => compareRuns(runs[a], runs[b], key, locale));
    const rank = new Array<number>(runs.length);
    order.forEach((runIndex, pos) => {
      rank[runIndex] = pos;
    });
    ranks[key] = rank;
  }

  const data = {
    ids: runs.map((r) => r.id),
    skills: runs.map((r) => r.skills),
    groups: runs.map((r) => modelGroups(r.model)),
    groupKinds: GROUP_KINDS,
    groupOptions: Object.fromEntries(GROUP_KINDS.map((k) => [k, groupOptions(runs, k)])),
    tiers: runs.map((r) => r.tier),
    hay: runs.map((r) =>
      normalizeSearchString(`${r.agent} ${runLabel(r)} ${r.comment.ru} ${r.comment.en}`),
    ),
    ranks,
    skillOptions,
    skillNone: SKILL_NONE,
    tierOptions,
    validTiers: TIER_ORDER satisfies QualityTier[],
    defaultSort: 'tier-good',
    prefsKey: PREFS_STORAGE_KEY,
    styleId: PREPAINT_STYLE_ID,
  };

  return `(function () {
  var D = ${JSON.stringify(data).replace(/</g, '\\u003c')};
  function norm(v) {
    try {
      return v.normalize('NFKD').replace(/[^\\p{Letter}\\p{Number}\\s._/-]/gu, '').toLocaleLowerCase();
    } catch (e) {
      return v.toLocaleLowerCase();
    }
  }
  function tokenize(q) {
    var s = (q || '').trim();
    var out = [];
    var re = /"([^"]+)"|'([^']+)'|(\\S+)/g;
    var m;
    while ((m = re.exec(s)) !== null) {
      var n = norm(m[1] || m[2] || m[3] || '');
      if (n) out.push(n);
    }
    return out;
  }
  function attr(v) {
    return '"' + String(v).replace(/["\\\\]/g, '\\\\$&') + '"';
  }
  function isSort(v) {
    return typeof v === 'string' && Object.prototype.hasOwnProperty.call(D.ranks, v);
  }
  var prefsSort = D.defaultSort;
  try {
    var p = JSON.parse(localStorage.getItem(D.prefsKey) || 'null');
    if (p && isSort(p.sort)) prefsSort = p.sort;
  } catch (e) {}
  var params = new URLSearchParams(location.search);
  var skills = (params.get('skills') || '').split(',').filter(Boolean);
  var tier = params.get('tier');
  if (D.validTiers.indexOf(tier) < 0) tier = 'all';
  var sortRaw = params.get('sort');
  var sort = isSort(sortRaw) ? sortRaw : prefsSort;
  var qRaw = params.get('q') || '';
  var tokens = tokenize(qRaw);
  var groupSel = {};
  D.groupKinds.forEach(function (k) {
    groupSel[k] = (params.get(k) || '').split(',').filter(Boolean);
  });

  function matchesSkills(runSkills) {
    if (!skills.length) return true;
    if (!runSkills.length) return skills.indexOf(D.skillNone) >= 0;
    return runSkills.some(function (s) { return skills.indexOf(s) >= 0; });
  }

  var visible = [];
  var css = [];
  for (var i = 0; i < D.ids.length; i++) {
    var ok =
      matchesSkills(D.skills[i]) &&
      D.groupKinds.every(function (k) {
        return !groupSel[k].length || groupSel[k].indexOf(D.groups[i][k]) >= 0;
      }) &&
      (tier === 'all' || D.tiers[i] === tier) &&
      tokens.every(function (t) { return D.hay[i].indexOf(t) >= 0; });
    if (ok) visible.push(i);
    else css.push('[data-run-id=' + attr(D.ids[i]) + ']{display:none!important}');
  }
  var rank = D.ranks[sort];
  visible.sort(function (a, b) { return rank[a] - rank[b]; });

  var isTierSort = sort === 'tier-good' || sort === 'tier-bad';
  css.push('.rsb-table [data-run-id]{border-top-width:1px!important}');
  css.push('.rsb-gallery [data-run-id]{grid-column-start:auto!important}');
  visible.forEach(function (runIndex, pos) {
    var sel = '[data-run-id=' + attr(D.ids[runIndex]) + ']';
    css.push(sel + '{order:' + pos + '!important}');
    if (pos === 0) css.push('.rsb-table ' + sel + '{border-top-width:0!important}');
    if (isTierSort && pos > 0 && D.tiers[runIndex] !== D.tiers[visible[pos - 1]]) {
      css.push('.rsb-gallery ' + sel + '{grid-column-start:1!important}');
    }
  });
  if (!visible.length) {
    css.push('.rsb-results{display:none!important}.rsb-empty{display:block!important}');
  }

  // Filter pipes: the static HTML has every pipe hidden and empty.
  function showPipe(name, selected, options) {
    var shown = options.filter(function (s) { return selected.indexOf(s) >= 0; });
    var root = '[data-select-name=' + attr(name) + '] ';
    css.push(root + '[data-opt]{display:none!important}');
    shown.forEach(function (s, pos) {
      var sel = root + '[data-opt=' + attr(s) + ']';
      css.push(sel + '{display:inline!important}');
      css.push(sel + '::before{content:' + (pos ? '", "' : 'none') + '!important}');
    });
    if (shown.length) css.push('[data-pipe=' + attr(name) + ']{display:flex!important}');
    return shown.length > 0;
  }
  var onBar = 0;
  if (showPipe('skills', skills, D.skillOptions)) onBar++;
  D.groupKinds.forEach(function (k) {
    if (showPipe(k, groupSel[k], D.groupOptions[k])) onBar++;
  });
  showPipe('tier', tier === 'all' ? [] : [tier], D.tierOptions);
  if (onBar === D.groupKinds.length + 1) css.push('[data-filter-add]{display:none!important}');
  if (onBar || tier !== 'all' || qRaw.trim()) css.push('[data-filter-reset]{display:inline-block!important}');

  var style = document.createElement('style');
  style.id = D.styleId;
  style.textContent = css.join('\\n');
  document.head.appendChild(style);
})();`;
}
