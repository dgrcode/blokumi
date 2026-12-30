import {
  Easing,
  makeMutable,
  ReduceMotion,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';

const ENTER_DURATION = 250;
const EXIT_DURATION = 220;

/**
 * Whether the calendar sheet is open. It turns true one frame after the open
 * starts, and false when the exit slide ends.
 */
export const useCalendarSheet = create<{ open: boolean }>(() => ({
  open: false,
}));

/** How much of the calendar sheet shows: 0 is hidden, 1 is fully shown. */
export const calendarProgress = makeMutable(0);

/** How far, in px, a drag moves the calendar sheet down from its position. */
export const calendarDrag = makeMutable(0);

function markClosed() {
  useCalendarSheet.setState({ open: false });
}

/**
 * Starts the slide of the calendar sheet at once, and marks it open in the
 * next frame.
 */
export function openCalendar() {
  calendarDrag.set(0);
  calendarProgress.set(
    withTiming(1, {
      duration: ENTER_DURATION,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    })
  );
  // Reanimated starts an animation that is set from the JS thread only after
  // the current JS task. A render in the same task delays the start of the slide.
  requestAnimationFrame(() => useCalendarSheet.setState({ open: true }));
}

/** Slides the calendar sheet out, and marks it closed when the slide ends. */
export function closeCalendar() {
  calendarProgress.set(
    withTiming(
      0,
      {
        duration: EXIT_DURATION,
        easing: Easing.in(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      },
      finished => {
        if (finished) scheduleOnRN(markClosed);
      }
    )
  );
}

/** Hides the calendar sheet at once, without a slide. */
export function hideCalendar() {
  calendarProgress.set(0);
  markClosed();
}
