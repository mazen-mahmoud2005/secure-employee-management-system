import styles from '../auth.module.css';
import Link from 'next/link';
import { register } from '../login/actions';

export default async function Register({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <main className={styles.shell}><aside className={styles.brand}><Link href="/">◆ SecureStaff</Link><h2>People first. Security always.</h2><p>Your secure workspace for employee information, departments and account access.</p></aside><div className={styles.panel}><section>
    <h1>Create an employee account</h1>
    {status === 'error' && <p role="alert">Unable to register. Check your work email and password.</p>}
    <form action={register}>
      <label htmlFor="email">Work email</label>
      <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
      <label htmlFor="password">Password (at least 12 characters)</label>
      <input id="password" name="password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" />
      <button>Create account</button>
    </form>
    <p><Link href="/login">Back to sign in</Link></p>
  </section></div></main>;
}
