'use client';import {useEffect,useState} from 'react';
type Doc={id:string;original_name:string;size_bytes:number;scan_status:string};type Log={id:string;actor_id:string|null;event_type:string;outcome:string;created_at:string};
export function Documents({uploadsAvailable}:{uploadsAvailable:boolean}){const [rows,R]=useState<Doc[]>([]),[msg,M]=useState(''),[busy,B]=useState(false);async function load(){try{const r=await fetch('/api/documents',{cache:'no-store'});if(!r.ok)throw Error();R(await r.json())}catch{M('Documents unavailable')}}useEffect(()=>{void load()},[]);return <section><h2>Secure documents</h2>{uploadsAvailable?<><p>PDF, PNG, JPEG · Maximum 4 MiB · Malware scan required</p><form onSubmit={async e=>{e.preventDefault();const data=new FormData(e.currentTarget);B(true);try{const r=await fetch('/api/documents',{method:'POST',body:data});if(!r.ok)throw Error();M('Document uploaded');await load()}catch{M('Upload rejected or scanning service unavailable')}finally{B(false)}}}><input aria-label="Document" name="file" type="file" required accept=".pdf,.png,.jpg,.jpeg"/><button disabled={busy}>Upload securely</button></form></>:<p role="status">New uploads are temporarily unavailable while malware scanning is offline. Previously scanned documents are still available.</p>}<p role="status">{msg}</p>{rows.map(d=><div className="line" key={d.id}><span>{d.original_name}<small>{Math.ceil(d.size_bytes/1024)} KB · {d.scan_status}</small></span>{d.scan_status==='clean'&&<a href={'/api/documents?id='+encodeURIComponent(d.id)}>Download</a>}<button className="danger" disabled={busy} onClick={async()=>{if(!confirm('Delete this document?'))return;B(true);try{const response=await fetch('/api/documents?id='+encodeURIComponent(d.id),{method:'DELETE'});if(!response.ok)throw Error();M('Document deleted');await load()}catch{M('Deletion could not be completed. Try again.')}finally{B(false)}}}>Delete</button></div>)}</section>}
export function SecurityLogs() {
  const [rows, setRows] = useState<Log[] | null>(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/security-logs', { cache: 'no-store', signal: controller.signal })
      .then(response => {
        if (!response.ok) throw Error('Security events unavailable');
        return response.json();
      })
      .then(setRows)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [revision]);

  function refresh() {
    setRows(null);
    setError(false);
    setRevision(value => value + 1);
  }

  return <section>
    <div className="actions"><h2>Security events</h2><button onClick={refresh} disabled={!rows && !error}>Refresh</button></div>
    {error ? <p role="alert">Security events are unavailable. Try refreshing.</p>
      : !rows ? <p role="status">Loading security events…</p>
        : rows.length === 0 ? <p>No events recorded.</p>
          : <div className="scroll"><table>
            <thead><tr><th scope="col">Event</th><th scope="col">Outcome</th><th scope="col">Recorded</th><th scope="col">Actor ID</th></tr></thead>
            <tbody>{rows.map(event => <tr key={event.id}>
              <td>{event.event_type.replaceAll('_', ' ')}</td>
              <td>{event.outcome}</td>
              <td><time dateTime={event.created_at}>{new Date(event.created_at).toLocaleString()}</time></td>
              <td>{event.actor_id ?? 'Unidentified'}</td>
            </tr>)}</tbody>
          </table></div>}
  </section>;
}
