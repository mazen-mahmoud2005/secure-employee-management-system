'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function RoleControl({ id, role }: { id: string; role: 'admin' | 'employee' }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const nextRole = role === 'admin' ? 'employee' : 'admin';

  async function change() {
    if (!window.confirm('Change this account’s role to ' + nextRole + '?')) return;
    setBusy(true);
    try {
      const response = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: id, role: nextRole }),
      });
      if (!response.ok) throw new Error();
      setFeedback('Role updated.');
      router.refresh();
    } catch {
      setFeedback('Unable to update role.');
    } finally {
      setBusy(false);
    }
  }

  return <div><p>{role}</p><button disabled={busy} onClick={change}>Set as {nextRole}</button>
    {feedback && <p role="status">{feedback}</p>}</div>;
}
