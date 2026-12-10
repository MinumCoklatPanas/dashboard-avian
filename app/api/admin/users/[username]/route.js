import { NextResponse } from 'next/server';
import { isValidPermissionList } from '../../../../../lib/auth/permissions.mjs';
import { requireAdmin } from '../../../../../lib/server/authorize';
import { UserError, deleteUser, updateUser } from '../../../../../lib/server/users.mjs';

function errorResponse(error) {
  if (error instanceof UserError) return NextResponse.json({ message: error.message }, { status: error.status });
  throw error;
}

export async function PATCH(request, { params }) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const { isAdmin, permissions } = (await request.json().catch(() => null)) || {};
  const changes = {};
  if (isAdmin !== undefined) changes.isAdmin = isAdmin;
  if (permissions !== undefined) changes.permissions = permissions;

  if (
    !Object.keys(changes).length
    || (isAdmin !== undefined && typeof isAdmin !== 'boolean')
    || (permissions !== undefined && !isValidPermissionList(permissions))
  ) {
    return NextResponse.json({ message: 'Data user tidak valid.' }, { status: 400 });
  }
  if (changes.permissions) changes.permissions = [...new Set(changes.permissions)];

  try {
    return NextResponse.json({ user: updateUser(params.username, changes) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request, { params }) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    deleteUser(params.username);
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}
