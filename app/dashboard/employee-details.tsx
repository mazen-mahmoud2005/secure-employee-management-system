'use client';

import { useEffect, useRef, useState } from 'react';

type Details = {
  id: string;
  full_name: string;
  position: string;
  department: string;
};

export default function EmployeeDetails({ record, onClose }: { record: Details; onClose: () => void }) {
  const [salary,setSalary]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  async function reveal(){setBusy(true);try{const r=await fetch('/api/salary?id='+encodeURIComponent(record.id),{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();setSalary(new Intl.NumberFormat('en-EG',{style:'currency',currency:'EGP'}).format(data.salary));}catch{setSalary('Salary unavailable');}finally{setBusy(false);}}
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return <dialog ref={dialog} onClose={onClose} aria-labelledby="employee-details-title">
    <h2 id="employee-details-title">{record.full_name}</h2>
    <dl>
      <dt>Position</dt><dd>{record.position}</dd>
      <dt>Department</dt><dd>{record.department}</dd>
    <dt>Salary</dt><dd>{salary===null?<button type="button" disabled={busy} onClick={reveal}>{busy?'Loading…':'View salary'}</button>:<>{salary} <button type="button" onClick={()=>setSalary(null)}>Hide</button></>}</dd></dl>
    <form method="dialog"><button autoFocus>Close</button></form>
  </dialog>;
}
