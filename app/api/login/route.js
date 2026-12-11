import { NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, SESSION_MAX_AGE_SECONDS, createSessionToken } from '../../../lib/auth/session.mjs';
import { checkLogin } from '../../../lib/server/checkLogin.mjs';
import { getUser } from '../../../lib/server/users.mjs';

const ADMIN_USERNAME = 'admin';

// Also used for unregistered usernames, so the message does not reveal which usernames exist.
const INVALID_CREDENTIALS =
  'Incorrect username or password. Please check both and try again. If you do not have access yet, contact your administrator.';
const SERVICE_UNAVAILABLE =
  'We could not verify your password because the login service is not responding. This does not mean your password is wrong. Please try again in a few minutes, or contact your administrator if it keeps happening.';

function fail(message, status) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!process.env.AUTH_SECRET) return fail('Server is missing AUTH_SECRET configuration.', 500);

  // Only users registered in this application may log in, whatever the login API says.
  const user = username && password ? getUser(username) : null;
  if (!user) return fail(INVALID_CREDENTIALS, 401);

  let valid;
  if (user.username.toLowerCase() === ADMIN_USERNAME) {
    if (!process.env.ADMIN_PASSWORD) return fail('Server is missing ADMIN_PASSWORD configuration.', 500);
    valid = password === process.env.ADMIN_PASSWORD;
  } else {
    try {
      valid = await checkLogin(username, password);
    } catch (error) {
      console.error('Login API check failed:', error);
      return fail(SERVICE_UNAVAILABLE, 502);
    }
  }
  if (!valid) return fail(INVALID_CREDENTIALS, 401);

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
