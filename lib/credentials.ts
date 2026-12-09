import { z } from 'zod';

export const emailSchema = z.string().trim().email().max(254);
export const passwordSchema = z.string().min(12).max(72)
  .refine(password => new TextEncoder().encode(password).length <= 72);
const credentials = z.object({ email: emailSchema, password: passwordSchema });

export function parseCredentials(form: FormData) {
  return credentials.safeParse({ email: form.get('email'), password: form.get('password') });
}
