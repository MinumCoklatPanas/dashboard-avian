import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import UsersPage from '../../../features/admin/UsersPage';
import { AUTH_COOKIE_NAME, verifySessionToken } from '../../../lib/auth/session.mjs';
import { getUser } from '../../../lib/server/users.mjs';

export default async function Page() {
  const session = await verifySessionToken(cookies().get(AUTH_COOKIE_NAME)?.value);
  if (!session) redirect('/login');
  if (!getUser(session.username)?.isAdmin) redirect('/');
  return <UsersPage />;
}
