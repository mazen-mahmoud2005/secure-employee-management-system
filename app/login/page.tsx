import styles from '../auth.module.css';
import Link from 'next/link';
import { login } from './actions';

export default async function Login({ searchParams }: { searchParams: Promise<{ status?: string; role?: string }> }) {
  const { status, role } = await searchParams;
  const selected = role === 'admin' || role === 'employee' ? role : null;
  return <main className={styles.shell}><aside className={styles.brand}><Link href="/">◆ SecureStaff</Link><h2>People first. Security always.</h2><p>Your secure workspace for employee information, departments and account access.</p></aside><div className={styles.panel}><section>
    <h1>{selected === 'admin' ? 'Administrator sign in' : selected === 'employee' ? 'Employee sign in' : 'Sign in to SecureStaff'}</h1>
    <div className={styles.roles}><Link aria-current={selected==='admin'?'page':undefined} href="/login?role=admin">Administrator</Link><Link aria-current={selected==='employee'?'page':undefined} href="/login?role=employee">Employee</Link></div>
    <p>{selected==='admin'?'For authorized administrators only.':selected==='employee'?'Access your own employee workspace.':'Choose your portal or sign in and we will identify your account role.'}</p>
    {status==='role'&&<p role="alert">This account is not authorized for the selected portal. Choose the correct portal and sign in again.</p>}
    {status === 'error' && <p role="alert">Unable to sign in. Check your credentials and email verification.</p>}
    {status === 'limited' && <p role="alert">Too many sign-in attempts. Try again in five minutes.</p>}
    {status === 'unavailable' && <p role="alert">Sign-in is temporarily unavailable. Try again later.</p>}
    {status === 'reset' && <p role="status">Password updated. Sign in with your new password.</p>}
    <form action={login}><input type="hidden" name="portal" value={selected??''}/>
      <label htmlFor="email">Work email</label>
      <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" required minLength={12} maxLength={72} autoComplete="current-password" />
      <button>Sign in</button>
    </form>
    <p><Link href="/forgot-password">Forgot password?</Link></p>
    {selected!=='admin'&&<p><Link href="/register">Create an employee account</Link></p>}
  </section></div></main>;
}
