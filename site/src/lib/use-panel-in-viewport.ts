import { useLayoutEffect, useRef } from 'react';

const VIEWPORT_MARGIN = 16;

/**
 * Horizontal position for an absolutely positioned dropdown panel: lines up with
 * the given edge of its anchor (the offset parent), then shifts to stay on screen.
 */
export function usePanelInViewport<T extends HTMLElement>(open: boolean, align: 'left' | 'right' = 'left') {
  const panelRef = useRef<T>(null);

  // No deps: the toolbar can rewrap on any render while the panel is open.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const panel = panelRef.current;
      const anchor = panel?.offsetParent;
      if (!panel || !anchor) return;
      // Reset first: the current offset would limit the panel's max-content width.
      panel.style.left = '0px';
      const rect = anchor.getBoundingClientRect();
      const width = panel.offsetWidth;
      const wanted = align === 'left' ? rect.left : rect.right - width;
      const max = document.documentElement.clientWidth - VIEWPORT_MARGIN - width;
      const left = Math.max(VIEWPORT_MARGIN, Math.min(wanted, max));
      panel.style.left = `${left - rect.left}px`;
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  });

  return panelRef;
}
