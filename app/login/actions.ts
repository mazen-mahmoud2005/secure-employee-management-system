'use server';
import {z} from 'zod';import {redirect} from 'next/navigation';import {supabase} from '../../lib/supabase';
const schema=z.object({email:z.string().trim().email().max(254),password:z.string().min(12).max(72).refine(v=>new TextEncoder().encode(v).length<=72)});
function parse(data:FormData){return schema.safeParse({email:data.get('email'),password:data.get('password')})}
export async function login(data:FormData){const p=parse(data);if(!p.success)redirect('/login?status=error');const s=await supabase();const {error}=await s.auth.signInWithPassword(p.data);if(error)redirect('/login?status=error');redirect('/dashboard')}
export async function register(data:FormData){const p=parse(data);if(!p.success)redirect('/login?status=error');const s=await supabase();const {error}=await s.auth.signUp(p.data);if(error)redirect('/login?status=error');redirect('/login?status=verify')}
export async function logout(){const s=await supabase();await s.auth.signOut();redirect('/login')}