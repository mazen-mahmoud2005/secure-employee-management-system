'use server';

import { emailSchema, passwordSchema, parseCredentials } from '../../lib/credentials';
import { redirect } from 'next/navigation';
import { reserveSigninAttempt } from '../../lib/signin-limiter';
import { supabase } from '../../lib/supabase';

export async function login(form: FormData) {
  const values = parseCredentials(form);
  if (!values.success) redirect('/login?status=error');
  const attempt = await reserveSigninAttempt(values.data.email);
  if (attempt === 'limited') redirect('/login?status=limited');
  if (attempt === 'unavailable') redirect('/login?status=unavailable');
  const client = await supabase();
  const { error } = await client.auth.signInWithPassword(values.data);
  if (error) redirect('/login?status=error');
  redirect('/dashboard');
}

export async function register(form: FormData) {
  const values = parseCredentials(form);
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
