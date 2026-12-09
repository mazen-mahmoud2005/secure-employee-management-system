import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const demo = process.env.SECURESTAFF_DEMO === '1'
    || (process.env.VERCEL === '1' && !process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (!demo) return NextResponse.next();

  const { pathname } = request.nextUrl;
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (read && (pathname === '/' || pathname === '/preview')) return NextResponse.next();
  if (read && (pathname === '/login' || pathname === '/register' || pathname.startsWith('/dashboard'))) {
    return NextResponse.redirect(new URL('/preview', request.url));
  }
  return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}

export const config = {
  matcher: ['/((?!_next/static|favicon.ico).*)'],
};
