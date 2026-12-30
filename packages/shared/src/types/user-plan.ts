import { z } from 'zod';
import { userPlanSchema } from '@workspace/shared/schemas/user-plan';

export type UserPlan = z.infer<typeof userPlanSchema>;

/**
 * What a plan entitles its holder to. Add a flag per gated capability rather
 * than branching on the plan name at the call site, so plans can be renamed or
 * added without hunting down comparisons.
 */
export interface PlanCapabilities {
  canUseProFeatures: boolean;
}
