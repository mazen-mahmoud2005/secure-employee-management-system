import styles from '../auth.module.css';
import Link from 'next/link';
import { recover } from '../login/actions';

export default async function ForgotPassword({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <main className={styles.shell}><aside className={styles.brand}><a href="/">◆ SecureStaff</a><h2>People first. Security always.</h2><p>Secure access to your employee workspace.</p></aside><div className={styles.panel}><section>
    <h1>Recover your account</h1>
    {status === 'sent' && <p role="status">If an account exists for that email, check your inbox for a reset link.</p>}
    {status === 'invalid-link' && <p role="alert">This recovery link is invalid or expired. Request a new link below.</p>}
    {status === 'error' && <p role="alert">Enter a valid email address.</p>}
    <form action={recover}>
      <label htmlFor="email">Work email</label>
      <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
      <button>Send reset link</button>
    </form>
    <p><Link href="/login">Back to sign in</Link></p>
  </section></div></main>;
}
