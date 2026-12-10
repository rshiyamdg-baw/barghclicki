'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ClientAccount, ClientProject } from '@/shared/config/client-project';

type Dashboard = { client: ClientAccount; projects: ClientProject[] };
export function ClientPortal() {
  const [locale, setLocale] = useState<'fa' | 'en'>('fa');
  const fa = locale === 'fa';
  const t = (persian: string, english: string) => (fa ? persian : english);
  const [data, setData] = useState<Dashboard | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const operation = useRef<AbortController | null>(null);
  const lock = useRef(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('lang') === 'en') setLocale('en');
    const controller = new AbortController();
    operation.current = controller;
    fetch('/api/client/projects', { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) return null;
        if (!response.ok) throw new Error('Service unavailable');
        return response.json() as Promise<Dashboard>;
      })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('UNAVAILABLE');
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false);
      });
    return () => {
      controller.abort();
      operation.current?.abort();
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = fa ? 'rtl' : 'ltr';
  }, [locale, fa]);
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const form = event.currentTarget;
    const controller = new AbortController();
    operation.current = controller;
    try {
      const response = await fetch('/api/client/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: new FormData(form).get('key') }),
        signal: controller.signal,
      });
      if (!response.ok) {
        setError(
          response.status === 429 ? 'RATE' : response.status === 401 ? 'KEY' : 'UNAVAILABLE',
        );
        return;
      }
      form.reset();
      const dashboard = await fetch('/api/client/projects', { signal: controller.signal });
      if (!dashboard.ok) throw new Error('Unavailable');
      const result = (await dashboard.json()) as Dashboard;
      if (!controller.signal.aborted) setData(result);
    } catch {
      if (!controller.signal.aborted) setError('UNAVAILABLE');
    } finally {
      lock.current = false;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  async function signOut() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const controller = new AbortController();
    operation.current = controller;
    try {
      const response = await fetch('/api/client/logout', {
        method: 'POST',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Unavailable');
      if (!controller.signal.aborted) setData(null);
    } catch {
      if (!controller.signal.aborted) setError('UNAVAILABLE');
    } finally {
      lock.current = false;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="client-shell">
      <header className="client-header">
        <a href={`/${locale}/`} dir="ltr">
          {t('برق کلیک', 'BARGHCLICK')}
          <span>.</span>
        </a>
        <div>
          <button type="button" onClick={() => setLocale(fa ? 'en' : 'fa')}>
            {fa ? 'انگلیسی' : 'Persian'}
          </button>
          {data && (
            <button type="button" disabled={busy} onClick={signOut}>
              {t('خروج', 'Sign out')}
            </button>
          )}
        </div>
      </header>
      <main id="main" className="client-main">
        <p className="eyebrow" dir="ltr">
          {t('فضای مشتری / پروژهٔ شما', 'CLIENT ACCESS / YOUR CONNECTION')}
        </p>
        <h1>
          {data
            ? t('در جریان پروژهٔ شما.', 'Connected to your project.')
            : t('پروژهٔ من', 'My project')}
        </h1>
        {error && (
          <p className="client-error" role="alert">
            {error === 'KEY'
              ? t('کلید ورود درست نیست.', 'This access key is not valid.')
              : error === 'RATE'
                ? t(
                    'تعداد تلاش‌ها زیاد است. ۱۵ دقیقه دیگر دوباره امتحان کنید.',
                    'Too many attempts. Try again after 15 minutes.',
                  )
                : t(
                    'سرویس در دسترس نیست. دوباره امتحان کنید.',
                    'The service is unavailable. Please try again.',
                  )}
          </p>
        )}
        {checking ? (
          <p role="status">{t('در حال بررسی ورود…', 'Checking your session…')}</p>
        ) : !data ? (
          <form onSubmit={signIn} className="client-login">
            <div className="portal-terminal" aria-hidden="true">
              03 / CONTROL
            </div>
            <p>
              {t(
                'برای مشاهدهٔ مراحل پروژه، از کلید خصوصی که تیم برق کلیک در اختیارتان گذاشته استفاده کنید.',
                'Use the private access key provided by the BarghClick team to view your project stages.',
              )}
            </p>
            <label>
              {t('کلید خصوصی ورود', 'Private access key')}
              <input
                name="key"
                type="password"
                dir="ltr"
                required
                maxLength={83}
                minLength={83}
                autoComplete="current-password"
                spellCheck={false}
              />
            </label>
            <button className="solid-button" disabled={busy} type="submit">
              {busy
                ? t('در حال اتصال…', 'Connecting…')
                : t('ورود به پروژه', 'Connect to my project')}
              <span aria-hidden="true">↗</span>
            </button>
            <a href={`/${locale}/#project`}>
              {t('پروژهٔ جدید دارید؟ از اینجا شروع کنید.', 'Have a new project? Start here.')} ↗
            </a>
          </form>
        ) : (
          <div className="client-dashboard">
            <p className="client-welcome">{data.client.name}</p>
            {!data.projects.length && (
              <p>
                {t(
                  'گزارش پروژه پس از ثبت توسط تیم در اینجا نمایش داده می‌شود.',
                  'Your project will appear here when the team adds its report.',
                )}
              </p>
            )}
            {data.projects.map((project) => {
              const done = project.stages.filter((stage) => stage.state === 'done').length;
              return (
                <section
                  className="client-project"
                  key={project.id}
                  aria-labelledby={`project-${project.id}`}
                >
                  <div className="client-project-heading">
                    <div>
                      <p>{project.location}</p>
                      <h2 id={`project-${project.id}`}>{project.title}</h2>
                    </div>
                    <span>
                      {done} / {project.stages.length}
                      <small>{t('مراحل تکمیل‌شده', 'stages completed')}</small>
                    </span>
                  </div>
                  <p className="client-project-summary">{project.summary}</p>
                  <div
                    className="client-stage-meter"
                    role="progressbar"
                    aria-label={t('مراحل تکمیل‌شده', 'Completed stages')}
                    aria-valuemin={0}
                    aria-valuemax={project.stages.length}
                    aria-valuenow={done}
                  >
                    <i style={{ width: `${(done / project.stages.length) * 100}%` }} />
                  </div>
                  <ol className="client-stages">
                    {project.stages.map((stage, index) => (
                      <li
                        key={stage.id}
                        data-state={stage.state}
                        aria-current={stage.state === 'active' ? 'step' : undefined}
                      >
                        <span className="stage-terminal" aria-hidden="true">
                          {stage.state === 'done' ? '✓' : `${index + 1}`}
                        </span>
                        <div>
                          <small>
                            {stage.state === 'done'
                              ? t('تکمیل‌شده', 'Completed')
                              : stage.state === 'active'
                                ? t('مرحلهٔ جاری', 'Current stage')
                                : t('در انتظار شروع', 'Pending')}
                          </small>
                          <h3>{stage.title}</h3>
                          {stage.note && <p>{stage.note}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                  <p className="client-update">
                    {t('آخرین به‌روزرسانی: ', 'Last updated: ')}
                    <time dateTime={project.updatedAt}>
                      {new Date(project.updatedAt).toLocaleString(fa ? 'fa-IR' : 'en-GB')}
                    </time>
                  </p>
                </section>
              );
            })}
          </div>
        )}
      </main>
      <footer className="client-footer">
        <span>{t('دسترسی خصوصی مشتریان', 'Private client access')}</span>
        <a href={`/${locale}/`}>{t('بازگشت به برق کلیک', 'Back to BarghClick')} ↗</a>
      </footer>
    </div>
  );
}
