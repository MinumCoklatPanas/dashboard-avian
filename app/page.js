import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import DashboardShell from '../components/dashboard/DashboardShell';
import { AUTH_COOKIE_NAME, verifySessionToken } from '../lib/auth/session.mjs';

export default async function Page({ searchParams }) {
  const session = await verifySessionToken(cookies().get(AUTH_COOKIE_NAME)?.value);
  if (!session) redirect('/login');
  const tab = typeof searchParams?.tab === 'string' ? searchParams.tab : undefined;
  return <DashboardShell session={session} initialTab={tab} />;
}
