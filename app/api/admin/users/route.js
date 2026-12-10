import { NextResponse } from 'next/server';
import { isValidPermissionList } from '../../../../lib/auth/permissions.mjs';
import { requireAdmin } from '../../../../lib/server/authorize';
import { UserError, createUser, listUsers } from '../../../../lib/server/users.mjs';

export async function GET(request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  return NextResponse.json({ users: listUsers() }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const { isAdmin = false, permissions = [] } = body || {};

  if (!username || username.length > 64) {
    return NextResponse.json({ message: 'Username wajib diisi (maksimal 64 karakter).' }, { status: 400 });
  }
  if (typeof isAdmin !== 'boolean' || !isValidPermissionList(permissions)) {
    return NextResponse.json({ message: 'Data user tidak valid.' }, { status: 400 });
  }

  try {
    const user = createUser({ username, isAdmin, permissions: [...new Set(permissions)] });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (error instanceof UserError) return NextResponse.json({ message: error.message }, { status: error.status });
    throw error;
  }
}
