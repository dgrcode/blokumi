import { describe, expect, it } from 'vitest';
import {
  canUseProFeatures,
  getCapabilities,
  PLAN_CAPABILITIES,
} from '../capabilities';
import { userPlanValues } from '../schemas/user-plan';
import { userRoleValues } from '../schemas/user-role';

describe('PLAN_CAPABILITIES', () => {
  it('covers every plan, so a new plan cannot be added without deciding its flags', () => {
    for (const plan of userPlanValues) {
      expect(PLAN_CAPABILITIES[plan]).toBeDefined();
      expect(typeof PLAN_CAPABILITIES[plan].canUseProFeatures).toBe('boolean');
    }
  });

  it('withholds pro features from the free plan', () => {
    expect(getCapabilities('free')).toEqual({ canUseProFeatures: false });
  });

  it('grants pro features to the pro plan', () => {
    expect(getCapabilities('pro').canUseProFeatures).toBe(true);
  });
});

describe('canUseProFeatures', () => {
  it('refuses a free-plan user', () => {
    expect(canUseProFeatures({ role: 'user', plan: 'free' })).toBe(false);
  });

  it('allows a pro user', () => {
    expect(canUseProFeatures({ role: 'user', plan: 'pro' })).toBe(true);
  });

  it('allows an admin on any plan — role and plan are orthogonal', () => {
    for (const plan of userPlanValues) {
      expect(canUseProFeatures({ role: 'admin', plan })).toBe(true);
    }
  });

  it('resolves every role × plan combination without throwing', () => {
    for (const role of userRoleValues) {
      for (const plan of userPlanValues) {
        expect(typeof canUseProFeatures({ role, plan })).toBe('boolean');
      }
    }
  });
});
