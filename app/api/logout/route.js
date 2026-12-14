import { NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME } from '../../../lib/auth/session.mjs';

export async function POST() {
  // Relative Location: request.url carries the server's bind address
  // (HOSTNAME=0.0.0.0 in Docker), not the host the browser used.
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: '/login', 'Cache-Control': 'no-store' },
  });
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
