import Link from 'next/link';
import { redirect } from 'next/navigation';
import { identity } from '../../../lib/privileged';
import { SecurityLogs } from '../documents';
import '../../preview/preview.css';

export default async function Security() {
  const context = await identity();
  if (!context) redirect('/login');
  if (!context.admin) redirect('/unauthorized');
  return <div className="ss"><main>
    <Link href="/dashboard">Back to dashboard</Link>
    <h1>Security logs</h1>
    <SecurityLogs />
  </main></div>;
}
