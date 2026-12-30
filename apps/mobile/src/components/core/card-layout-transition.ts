import {
  Easing,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';

/** The layout transition of the cards and their rows when the bars show or hide. */
export const cardLayoutTransition = LinearTransition.duration(200)
  .easing(Easing.bezier(0.77, 0, 0.175, 1))
  .reduceMotion(ReduceMotion.System);
