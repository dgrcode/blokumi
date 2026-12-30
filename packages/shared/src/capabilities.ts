import type { UserRole } from './schemas/user-role';
import type { PlanCapabilities, UserPlan } from './types/user-plan';

export const PLAN_CAPABILITIES: Record<UserPlan, PlanCapabilities> = {
  free: { canUseProFeatures: false },
  pro: { canUseProFeatures: true },
};

export function getCapabilities(plan: UserPlan): PlanCapabilities {
  return PLAN_CAPABILITIES[plan];
}

/**
 * Whether a user may reach pro-gated features. An admin always may, on any
 * plan. Any other user may when the plan has `canUseProFeatures`.
 */
export function canUseProFeatures(user: {
  role: UserRole;
  plan: UserPlan;
}): boolean {
  if (user.role === 'admin') return true;
  return getCapabilities(user.plan).canUseProFeatures;
}
