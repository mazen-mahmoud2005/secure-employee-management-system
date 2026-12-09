'use client';
import styles from './auth.module.css';


export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className={styles.shell}><aside className={styles.brand}><a href="/">◆ SecureStaff</a><h2>People first. Security always.</h2><p>Secure access to your employee workspace.</p></aside><div className={styles.panel}><section><h1>Something went wrong</h1><p>Try loading this page again.</p><button onClick={reset}>Try again</button></section></div></main>;
}
