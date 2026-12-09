import styles from '../auth.module.css';
import Link from 'next/link';

export default function Unauthorized() {
  return <main className={styles.shell}><aside className={styles.brand}><a href="/">◆ SecureStaff</a><h2>People first. Security always.</h2><p>Secure access to your employee workspace.</p></aside><div className={styles.panel}><section><h1>Access denied</h1><p>Your account does not have access to this page.</p><Link href="/dashboard">Return to the dashboard</Link></section></div></main>;
}
