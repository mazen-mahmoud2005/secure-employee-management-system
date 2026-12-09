import { createHmac } from 'node:crypto';
import { privileged } from './privileged';

export async function reserveSigninAttempt(email: string): Promise<'allowed' | 'limited' | 'unavailable'> {
  const secret = process.env.AUTH_RATE_LIMIT_KEY;
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) return 'unavailable';

  const accountKey = createHmac('sha256', Buffer.from(secret, 'hex'))
    .update(email.trim().toLowerCase())
    .digest('hex');
  try {
    const { data, error } = await privileged().rpc('securestaff_take_signin_slot', { account_key: accountKey });
    if (error || typeof data !== 'boolean') return 'unavailable';
    return data ? 'allowed' : 'limited';
  } catch {
    return 'unavailable';
  }
}
