import { NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token_hash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const go = (path: string) => {
    const response = new NextResponse(null, { status: 307, headers: { Location: path } });
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
  };
  if (!token_hash || token_hash.length > 256 || (type !== 'email' && type !== 'recovery')) {
    return go('/verify-email?status=error');
  }
  const client = await supabase();
  const { error } = await client.auth.verifyOtp({ token_hash, type });
  if (error) return go(type === 'recovery' ? '/forgot-password?status=error' : '/verify-email?status=error');
  return go(type === 'recovery' ? '/reset-password' : '/dashboard');
}
