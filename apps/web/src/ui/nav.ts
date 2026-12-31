import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { RomanSystem } from '@ctf/engine';

export type StageId = number | 'endless';

/** Every page has its own URL, so the browser's back / forward buttons move between pages. */
export const paths = {
  home: '/',
  settings: '/settings',
  leaderboard: '/leaderboard',
  charts: (system: RomanSystem) => `/charts/${system}`,
  drill: (system: RomanSystem) => `/charts/${system}/drill`,
  learn: '/learn',
  chapter: (ch: number) => `/learn/${ch}`,
  lesson: (ch: number, index: number) => `/learn/${ch}/${index + 1}`,
  review: '/review',
  test: '/test',
  testRun: '/test/run',
  testResult: '/test/result',
  challenge: '/challenge',
  stage: (s: StageId) => `/challenge/${s}`,
  paragraph: '/paragraph',
  paragraphRun: '/paragraph/run',
  paragraphResult: '/paragraph/result',
};

interface NavState {
  /** path of the page that linked here (the previous history entry) */
  from?: string;
}

// history.back() is asynchronous: ignore further 返回 taps until it lands, or a double tap would leave the site
let popping = false;

export function useNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const here = location.pathname;
  const from = (location.state as NavState | null)?.from;

  useEffect(() => {
    popping = false;
  }, [location.key]);

  /** Open a page as a new history entry. */
  const open = useCallback(
    (path: string) => {
      void navigate(path, { state: { from: here } satisfies NavState });
      window.scrollTo?.(0, 0);
    },
    [navigate, here],
  );

  /** Swap the current history entry, e.g. run -> result, so back skips the finished run. */
  const swap = useCallback(
    (path: string) => {
      void navigate(path, { replace: true, state: { from } satisfies NavState });
      window.scrollTo?.(0, 0);
    },
    [navigate, from],
  );

  /**
   * In-page 返回: go to the parent page. When the parent is the previous history entry this is a real "back"
   * (so the browser's back button does not return to the page just left); after a deep link it is a replace.
   */
  const up = useCallback(
    (parent: string) => {
      if (popping) return;
      if (from === parent) {
        popping = true;
        void navigate(-1);
      } else {
        void navigate(parent, { replace: true });
      }
    },
    [navigate, from],
  );

  return { open, swap, up };
}

/** Route param as an integer in 1..max, or null when it is not one. */
export function intParam(raw: string | undefined, max: number): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 && n <= max ? n : null;
}
