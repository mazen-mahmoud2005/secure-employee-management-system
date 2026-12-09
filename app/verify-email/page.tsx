import styles from '../auth.module.css';
import Link from 'next/link';

export default async function VerifyEmail({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <main className={styles.shell}><aside className={styles.brand}><a href="/">◆ SecureStaff</a><h2>People first. Security always.</h2><p>Secure access to your employee workspace.</p></aside><div className={styles.panel}><section>
    <h1>Verify your email</h1>
    <p>{status === 'error' ? 'This link could not be verified. Request a new link.' : 'Check your work email for your confirmation link.'}</p>
    <Link href="/login">Back to sign in</Link>
  </section></div></main>;
}
