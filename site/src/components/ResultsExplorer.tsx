import { useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Check, LayoutGrid, List, Plus } from 'lucide-react';
import type { Locale, QualityTier, Run } from '../lib/types';
import { t } from '../lib/i18n';
import { getPrefs, setPrefs, type SortKey, type ViewMode } from '../lib/prefs';
import {
  DEFAULT_FILTER,
  filterAndSortRuns,
  filterToQuery,
  queryToFilter,
  runHrefWithFilter,
  SKILL_NONE,
  skillFilterOptions,
  type RunFilter,
} from '../lib/filter';
import { formatModelReleaseDate, primaryThumbFile, runLabel, TIER_ORDER, thumbImagePath } from '../lib/runs';
import { highlightText, tokenizeQuery } from '../lib/search';
import { PREPAINT_STYLE_ID } from '../lib/prepaint';
import { cn } from '../lib/utils';
import { FilterPipe, type PipeSection } from './ui/FilterPipe';
import { usePanelInViewport } from '../lib/use-panel-in-viewport';
import { groupOptions, groupOptionsByLab, type GroupKind } from '../lib/model-groups';

export type ExplorerKpis = {
  runs: number;
  imageSlots: number;
  agents: number;
  models: number;
  costSpreadValue: string;
  costSpreadLabel: string;
  runsLabel: string;
  imagesLabel: string;
  agentsLabel: string;
  modelsLabel: string;
};

type Props = {
  runs: Run[];
  locale: Locale;
  base: string;
  kpis: ExplorerKpis;
  /** SSR seed; the real URL/prefs state is painted early by the prepaint script. */
  initialFilter?: RunFilter;
};

function nonempty(value: string | null | undefined): string {
  const v = value?.trim() || '';
  return !v || v === '—' ? '' : v;
}

/** Drop estimate tildes: "~19 min" → "19 min" */
function formatTime(time: string | null | undefined): string {
  const v = nonempty(time);
  return v ? v.replace(/^~\s*/, '').trim() : '';
}

function runMetaParts(run: Run, locale: Locale): string[] {
  return [
    formatModelReleaseDate(run.model, locale),
    nonempty(run.cost),
    nonempty(run.tokens),
    formatTime(run.time),
  ].filter(Boolean);
}

function RunMeta({
  run,
  locale,
  className,
}: {
  run: Run;
  locale: Locale;
  className?: string;
}) {
  const parts = runMetaParts(run, locale);
  if (parts.length === 0) {
    return <div className={className}>—</div>;
  }
  return (
    <div className={cn('flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5', className)}>
      {parts.map((part, i) => (
        <span key={`${i}-${part}`}>
          {i > 0 ? `· ${part}` : part}
        </span>
      ))}
    </div>
  );
}

/** «Opus 4.7, xhigh (Claude Code), paper» */
function formatRunTitle(run: Run): string {
  return `${runLabel(run)} (${run.agent}), ${run.tool}`;
}

const runLinkClass = 'run-link font-medium leading-snug';

/** Filters added with «+»; «Качество» is always on the bar. */
type AddableFilter = GroupKind | 'skills';
const ADDABLE: AddableFilter[] = ['lab', 'family', 'model', 'skills'];

const galleryGridClass =
  'rsb-gallery grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

