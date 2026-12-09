import Subpage from '../subpage';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { identity } from '../../../lib/privileged';

export default async function AccountSettings() {
  const context = await identity();
  if (!context) redirect('/login');
  return <Subpage admin={context.admin} title="Account settings" description="Manage your account information and password."><main>
    <Link href="/dashboard">Back to dashboard</Link>
    <h1>Account settings</h1>
    <section>
      <dl>
        <dt>Email</dt><dd>{context.user.email}</dd>
        <dt>Role</dt><dd>{context.admin ? 'Administrator' : 'Employee'}</dd>
      </dl>
      <Link href="/reset-password">Change password</Link>
    </section>
  </main></Subpage>;
}
