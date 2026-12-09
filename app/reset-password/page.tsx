import styles from '../auth.module.css';
import { redirect } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { reset } from '../login/actions';

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const client = await supabase();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/forgot-password');
  const { status } = await searchParams;
  return <main className={styles.shell}><aside className={styles.brand}><a href="/">◆ SecureStaff</a><h2>People first. Security always.</h2><p>Secure access to your employee workspace.</p></aside><div className={styles.panel}><section>
    <h1>Set a new password</h1>
    {status === 'error' && <p role="alert">Unable to update your password. Check that both entries match and meet the password requirements.</p>}
    <form action={reset}>
      <label htmlFor="password">New password (at least 12 characters)</label>
      <input id="password" name="password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" />
      <label htmlFor="confirm">Confirm password</label>
      <input id="confirm" name="confirm" type="password" required minLength={12} maxLength={72} autoComplete="new-password" />
      <button>Update password</button>
    </form>
  </section></div></main>;
}
