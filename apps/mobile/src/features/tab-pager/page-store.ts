import { router } from 'expo-router';
import { makeMutable, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';
import { pageSpring } from '@/lib/page-motion';

/** The pages of the tab pager, from left to right. */
export const tabPages = ['home', 'analytics', 'products'] as const;

export type TabPage = (typeof tabPages)[number];

/** The page that the tab pager shows, or slides to. */
export const useTabPage = create<{ page: TabPage }>(() => ({
  page: 'home',
}));

/**
 * The position of the pager, in pages: 0 shows Home, 1 Analytics and 2
 * Products. A fraction shows a slide between two pages.
 */
export const pagePosition = makeMutable(0);

function clearDate() {
  router.setParams({ date: undefined });
}

/**
 * Starts the slide to the page at `index`. `velocity` is in pages per second.
 * When `clearsDateAtEnd` is true, the `date` parameter is cleared after the
 * slide ends.
 */
export function slideToPage(
  index: number,
  velocity: number,
  clearsDateAtEnd: boolean
) {
  'worklet';
  pagePosition.set(
    withSpring(index, { ...pageSpring, velocity }, finished => {
      if (finished && clearsDateAtEnd) scheduleOnRN(clearDate);
    })
  );
}

/**
 * Makes `page` the current page, without a slide. `hasDate` tells if the
 * pager route has a `date` parameter. Home clears it at once.
 */
export function selectPage(page: TabPage, hasDate: boolean) {
  if (page === 'home' && hasDate) clearDate();
  useTabPage.setState({ page });
}

/**
 * Starts the slide to `page` at once, and makes it the current page in the
 * next frame. `hasDate` tells if the pager route has a `date` parameter.
 * Home clears it with the page change, and Analytics clears it after the slide
 * ends.
 */
export function showPage(page: TabPage, hasDate = false) {
  slideToPage(tabPages.indexOf(page), 0, page === 'analytics' && hasDate);
  // Reanimated starts a spring that is set from the JS thread only after the
  // current JS task. A render in the same task delays the start of the slide.
  requestAnimationFrame(() => selectPage(page, hasDate));
}

/** Shows `page`, and closes the screens above the pager route. */
export function dismissToPage(page: TabPage) {
  showPage(page);
  router.dismissTo('/');
}

const reselectListeners = new Set<(page: TabPage) => void>();

/**
 * Calls `listener` with the page each time the user taps the tab of the page
 * that already shows. Returns a function that removes the listener.
 */
export function addReselectListener(listener: (page: TabPage) => void) {
  reselectListeners.add(listener);
  return () => {
    reselectListeners.delete(listener);
  };
}

/** Tells each reselect listener that the user tapped the tab of `page` again. */
export function reselectPage(page: TabPage) {
  reselectListeners.forEach(listener => listener(page));
}
