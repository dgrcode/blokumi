import { z } from 'zod';

export const userPlanValues = ['free', 'pro'] as const;
export const userPlanSchema = z.enum(userPlanValues);
