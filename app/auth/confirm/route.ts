import { NextResponse } from 'next/server';
import { audit } from '../../../lib/privileged';
import { supabase } from '../../../lib/supabase';
import { isSameOrigin } from '../../../lib/origin';
import { readBody } from '../../../lib/request';

const privateHeaders = { 'Cache-Control': 'no-store' };
const tokenFormat = /^[A-Za-z0-9_-]{1,256}$/;

function go(path: string) {
  return new NextResponse(null, { status: 307, headers: { ...privateHeaders, Location: path } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const token = params.get('token_hash');
  const type = params.get('type');
  if (!token || !tokenFormat.test(token) || (type !== 'email' && type !== 'recovery')) {
    return go('/verify-email?status=error');
  }

  // Email scanners often open links automatically. Explicit submission leaves
  // the one-time token unused until the recipient chooses to continue.
  const title = type === 'recovery' ? 'Continue password recovery' : 'Confirm your email';
  return new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head><body><main><h1>${title}</h1><form method="post" action="/auth/confirm"><input type="hidden" name="token_hash" value="${token}"><input type="hidden" name="type" value="${type}"><button type="submit">Continue</button></form></main></body></html>`, {
    headers: { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8' },
  });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403, headers: privateHeaders });

  let params: URLSearchParams;
  try {
    const contentType = request.headers.get('content-type')?.split(';', 1)[0];
    if (contentType !== 'application/x-www-form-urlencoded') return new NextResponse(null, { status: 415, headers: privateHeaders });
    params = new URLSearchParams(new TextDecoder('utf-8', { fatal: true }).decode(await readBody(request, 1024)));
  } catch {
    return new NextResponse(null, { status: 400, headers: privateHeaders });
  }

  const token_hash = params.get('token_hash');
  const type = params.get('type');
  if (!token_hash || !tokenFormat.test(token_hash) || (type !== 'email' && type !== 'recovery')) {
    return new NextResponse(null, { status: 400, headers: privateHeaders });
  }

  const client = await supabase();
  const { data, error } = await client.auth.verifyOtp({ token_hash, type });
  await audit(error ? null : data.user?.id ?? null, type === 'recovery' ? 'auth_recovery_confirm' : 'auth_email_confirm', error ? 'denied' : 'success');
  const target = error
    ? (type === 'recovery' ? '/forgot-password?status=invalid-link' : '/verify-email?status=error')
    : (type === 'recovery' ? '/reset-password' : '/dashboard');
  return new NextResponse(null, { status: 303, headers: { ...privateHeaders, Location: target } });
}
