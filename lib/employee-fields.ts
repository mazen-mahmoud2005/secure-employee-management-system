import { z } from 'zod';

export const employeeFields = z.strictObject({
  full_name: z.string().trim().min(1).max(100),
  position: z.string().trim().min(1).max(100),
  department_id: z.uuid().nullable(),
  salary: z.number().min(0).max(10_000_000).optional(),
  user_id: z.uuid().nullable().optional(),
});
