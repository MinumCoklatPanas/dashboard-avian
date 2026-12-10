import { NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, verifySessionToken } from './lib/auth/session.mjs';

export async function middleware(request) {
  const { pathname, search } = request.nextUrl;
  if (pathname === '/power-logo.png') return NextResponse.next();
  const session = await verifySessionToken(request.cookies.get(AUTH_COOKIE_NAME)?.value);
  const isLoggedIn = !!session;
  const isLoginPage = pathname === '/login';

  if (!isLoggedIn && !isLoginPage) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', `${pathname}${search}`);

    return NextResponse.redirect(loginUrl);
  }

  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  if (isLoggedIn && (isLoginPage || (isAdminPage && !session.isAdmin))) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = '/';
    dashboardUrl.search = '';

    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
