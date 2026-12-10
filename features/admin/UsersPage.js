'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FACTORIES, SUBMENUS } from '../../lib/auth/permissions.mjs';

const permissionColumns = SUBMENUS.flatMap((submenu) => FACTORIES.map((factory) => ({
  id: `${submenu.id}:${factory.code}`,
  label: `${submenu.label} ${factory.code}`,
})));

const emptyForm = { username: '', isAdmin: false, permissions: [] };

function togglePermission(permissions, id) {
  return permissions.includes(id) ? permissions.filter((item) => item !== id) : [...permissions, id];
}

async function request(url, method = 'GET', body) {
  const response = await fetch(url, {
    method,
    cache: 'no-store',
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || 'Permintaan gagal diproses.');
  return payload;
}

export default function UsersPage() {
  const [users, setUsers] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Runs one request at a time, then reloads the list so the table always shows what is stored.
  const run = async (action) => {
    setIsSaving(true);
    setError('');
    try {
      await action?.();
      setUsers((await request('/api/admin/users')).users);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Permintaan gagal diproses.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    run();
  }, []);

  const userUrl = (username) => `/api/admin/users/${encodeURIComponent(username)}`;

  const handleAdd = async (event) => {
    event.preventDefault();
    if (await run(() => request('/api/admin/users', 'POST', form))) setForm(emptyForm);
  };

  const handleDelete = (username) => {
    if (window.confirm(`Hapus user "${username}"?`)) run(() => request(userUrl(username), 'DELETE'));
  };

  return (
    <main className="min-h-screen w-full bg-background p-gutter-lg">
      <div className="mx-auto w-full max-w-[1100px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/40 pb-3">
          <h1 className="text-2xl font-black text-on-surface lg:text-3xl">Kelola User</h1>
          <Link href="/" className="rounded-lg border border-outline-variant px-3 py-1.5 text-xs font-bold text-on-surface hover:bg-surface-container-high">
            Kembali ke Dashboard
          </Link>
        </div>

        <p className="text-sm text-on-surface-variant">
          Perubahan akses dashboard berlaku saat user login berikutnya. Sesi yang sedang aktif bertahan hingga 7 hari.
        </p>

        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <form onSubmit={handleAdd} className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container p-4">
          <h2 className="text-sm font-black text-on-surface">Tambah User</h2>
          <div className="flex flex-wrap items-center gap-4">
            <input
              aria-label="Username"
              placeholder="Username"
              value={form.username}
              onChange={(event) => setForm({ ...form, username: event.target.value })}
              maxLength={64}
              required
              className="rounded-lg border border-outline-variant bg-white px-3 py-2 text-sm text-on-surface"
            />
            <label className="flex items-center gap-2 text-sm text-on-surface">
              <input type="checkbox" checked={form.isAdmin} onChange={(event) => setForm({ ...form, isAdmin: event.target.checked })} />
              Admin (akses penuh)
            </label>
            {permissionColumns.map(({ id, label }) => (
              <label key={id} className="flex items-center gap-2 text-sm text-on-surface">
                <input
                  type="checkbox"
                  checked={form.isAdmin || form.permissions.includes(id)}
                  disabled={form.isAdmin}
                  onChange={() => setForm({ ...form, permissions: togglePermission(form.permissions, id) })}
                />
                {label}
              </label>
            ))}
            <button type="submit" disabled={isSaving} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-60">
              Tambah
            </button>
          </div>
        </form>

        <div className="overflow-x-auto rounded-2xl border border-outline-variant bg-white">
          <table className="w-full text-sm text-on-surface">
            <thead className="bg-surface-container text-xs">
              <tr>
                <th className="p-3 text-left">Username</th>
                <th className="p-3">Admin</th>
                {permissionColumns.map(({ id, label }) => <th key={id} className="p-3">{label}</th>)}
                <th className="p-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {!users && (
                <tr><td colSpan={permissionColumns.length + 3} className="p-4 text-center">{isSaving ? 'Memuat...' : 'Data user belum dapat dimuat.'}</td></tr>
              )}
              {users?.map((user) => (
                <tr key={user.username} className="border-t border-outline-variant/40">
                  <td className="p-3 font-bold">{user.username}</td>
                  <td className="p-3 text-center">
                    <input
                      type="checkbox"
                      aria-label={`Admin untuk ${user.username}`}
                      checked={user.isAdmin}
                      disabled={isSaving}
                      onChange={() => run(() => request(userUrl(user.username), 'PATCH', { isAdmin: !user.isAdmin }))}
                    />
                  </td>
                  {permissionColumns.map(({ id, label }) => (
                    <td key={id} className="p-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={`${label} untuk ${user.username}`}
                        checked={user.isAdmin || user.permissions.includes(id)}
                        disabled={isSaving || user.isAdmin}
                        onChange={() => run(() => request(userUrl(user.username), 'PATCH', { permissions: togglePermission(user.permissions, id) }))}
                      />
                    </td>
                  ))}
                  <td className="p-3 text-center">
                    <button type="button" disabled={isSaving} onClick={() => handleDelete(user.username)} className="font-bold text-red-700 hover:underline disabled:opacity-60">
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
