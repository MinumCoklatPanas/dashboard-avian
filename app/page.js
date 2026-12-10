import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import DashboardShell from '../components/dashboard/DashboardShell';
import { AUTH_COOKIE_NAME, verifySessionToken } from '../lib/auth/session.mjs';

export default async function Page() {
  const session = await verifySessionToken(cookies().get(AUTH_COOKIE_NAME)?.value);
  if (!session) redirect('/login');
  return <DashboardShell session={session} />;
}
