import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { matchesAllTokens, tokenizeQuery } from '../../lib/search';
export type SelectOption = { value: string; label: string };

export type PipeSection = { caption?: string; options: SelectOption[] };

type Props = {
  /** data-select-name: the prepaint script shows the URL's values before hydration. */
  name: string;
  /** Filter name shown before the value («Лаборатория», «Качество»). */
  label: string;
  sections: PipeSection[];
  /** Selected values. Single mode keeps at most one. */
  value: string[];
  onChange: (value: string[]) => void;
  multiple?: boolean;
  /** Value that means «no filter» in single mode; its option label is not shown on the pipe. */
  emptyValue?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Removable pipes get a × button. */
  onRemove?: () => void;
  removeLabel?: string;
  /** Search field pinned above the options. */
  searchPlaceholder?: string;
  nothingLabel?: string;
  hidden?: boolean;
};

const PANEL_WIDTH = 288;

export function FilterPipe({
  name,
  label,
  sections,
  value,
  onChange,
  multiple = false,
  emptyValue,
  open,
  onOpenChange,
  onRemove,
  removeLabel,
  searchPlaceholder,
  nothingLabel,
  hidden,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [alignRight, setAlignRight] = useState(false);

  const allOptions = sections.flatMap((s) => s.options);
  const shown = allOptions.filter((o) => value.includes(o.value) && o.value !== emptyValue);
  const active = shown.length > 0;

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) onOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onOpenChange]);

  // Keep the panel inside the viewport when the pipe sits near the right edge.
  useLayoutEffect(() => {
    if (!open || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    setAlignRight(rect.left + PANEL_WIDTH > window.innerWidth - 16);
    searchRef.current?.focus();
  }, [open]);

  const tokens = tokenizeQuery(query);
  const visibleSections = sections
    .map((s) => ({
      ...s,
      options: s.options.filter((o) => matchesAllTokens(`${s.caption ?? ''} ${o.label}`, tokens)),
    }))
    .filter((s) => s.options.length);

  const pick = (v: string) => {
    if (!multiple) {
      onChange([v]);
      onOpenChange(false);
      return;
    }
    const next = value.includes(v) ? value.filter((x) => x !== v) : [...value, v];
    // Option order, not click order, so the URL is stable.
    onChange(allOptions.map((o) => o.value).filter((x) => next.includes(x)));
  };

  const pipeBtn =
    'inline-flex h-9 cursor-pointer items-center border text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--brand)/0.35)]';
  const pipeColors = active
    ? 'border-[oklch(var(--foreground)/0.3)] bg-[oklch(var(--accent))] text-[oklch(var(--foreground))] hover:bg-[oklch(var(--muted))]'
    : 'border-[oklch(var(--border))] bg-[oklch(var(--card))] text-[oklch(var(--foreground))] hover:bg-[oklch(var(--accent))]';

  return (
    <div
      ref={rootRef}
      className={cn('relative flex min-w-0 max-w-full shrink-0', hidden && 'hidden')}
      data-pipe={name}
    >
      <button
        type="button"
        className={cn(pipeBtn, pipeColors, 'min-w-0 max-w-[22rem] gap-1.5 rounded-md px-3', onRemove && 'rounded-r-none')}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => onOpenChange(!open)}
      >
        <span className="shrink-0 text-[oklch(var(--muted-foreground))]">{label}</span>
        {/* Selected labels joined by ", "; the prepaint script toggles the same spans. */}
        <span className="min-w-0 truncate font-medium" data-select-name={name}>
          {allOptions.map((opt) => (
            <span
              key={opt.value}
              data-opt={opt.value}
              className={cn(
                (!value.includes(opt.value) || opt.value === emptyValue) && 'hidden',
                opt !== shown[0] && "before:content-[',_']",
              )}
            >
              {opt.label}
            </span>
          ))}
        </span>
        {!onRemove && <ChevronDown size={14} className={cn('shrink-0 transition', open && 'rotate-180')} />}
      </button>
      {onRemove && (
        <button
          type="button"
          className={cn(pipeBtn, pipeColors, 'w-9 shrink-0 justify-center rounded-md rounded-l-none border-l-0')}
          aria-label={`${removeLabel ?? ''}: ${label}`}
          title={removeLabel}
          onClick={onRemove}
        >
          <X size={14} />
        </button>
      )}

      {open && (
        <div
          className={cn(
            'absolute top-[calc(100%+0.35rem)] z-40 flex max-h-80 w-[18rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-md border border-[oklch(var(--border))] bg-[oklch(var(--card))] shadow-lg',
            alignRight ? 'right-0' : 'left-0',
          )}
        >
          {searchPlaceholder && (
            <label className="flex shrink-0 items-center gap-2 px-3 pt-2 pb-1 text-[oklch(var(--muted-foreground))]">
              <Search size={14} className="shrink-0" />
              <input
                ref={searchRef}
                className="h-8 min-w-0 flex-1 bg-transparent text-sm text-[oklch(var(--foreground))] placeholder:text-[oklch(var(--muted-foreground))] focus:outline-none"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                type="search"
              />
            </label>
          )}
          <ul
            id={listId}
            role="listbox"
            aria-multiselectable={multiple || undefined}
            aria-label={label}
            className="min-h-0 flex-1 overflow-auto p-1"
          >
            {visibleSections.length === 0 && (
              <li className="px-2.5 py-2 text-sm text-[oklch(var(--muted-foreground))]">{nothingLabel}</li>
            )}
            {visibleSections.map((section, si) => (
              <li key={section.caption ?? si} role="presentation">
                {section.caption && (
                  <div className="px-2.5 pt-2 pb-1 text-xs text-[oklch(var(--muted-foreground))]">{section.caption}</div>
                )}
                <ul role="presentation">
                  {section.options.map((opt) => {
                    const isActive = value.includes(opt.value);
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
                          onClick={() => pick(opt.value)}
                        >
                          {multiple ? (
                            <span
                              className={cn(
                                'flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border border-[oklch(var(--border))]',
                                isActive && 'border-[oklch(var(--foreground))]',
                              )}
                            >
                              <Check size={12} className={cn(isActive ? 'opacity-100' : 'opacity-0')} />
                            </span>
                          ) : (
                            <Check size={14} className={cn('shrink-0', isActive ? 'opacity-100' : 'opacity-0')} />
                          )}
                          <span className="truncate">{opt.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
