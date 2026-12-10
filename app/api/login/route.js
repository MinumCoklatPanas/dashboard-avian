import { NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, SESSION_MAX_AGE_SECONDS, createSessionToken } from '../../../lib/auth/session.mjs';
import { getUser } from '../../../lib/server/users.mjs';

export async function POST(request) {
  const { username, password } = await request.json();
  const expectedPassword = process.env.TEMP_PASSWORD;

  if (!expectedPassword || !process.env.AUTH_SECRET) {
    const missing = expectedPassword ? 'AUTH_SECRET' : 'TEMP_PASSWORD';
    return NextResponse.json(
      { success: false, message: `Server is missing ${missing} configuration.` },
      { status: 500 }
    );
  }

  const user = password === expectedPassword ? getUser(String(username || '').trim()) : null;
  if (!user) {
    return NextResponse.json({ success: false, message: 'Invalid username or password.' }, { status: 401 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: await createSessionToken(user),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return response;
}
