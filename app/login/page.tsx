import styles from '../auth.module.css';
import Link from 'next/link';
import { login } from './actions';

export default async function Login({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <main className={styles.shell}><aside className={styles.brand}><Link href="/">◆ SecureStaff</Link><h2>People first. Security always.</h2><p>Your secure workspace for employee information, departments and account access.</p></aside><div className={styles.panel}><section>
    <h1>Sign in to SecureStaff</h1>
    {status === 'error' && <p role="alert">Unable to sign in. Check your credentials and email verification.</p>}
    {status === 'limited' && <p role="alert">Too many sign-in attempts. Try again in five minutes.</p>}
    {status === 'unavailable' && <p role="alert">Sign-in is temporarily unavailable. Try again later.</p>}
    {status === 'reset' && <p role="status">Password updated. Sign in with your new password.</p>}
    <form action={login}>
      <label htmlFor="email">Work email</label>
      <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" required minLength={12} maxLength={72} autoComplete="current-password" />
      <button>Sign in</button>
    </form>
    <p><Link href="/forgot-password">Forgot password?</Link></p>
    <p><Link href="/register">Create an employee account</Link></p>
  </section></div></main>;
}
