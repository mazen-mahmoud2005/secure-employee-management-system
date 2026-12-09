'use client';
import {useEffect,useState} from 'react';
import DepartmentChart,{type DepartmentTotal} from './department-chart';
type Report={employees:number;departments:number;departmentTotals:DepartmentTotal[];generatedAt:string};
export default function Reports(){const [report,setReport]=useState<Report|null>(null),[error,setError]=useState(false);
useEffect(()=>{const c=new AbortController();fetch('/api/reports',{cache:'no-store',signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(setReport).catch(()=>{if(!c.signal.aborted)setError(true)});return()=>c.abort()},[]);
if(error)return <section role="alert">Reports unavailable. Reopen this page to retry.</section>;
if(!report)return <section role="status">Loading report…</section>;
return <><div className="metrics"><section><small>Total employees</small><h2>{report.employees}</h2></section><section><small>Departments</small><h2>{report.departments}</h2></section></div><DepartmentChart totals={report.departmentTotals}/><section><p>Generated: {new Date(report.generatedAt).toLocaleString()}</p><button onClick={()=>window.print()}>Print report</button></section></>;
}