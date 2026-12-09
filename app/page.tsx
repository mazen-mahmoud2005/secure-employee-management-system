import Link from 'next/link';
import styles from './home.module.css';

export default function Home() {
  return <div className={styles.shell}>
    <header className={styles.header}>
      <Link className={styles.brand} href="/">SecureStaff</Link>
      <Link href="/login">Sign in</Link>
    </header>
    <main className={styles.main}>
      <div className={styles.intro}>
        <h1>Manage your team in one secure workspace</h1>
        <p>Keep employee records, departments, and staff documents organized. Your account role determines what you can access.</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/login">Open your workspace</Link>
          <Link href="/register">Create an account</Link>
        </div>
      </div>
      <div className={styles.capabilities} aria-label="Workspace features">
        <article><h2>People and departments</h2><p>Find employee records and see how your organization is structured.</p></article>
        <article><h2>Staff documents</h2><p>Access documents shared with your account. Uploads require a successful malware scan.</p></article>
        <article><h2>Administration</h2><p>Manage roles and review security events from the administrator workspace.</p></article>
      </div>
    </main>
  </div>;
}
