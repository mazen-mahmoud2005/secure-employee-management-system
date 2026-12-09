import styles from './auth.module.css';
import Link from 'next/link';

export default function NotFound() {
  return <main className={styles.shell}><aside className={styles.brand}><a href="/">◆ SecureStaff</a><h2>People first. Security always.</h2><p>Secure access to your employee workspace.</p></aside><div className={styles.panel}><section><h1>Page not found</h1><Link href="/">Return home</Link></section></div></main>;
}
