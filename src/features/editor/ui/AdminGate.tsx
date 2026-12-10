'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AdminPanel } from './AdminPanel';

export function AdminGate() {
  const [state, setState] = useState<'checking' | 'signed-out' | 'signed-in'>('checking');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  const signingIn = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    fetch('/api/admin/session', { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) setState(response.ok ? 'signed-in' : 'signed-out');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState('signed-out');
          setError('بررسی اتصال ناموفق بود. دوباره تلاش کنید.');
        }
      });
    return () => active.current?.abort();
  }, []);
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signingIn.current) return;
    signingIn.current = true;
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    const controller = new AbortController();
    active.current = controller;
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: new FormData(form).get('key') }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Unable to sign in.');
      if (!controller.signal.aborted) {
        form.reset();
        setState('signed-in');
      }
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(failure instanceof Error ? failure.message : 'Unable to sign in.');
    } finally {
      signingIn.current = false;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  if (state === 'signed-in') return <AdminPanel />;
  return (
    <main className="admin-sign-in" dir="rtl">
      <a href="/fa/" className="footer-brand" dir="ltr">
        BARGHCLICK<span>.</span>
      </a>
      <h1>ورود به مدیریت</h1>
      {state === 'checking' ? (
        <p role="status">در حال بررسی نشست…</p>
      ) : (
        <form onSubmit={signIn}>
          <label htmlFor="admin-key">کلید خصوصی مدیریت / Administrator key</label>
          <input
            id="admin-key"
            name="key"
            type="password"
            autoComplete="current-password"
            required
            maxLength={46}
            minLength={46}
            dir="ltr"
          />
          <p>کلید در حافظهٔ دائمی برنامه ذخیره نمی‌شود. نشست مدیریت پس از یک ساعت پایان می‌یابد.</p>
          <button className="solid-button" type="submit" disabled={busy}>
            {busy ? 'در حال ورود…' : 'ورود / Sign in'}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
