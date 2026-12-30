import { ReduceMotion } from 'react-native-reanimated';

/** A critically damped spring. The page stops without overshoot. */
export const pageSpring = {
  dampingRatio: 1,
  duration: 450,
  reduceMotion: ReduceMotion.System,
} as const;

/** The resistance past the first or the last page. It increases with the distance. */
export function rubberband(overshoot: number, dimension: number) {
  'worklet';
  const constant = 0.55;
  return (
    (overshoot * dimension * constant) /
    (dimension + constant * Math.abs(overshoot))
  );
}

/** The position where a release at this velocity stops. */
export function projectSwipe(velocity: number) {
  'worklet';
  const deceleration = 0.998;
  return ((velocity / 1000) * deceleration) / (1 - deceleration);
}
