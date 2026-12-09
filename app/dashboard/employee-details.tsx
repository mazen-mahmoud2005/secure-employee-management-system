'use client';

import { useEffect, useRef } from 'react';

type Details = {
  full_name: string;
  position: string;
  department: string;
};

export default function EmployeeDetails({ record, onClose }: { record: Details; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return <dialog ref={dialog} onClose={onClose} aria-labelledby="employee-details-title">
    <h2 id="employee-details-title">{record.full_name}</h2>
    <dl>
      <dt>Position</dt><dd>{record.position}</dd>
      <dt>Department</dt><dd>{record.department}</dd>
    </dl>
    <form method="dialog"><button autoFocus>Close</button></form>
  </dialog>;
}
