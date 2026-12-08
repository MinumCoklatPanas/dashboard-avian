'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [insecureOrigin, setInsecureOrigin] = useState(false);
  const [localhostUrl, setLocalhostUrl] = useState('');

  useEffect(() => {
    setInsecureOrigin(!window.isSecureContext);
    if (window.location.hostname === '0.0.0.0') {
      const url = new URL(window.location.href);
      url.hostname = 'localhost';
      setLocalhostUrl(url.href);
    }
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.message || 'Login failed.');
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setError('Unexpected error while logging in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-[100dvh] w-full grid place-items-center bg-slate-100 px-5 py-8">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[400px] rounded-[20px] border border-[#dbe4ed] bg-white p-8 shadow-[0_14px_40px_rgba(15,23,42,0.10)]"
      >
        <img
          src="/power-logo.png"
          alt="POWER Pipe &amp; Fitting"
          className="mx-auto mb-6 block h-auto w-[170px]"
        />

        <h1 className="mb-[7px] text-[25px] font-extrabold leading-tight text-slate-900">Login Dashboard</h1>
        <p className="mb-[22px] text-[13px] text-slate-500">Masuk ke Factory Command Center</p>

        {insecureOrigin && (
          <p role="alert" className="mb-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Login requires a secure connection so the browser can save the session cookie.{' '}
            {localhostUrl ? (
              <>For this computer, open <a className="underline" href={localhostUrl}>localhost instead</a>.</>
            ) : (
              'Use localhost on the server or HTTPS when accessing it from another device.'
            )}
          </p>
        )}

        <div>
          <label htmlFor="username" className="mb-[6px] block text-[12px] font-bold text-slate-900">
            Username
          </label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-[11px] text-sm text-slate-900 outline-none transition focus:border-[#2b6d7a] focus:ring-2 focus:ring-[#2b6d7a]/15"
            autoComplete="username"
            placeholder="Username demo"
            required
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-[6px] mt-[14px] block text-[12px] font-bold text-slate-900">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-[11px] text-sm text-slate-900 outline-none transition focus:border-[#2b6d7a] focus:ring-2 focus:ring-[#2b6d7a]/15"
            autoComplete="current-password"
            placeholder="Password demo"
            required
          />
        </div>

        {error ? <p className="mt-[9px] break-words text-[12px] text-red-700">{error}</p> : null}

        <button
          type="submit"
          className="mt-[22px] flex w-full items-center justify-center gap-2 rounded-[9px] bg-[#2b6d7a] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#245e69] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSubmitting}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M3 12h13m-5-5 5 5-5 5m3-13h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5" />
          </svg>
          {isSubmitting ? 'Signing in...' : 'Login'}
        </button>

        <p className="mt-4 text-[11px] text-slate-500">Akun demo: demo / demo123. Jangan gunakan kredensial perusahaan.</p>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] p-4 text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
