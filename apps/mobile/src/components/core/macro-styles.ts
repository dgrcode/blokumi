import type { MacroMetric } from '@workspace/shared/utils/blocks';

/** Display names and fixed data-series classes for each macro. */
export const macroStyles: Record<MacroMetric, { name: string; fill: string }> =
  {
    protein: {
      name: 'Protein',
      fill: 'bg-data-protein',
    },
    carbohydrate: {
      name: 'Carbs',
      fill: 'bg-data-carbs',
    },
    fat: {
      name: 'Fat',
      fill: 'bg-data-fat',
    },
  };
