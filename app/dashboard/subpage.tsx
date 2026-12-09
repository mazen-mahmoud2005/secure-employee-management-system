import Link from 'next/link';
import {logout} from '../login/actions';
import './workspace.css';
export default function Subpage({admin,title,description,children}:{admin:boolean;title:string;description:string;children:React.ReactNode}){
 const links=[['Overview','/dashboard'],['Documents','/dashboard/files'],...(admin?[['Users and roles','/dashboard/users'],['Security logs','/dashboard/security']]:[]),['Account settings','/dashboard/settings']];
 return <div className="ss"><div className="workspace"><aside><strong>◆ SECURESTAFF</strong><small>{admin?'ADMIN':'EMPLOYEE'} WORKSPACE</small><nav aria-label="Workspace navigation">{links.map(([label,href])=><Link key={href} href={href} aria-current={label===title?'page':undefined}>{label}</Link>)}</nav><form action={logout}><button>Sign out</button></form></aside><article><header><div><small>SECURESTAFF / WORKSPACE</small><h1>{title}</h1></div><Link href="/dashboard">Overview</Link></header><p className="pageDescription">{description}</p>{children}</article></div></div>;
}