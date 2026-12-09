import Subpage from '../subpage';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { identity } from '../../../lib/privileged';
import { SecurityLogs } from '../documents';


export default async function Security() {
  const context = await identity();
  if (!context) redirect('/login');
  if (!context.admin) redirect('/unauthorized');
  return <Subpage admin={context.admin} title="Security logs" description="Review recorded security events and access outcomes."><main>
    <Link href="/dashboard">Back to dashboard</Link>
    <h1>Security logs</h1>
    <SecurityLogs />
  </main></Subpage>;
}
