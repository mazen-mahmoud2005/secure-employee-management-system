'use server';

import { z } from 'zod';
import { redirect } from 'next/navigation';
import { supabase } from '../../lib/supabase';

const emailSchema = z.string().trim().email().max(254);
const passwordSchema = z.string().min(12).max(72)
  .refine(password => new TextEncoder().encode(password).length <= 72);
const credentials = z.object({ email: emailSchema, password: passwordSchema });

function parse(form: FormData) {
  return credentials.safeParse({ email: form.get('email'), password: form.get('password') });
}

export async function login(form: FormData) {
  const values = parse(form);
  if (!values.success) redirect('/login?status=error');
  const client = await supabase();
  const { error } = await client.auth.signInWithPassword(values.data);
  if (error) redirect('/login?status=error');
  redirect('/dashboard');
}

export async function register(form: FormData) {
  const values = parse(form);
  if (!values.success) redirect('/register?status=error');
  const client = await supabase();
  const { error } = await client.auth.signUp(values.data);
  if (error) redirect('/register?status=error');
  redirect('/verify-email');
}

export async function recover(form: FormData) {
  const email = emailSchema.safeParse(form.get('email'));
  if (!email.success) redirect('/forgot-password?status=error');
  const client = await supabase();
  await client.auth.resetPasswordForEmail(email.data);
  redirect('/forgot-password?status=sent');
}

export async function reset(form: FormData) {
  const password = passwordSchema.safeParse(form.get('password'));
  if (!password.success || password.data !== form.get('confirm')) redirect('/reset-password?status=error');
  const client = await supabase();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/forgot-password');
  const { error } = await client.auth.updateUser({ password: password.data });
  if (error) redirect('/reset-password?status=error');
  await client.auth.signOut();
  redirect('/login?status=reset');
}

export async function logout() {
  const client = await supabase();
  await client.auth.signOut();
  redirect('/login');
}
