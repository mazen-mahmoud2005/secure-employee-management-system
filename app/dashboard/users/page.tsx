import Subpage from '../subpage';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { identity, privileged } from '../../../lib/privileged';
import RoleControl from './role-control';

export default async function Users() {
  const context = await identity();
  if (!context) redirect('/login');
  if (!context.admin) redirect('/unauthorized');
  const { data, error } = await privileged().from('profiles')
    .select('user_id,display_name,role').order('display_name').order('user_id').limit(100);
  return <Subpage admin={context.admin} title="Users and roles" description="Review accounts and manage authorized access."><main>
    <Link href="/dashboard">Back to dashboard</Link>
    <h1>Users and roles</h1>
    <section>
      {error ? <p role="alert">Unable to load accounts.</p> : !data?.length ? <p>No accounts found.</p> :
        <div className="scroll"><table>
          <thead><tr><th>Display name</th><th>Account ID</th><th>Role</th></tr></thead>
          <tbody>{data.map(profile => <tr key={profile.user_id}>
            <td>{profile.display_name || 'Unnamed account'}</td>
            <td><code>{profile.user_id}</code></td>
            <td>{profile.user_id === context.user.id ? 'Admin (you)' :
              <RoleControl id={profile.user_id} role={profile.role} />}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </main></Subpage>;
}