export function ResultsExplorer({
  runs,
  locale,
  base,
  kpis,
  initialFilter = DEFAULT_FILTER,
}: Props) {
  const m = t(locale);
  const [view, setView] = useState<ViewMode>('table');
  const [synced, setSynced] = useState(false);
  const [skills, setSkills] = useState(initialFilter.skills);
  const [lab, setLab] = useState(initialFilter.lab);
  const [family, setFamily] = useState(initialFilter.family);
  const [model, setModel] = useState(initialFilter.model);
  // Filters added with «+» but still empty stay on the bar until removed.
  const [added, setAdded] = useState<AddableFilter[]>([]);
  const [openPipe, setOpenPipe] = useState<string | null>(null);
  const addRef = useRef<HTMLDivElement>(null);
  const [tier, setTier] = useState<'all' | QualityTier>(initialFilter.tier);
  const [sort, setSort] = useState<SortKey>(initialFilter.sort);
  const [sortOpen, setSortOpen] = useState(false);
  const [q, setQ] = useState(initialFilter.q);
  const deferredQ = useDeferredValue(q);
  const [filtersStuck, setFiltersStuck] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const sortRef = useRef<HTMLDivElement>(null);
  const sortMenuId = useId();
  const addMenuRef = usePanelInViewport<HTMLUListElement>(openPipe === 'add');
  const sortMenuRef = usePanelInViewport<HTMLUListElement>(sortOpen, 'right');

  const searchTokens = useMemo(() => tokenizeQuery(deferredQ), [deferredQ]);

  useLayoutEffect(() => {
    const prefs = getPrefs();
    // URL is source of truth; prefs.sort only fills a missing sort param.
    const urlFilter = queryToFilter(new URLSearchParams(window.location.search), prefs.sort);
    setSkills(urlFilter.skills);
    setLab(urlFilter.lab);
    setFamily(urlFilter.family);
    setModel(urlFilter.model);
    setTier(urlFilter.tier);
    setSort(urlFilter.sort);
    setQ(urlFilter.q);
    setView(prefs.view);
    setSynced(true);
    document.documentElement.setAttribute('data-view', prefs.view);
  }, []);

  // The prepaint stylesheet keeps the list correct until React renders the same
  // state itself (deferredQ lags q by one render, so wait for it too).
  useLayoutEffect(() => {
    if (synced && deferredQ === q) document.getElementById(PREPAINT_STYLE_ID)?.remove();
  }, [synced, deferredQ, q]);

  const setViewPersist = (next: ViewMode) => {
    setView(next);
    document.documentElement.setAttribute('data-view', next);
    setPrefs({ view: next });
  };

  const setSortPersist = (next: SortKey) => {
    setSort(next);
    setPrefs({ sort: next });
  };

  // Keep URL query string in sync with the active filter, so the address bar is
  // shareable/bookmarkable and the run page can read the same filter from the
  // referrer's link target.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = filterToQuery({ skills, lab, family, model, tier, q: deferredQ, sort });
    const { pathname, search, hash } = window.location;
    const nextUrl = `${pathname}${qs}${hash}`;
    const current = `${pathname}${search}${hash}`;
    if (nextUrl !== current) {
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  }, [skills, lab, family, model, tier, deferredQ, sort]);

  useEffect(() => {
    if (openPipe !== 'add') return;
    const onDoc = (e: MouseEvent) => {
      if (addRef.current && !addRef.current.contains(e.target as Node)) setOpenPipe(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPipe(null);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [openPipe]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    // The site header is sticky and its height varies (two rows on narrow screens),
    // so the filter bar sticks right under its measured height, not a fixed offset.
    const header = document.querySelector<HTMLElement>('.site-header');
    const root = document.documentElement;
    let io: IntersectionObserver | null = null;
    let lastPx = -1;
    const setup = () => {
      const headerPx = Math.round(header?.getBoundingClientRect().height ?? 52);
      if (headerPx === lastPx) return;
      lastPx = headerPx;
      root.style.setProperty('--site-header-h', `${headerPx}px`);
      io?.disconnect();
      io = new IntersectionObserver(
        ([entry]) => {
          // When sentinel leaves the top of the viewport (below sticky offset), bar is stuck
          setFiltersStuck(!entry.isIntersecting);
        },
        { rootMargin: `-${headerPx}px 0px 0px 0px`, threshold: 0 },
      );
      io.observe(el);
    };
    setup();
    const ro = header ? new ResizeObserver(setup) : null;
    if (header) ro?.observe(header);
    return () => {
      ro?.disconnect();
      io?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!sortOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSortOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [sortOpen]);

  const filter: RunFilter = useMemo(
    () => ({ skills, lab, family, model, tier, q: deferredQ, sort }),
    [skills, lab, family, model, tier, deferredQ, sort],
  );

  const filtered = useMemo(
    () => filterAndSortRuns(runs, filter, locale),
    [runs, filter, locale],
  );

  const inputClass =
    'h-9 min-w-0 w-full flex-[1_1_12rem] rounded-md border border-[oklch(var(--border))] bg-[oklch(var(--card))] px-3 text-sm text-[oklch(var(--foreground))] placeholder:text-[oklch(var(--muted-foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--brand)/0.35)]';
  const toolbarIconBtnClass =
    'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[oklch(var(--border))] bg-[oklch(var(--card))] text-[oklch(var(--foreground))] transition hover:bg-[oklch(var(--accent))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--brand)/0.35)]';
  const viewBtnClass =
    'view-btn inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[oklch(var(--border))] text-[oklch(var(--foreground))] transition hover:bg-[oklch(var(--accent))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--brand)/0.35)]';

  const skillOptions = useMemo(
    () =>
      skillFilterOptions(runs).map((s) => ({
        value: s,
        label: s === SKILL_NONE ? m.filterNoSkill : s,
      })),
    [runs, m],
  );
  const groupSections = useMemo(() => {
    const toOpts = (vals: string[]) => vals.map((v) => ({ value: v, label: v }));
    return {
      lab: [{ options: toOpts(groupOptions(runs, 'lab')) }],
      family: groupOptionsByLab(runs, 'family').map((g) => ({ caption: g.lab, options: toOpts(g.values) })),
      model: groupOptionsByLab(runs, 'model').map((g) => ({ caption: g.lab, options: toOpts(g.values) })),
    } satisfies Record<GroupKind, PipeSection[]>;
  }, [runs]);
  const filterValues: Record<AddableFilter, string[]> = { lab, family, model, skills };
  const filterSetters: Record<AddableFilter, (v: string[]) => void> = {
    lab: setLab,
    family: setFamily,
    model: setModel,
    skills: setSkills,
  };
  const filterLabels: Record<AddableFilter, string> = {
    lab: m.filterLab,
    family: m.filterFamily,
    model: m.filterModel,
    skills: m.filterSkills,
  };
  const onBar = (f: AddableFilter) => added.includes(f) || filterValues[f].length > 0;
  const notOnBar = ADDABLE.filter((f) => !onBar(f));
  const isDirty =
    q.trim() !== '' || tier !== 'all' || ADDABLE.some((f) => onBar(f));
  const addFilter = (f: AddableFilter) => {
    setAdded((prev) => (prev.includes(f) ? prev : [...prev, f]));
    setOpenPipe(f);
  };
  const removeFilter = (f: AddableFilter) => {
    setAdded((prev) => prev.filter((x) => x !== f));
    filterSetters[f]([]);
    setOpenPipe(null);
  };
  const resetFilters = () => {
    setQ('');
    setTier('all');
    ADDABLE.forEach((f) => filterSetters[f]([]));
    setAdded([]);
    setOpenPipe(null);
  };
  const pipeOpenHandler = (id: string) => (open: boolean) =>
    setOpenPipe((cur) => (open ? id : cur === id ? null : cur));

  const hasUnrated = useMemo(() => runs.some((r) => r.tier === 'unknown'), [runs]);
  const tierOptions = [
    { value: 'all', label: m.filterAll },
    ...TIER_ORDER.filter((ti) => ti !== 'unknown' || hasUnrated).map((ti) => ({
      value: ti,
      label: m.tiers[ti],
    })),
  ];
  const sortOptions: { value: SortKey; label: string }[] = [
    { value: 'cost-desc', label: m.sortCostDesc },
    { value: 'cost-asc', label: m.sortCostAsc },
    { value: 'tier-good', label: m.sortTierGood },
    { value: 'tier-bad', label: m.sortTierBad },
    { value: 'date-desc', label: m.sortDateDesc },
    { value: 'date-asc', label: m.sortDateAsc },
    { value: 'alpha-asc', label: m.sortAlphaAsc },
    { value: 'alpha-desc', label: m.sortAlphaDesc },
  ];
  const activeSortLabel = sortOptions.find((o) => o.value === sort)?.label ?? m.sortLabel;
  const isTierSort = sort === 'tier-good' || sort === 'tier-bad';

  const renderGalleryCard = (run: Run, index: number) => {
    const thumb = primaryThumbFile(run);
    const href = runHrefWithFilter(run.id, locale, base, filter);
    // Tier sorts: each tier group starts on a new grid row.
    const startsTierGroup = isTierSort && index > 0 && filtered[index - 1].tier !== run.tier;
    return (
      <a
        key={run.id}
        href={href}
        data-run-id={run.id}
        className={cn(
          'group min-w-0 overflow-hidden rounded-xl bg-[oklch(var(--muted))] transition',
          startsTierGroup && 'col-start-1',
        )}
      >
        <div className="aspect-[16/10] bg-[oklch(var(--muted))]">
          {thumb ? (
            <img
              src={thumbImagePath(thumb, base)}
              alt=""
              className="h-full w-full object-cover object-top transition group-hover:scale-[1.02]"
              decoding="async"
              fetchPriority={index === 0 ? 'high' : 'auto'}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[oklch(var(--foreground))]">
              {m.noImage}
            </div>
          )}
        </div>
        <div className="space-y-1 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className={`${runLinkClass} min-w-0 text-sm`}>
              {highlightText(formatRunTitle(run), searchTokens)}
            </div>
            {run.tier !== 'unknown' && (
              <span className={`tier-badge tier-${run.tier}`}>{m.tiers[run.tier]}</span>
            )}
          </div>
          <RunMeta
            run={run}
            locale={locale}
            className="text-caption text-[oklch(var(--foreground))]"
          />
        </div>
      </a>
    );
  };

  return (
    <div className="results-explorer min-w-0 max-w-full space-y-4">
      <div className="flex flex-wrap gap-x-10 gap-y-4">
        <div>
          <div className="text-[2.25rem] font-bold leading-none tracking-tight">{kpis.runs}</div>
          <div className="text-caption mt-1 text-[oklch(var(--foreground))]">{kpis.runsLabel}</div>
        </div>
        <div>
          <div className="text-[2.25rem] font-bold leading-none tracking-tight">{kpis.imageSlots}</div>
          <div className="text-caption mt-1 text-[oklch(var(--foreground))]">{kpis.imagesLabel}</div>
        </div>
        <div>
          <div className="text-[2.25rem] font-bold leading-none tracking-tight">{kpis.agents}</div>
          <div className="text-caption mt-1 text-[oklch(var(--foreground))]">{kpis.agentsLabel}</div>
        </div>
        <div>
          <div className="text-[2.25rem] font-bold leading-none tracking-tight">{kpis.models}</div>
          <div className="text-caption mt-1 text-[oklch(var(--foreground))]">{kpis.modelsLabel}</div>
        </div>
        <div>
          <div className="text-[2.25rem] font-bold leading-none tracking-tight">{kpis.costSpreadValue}</div>
          <div className="text-caption mt-1 text-[oklch(var(--foreground))]">{kpis.costSpreadLabel}</div>
        </div>
      </div>

      {/* Sentinel: when it scrolls past sticky offset, filters are stuck */}
      <div ref={sentinelRef} className="h-0 w-full" aria-hidden="true" />

      <div
        className={cn(
          'sticky top-[var(--site-header-h,3.25rem)] z-30 -mx-1 flex min-w-0 max-w-full flex-wrap gap-2 bg-[oklch(var(--background)/0.92)] px-1 py-2.5 backdrop-blur-md supports-[backdrop-filter]:bg-[oklch(var(--background)/0.85)]',
          // Stuck: more top breathing room under header, tighter bottom to panel edge
          filtersStuck && 'pt-[14px] pb-1',
        )}
        style={{
          borderBottom: filtersStuck
            ? '1px solid oklch(var(--border) / 0.25)'
            : '1px solid transparent',
        }}
      >
        <input
          className={inputClass}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={m.filterSearch}
          type="search"
        />
        <FilterPipe
          name="tier"
          label={m.filterTier}
          sections={[{ options: tierOptions }]}
          value={[tier]}
          emptyValue="all"
          onChange={(v) => setTier((v[0] ?? 'all') as typeof tier)}
          open={openPipe === 'tier'}
          onOpenChange={pipeOpenHandler('tier')}
        />
        {ADDABLE.map((f) => (
          <FilterPipe
            key={f}
            name={f}
            label={filterLabels[f]}
            sections={f === 'skills' ? [{ options: skillOptions }] : groupSections[f]}
            value={filterValues[f]}
            onChange={filterSetters[f]}
            multiple
            open={openPipe === f}
            onOpenChange={pipeOpenHandler(f)}
            onRemove={() => removeFilter(f)}
            removeLabel={m.filterRemove}
            searchPlaceholder={f === 'family' || f === 'model' ? m.filterFind : undefined}
            nothingLabel={m.filterNothing}
            hidden={!onBar(f)}
          />
        ))}
        <div ref={addRef} className={cn('relative shrink-0', notOnBar.length === 0 && 'hidden')} data-filter-add="">
          <button
            type="button"
            className={toolbarIconBtnClass}
            aria-haspopup="menu"
            aria-expanded={openPipe === 'add'}
            aria-label={m.filterAdd}
            title={m.filterAdd}
            onClick={() => setOpenPipe((cur) => (cur === 'add' ? null : 'add'))}
          >
            <Plus size={16} />
          </button>
          {openPipe === 'add' && (
            <ul
              ref={addMenuRef}
              role="menu"
              className="absolute left-0 top-[calc(100%+0.35rem)] z-40 w-max min-w-[12rem] rounded-md border border-[oklch(var(--border))] bg-[oklch(var(--card))] p-1 shadow-lg"
            >
              {notOnBar.map((f) => (
                <li key={f} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full cursor-pointer items-center rounded-sm px-2.5 py-2 text-left text-sm text-[oklch(var(--foreground))] transition hover:bg-[oklch(var(--accent))]"
                    onClick={() => addFilter(f)}
                  >
                    {filterLabels[f]}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          type="button"
          className={cn(
            'h-9 shrink-0 cursor-pointer rounded-md px-3 text-sm text-[oklch(var(--foreground))] transition hover:bg-[oklch(var(--accent))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--brand)/0.35)]',
            !isDirty && 'hidden',
          )}
          data-filter-reset=""
          onClick={resetFilters}
        >
          {m.filterReset}
        </button>
        <div ref={sortRef} className="relative shrink-0">
          <button
            type="button"
            className={toolbarIconBtnClass}
            aria-haspopup="listbox"
            aria-expanded={sortOpen}
            aria-controls={sortMenuId}
            aria-label={`${m.sortLabel}: ${activeSortLabel}`}
            title={activeSortLabel}
            onClick={() => setSortOpen((v) => !v)}
          >
            <ArrowUpDown size={16} />
          </button>
          {sortOpen && (
            <ul
              ref={sortMenuRef}
              id={sortMenuId}
              role="listbox"
              className="absolute left-0 top-[calc(100%+0.35rem)] z-40 max-h-72 w-max min-w-[16rem] max-w-[calc(100vw-3rem)] overflow-auto rounded-md border border-[oklch(var(--border))] bg-[oklch(var(--card))] p-1 shadow-lg"
            >
              {sortOptions.map((opt) => {
                const isActive = opt.value === sort;
                return (
                  <li key={opt.value} role="option" aria-selected={isActive}>
                    <button
                      type="button"
                      className={cn(
                        'flex w-full cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-left text-sm transition',
                        isActive
                          ? 'bg-[oklch(var(--accent))] font-medium text-[oklch(var(--accent-foreground))]'
                          : 'text-[oklch(var(--foreground))] hover:bg-[oklch(var(--accent))]',
                      )}
                      onClick={() => {
                        setSortPersist(opt.value);
                        setSortOpen(false);
                      }}
                    >
                      <Check size={14} className={cn('shrink-0', isActive ? 'opacity-100' : 'opacity-0')} />
                      <span>{opt.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div
          className="inline-flex shrink-0 items-center"
          role="group"
          aria-label={`${m.viewTable} / ${m.viewGallery}`}
        >
          <button
            type="button"
            className={cn(viewBtnClass, 'rounded-r-none border-r-0')}
            data-view-btn="table"
            onClick={() => setViewPersist('table')}
            aria-pressed={view === 'table'}
            aria-label={m.viewTable}
            title={m.viewTable}
          >
            <List size={16} />
          </button>
          <button
            type="button"
            className={cn(viewBtnClass, 'rounded-l-none')}
            data-view-btn="gallery"
            onClick={() => setViewPersist('gallery')}
            aria-pressed={view === 'gallery'}
            aria-label={m.viewGallery}
            title={m.viewGallery}
          >
            <LayoutGrid size={16} />
          </button>
        </div>
      </div>

      <div className={cn('rsb-empty space-y-3 text-[oklch(var(--foreground))]', filtered.length > 0 && 'hidden')}>
        <p>{m.empty}</p>
        <button
          type="button"
          className="h-9 cursor-pointer rounded-md border border-[oklch(var(--border))] bg-[oklch(var(--card))] px-3 text-sm transition hover:bg-[oklch(var(--accent))]"
          onClick={resetFilters}
        >
          {m.filterResetAll}
        </button>
      </div>
      {/* Both views are always rendered; html[data-view] picks one (set before paint). */}
      <div className={cn('rsb-results', filtered.length === 0 && 'hidden')}>
        <div className="rsb-table flex min-w-0 w-full max-w-full flex-col">
          {filtered.map((run, index) => {
            const thumb = primaryThumbFile(run);
            const href = runHrefWithFilter(run.id, locale, base, filter);
            return (
              <article
                key={run.id}
                data-run-id={run.id}
                className={cn(
                  'flex min-w-0 max-w-full flex-col gap-3 py-3',
                  'sm:flex-row sm:items-start sm:gap-4',
                  index > 0 && 'border-t border-[oklch(var(--border))]',
                )}
              >
                <a
                  href={href}
                  className="block aspect-[12/7] w-full min-w-0 max-w-full overflow-hidden rounded-md bg-[oklch(var(--muted))] sm:max-h-[400px] sm:w-[min(50%,calc(400px*12/7))] sm:shrink-0"
                >
                  {thumb ? (
                    <img
                      src={thumbImagePath(thumb, base)}
                      alt=""
                      className="h-full w-full object-cover object-top"
                      decoding="async"
                      fetchPriority={index === 0 ? 'high' : 'auto'}
                    />
                  ) : (
                    <span className="text-caption flex h-full items-center justify-center text-[oklch(var(--foreground))]">
                      {m.noImage}
                    </span>
                  )}
                </a>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <a href={href} className={`${runLinkClass} block min-w-0`}>
                    {highlightText(formatRunTitle(run), searchTokens)}
                  </a>
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <RunMeta run={run} locale={locale} className="leading-snug" />
                    {run.tier !== 'unknown' && (
                      <span className={`tier-badge tier-${run.tier}`}>{m.tiers[run.tier]}</span>
                    )}
                  </div>
                  <p className="leading-snug">
                    {highlightText(run.comment[locale], searchTokens)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
        <div className={galleryGridClass}>
          {filtered.map((run, idx) => renderGalleryCard(run, idx))}
        </div>
      </div>
    </div>
  );
}
