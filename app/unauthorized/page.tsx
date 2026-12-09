import Link from 'next/link';

export default function Unauthorized() {
  return <main><section><h1>Access denied</h1><p>Your account does not have access to this page.</p><Link href="/dashboard">Return to the dashboard</Link></section></main>;
}
