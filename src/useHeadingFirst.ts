import { useEffect, useRef } from 'react';

/**
 * Moves focus to the heading of a new step, so a screen reader starts there and the next Tab stays in the step.
 * It takes the place of `useFreshPage` from the shared parts, which moves focus to the whole page. With both, a screen
 * reader would begin to read the page and then begin again.
 */
export function useHeadingFirst(page: string) {
  const last = useRef(page);
  useEffect(() => {
    if (last.current === page) return;
    last.current = page;
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [page]);
}
