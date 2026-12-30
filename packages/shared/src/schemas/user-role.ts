import { z } from 'zod';

export const userRoleValues = ['user', 'admin'] as const;
export const userRoleSchema = z.enum(userRoleValues);
export type UserRole = z.infer<typeof userRoleSchema>;
