'use server';

import { emailSchema, passwordSchema, parseCredentials } from '../../lib/credentials';
import { redirect } from 'next/navigation';
import { reserveSigninAttempt } from '../../lib/signin-limiter';
import { audit } from '../../lib/privileged';
import { supabase } from '../../lib/supabase';

export async function login(form: FormData) {
  const values = parseCredentials(form);
  if (!values.success) {
    await audit(null, 'auth_login', 'denied');
    redirect('/login?status=error');
  }
  const attempt = await reserveSigninAttempt(values.data.email);
  if (attempt !== 'allowed') {
    await audit(null, 'auth_login_rate_limit', attempt === 'limited' ? 'denied' : 'error');
    redirect(attempt === 'limited' ? '/login?status=limited' : '/login?status=unavailable');
  }
  const client = await supabase();
  const { data, error } = await client.auth.signInWithPassword(values.data);
  await audit(error ? null : data.user?.id ?? null, 'auth_login', error ? 'denied' : 'success');
  if (error) redirect('/login?status=error');
  redirect('/dashboard');
}

export async function register(form: FormData) {
  const values = parseCredentials(form);
  if (!values.success) {
    await audit(null, 'auth_register', 'denied');
    redirect('/register?status=error');
  }
  const client = await supabase();
  const { error } = await client.auth.signUp(values.data);
  await audit(null, 'auth_register', error ? 'denied' : 'success');
  if (error) redirect('/register?status=error');
  redirect('/verify-email');
}

export async function recover(form: FormData) {
  const email = emailSchema.safeParse(form.get('email'));
  if (!email.success) redirect('/forgot-password?status=error');
  const client = await supabase();
  const { error } = await client.auth.resetPasswordForEmail(email.data);
  await audit(null, 'auth_recovery_request', error ? 'denied' : 'success');
  redirect('/forgot-password?status=sent');
}

export async function reset(form: FormData) {
  const password = passwordSchema.safeParse(form.get('password'));
  if (!password.success || password.data !== form.get('confirm')) redirect('/reset-password?status=error');
  const client = await supabase();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/forgot-password');
  const { error } = await client.auth.updateUser({ password: password.data });
  await audit(user.id, 'auth_password_change', error ? 'denied' : 'success');
  if (error) redirect('/reset-password?status=error');
  await client.auth.signOut();
  redirect('/login?status=reset');
}

export async function logout() {
  const client = await supabase();
  const { data: { user } } = await client.auth.getUser();
  const { error } = await client.auth.signOut();
  await audit(user?.id ?? null, 'auth_logout', error ? 'error' : 'success');
  redirect('/login');
}
