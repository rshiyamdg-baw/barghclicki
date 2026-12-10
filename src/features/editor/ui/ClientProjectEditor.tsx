'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ClientAccount, ClientProject, ProjectStage } from '@/shared/config/client-project';

type Draft = Omit<ClientProject, 'id' | 'revision' | 'updatedAt'> & {
  id?: string;
  revision?: string;
};
const stage = (): ProjectStage => ({
  id: crypto.randomUUID(),
  title: '',
  state: 'pending',
  note: '',
});
const blank = (clientId = ''): Draft => ({
  clientId,
  title: '',
  location: '',
  summary: '',
  stages: [stage()],
});
type Dashboard = { accounts: ClientAccount[]; projects: ClientProject[] };
export function ClientProjectEditor({ fa }: { fa: boolean }) {
  const t = (persian: string, english: string) => (fa ? persian : english);
  const [dashboard, setDashboard] = useState<Dashboard>({ accounts: [], projects: [] });
  const [draft, setDraft] = useState<Draft>(blank);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const controller = useRef<AbortController | null>(null);
  const lock = useRef(false);
  useEffect(() => {
    const request = new AbortController();
    controller.current = request;
    fetch('/api/admin/client-projects', { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load client projects');
        return response.json() as Promise<Dashboard>;
      })
      .then((data) => {
        if (!request.signal.aborted) setDashboard(data);
      })
      .catch((e) => {
        if (!request.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => {
      request.abort();
      controller.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const prevent = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [dirty]);
  async function mutate<T>(path: string, data: unknown, success: (result: T) => void) {
    if (lock.current || loading) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    const request = new AbortController();
    controller.current = request;
    try {
      const response = await fetch(`/api/admin/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: request.signal,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to save');
      if (!request.signal.aborted) success(result as T);
    } catch (e) {
      if (!request.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to save');
    } finally {
      lock.current = false;
      if (!request.signal.aborted) setBusy(false);
    }
  }
  function update(value: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...value }));
    setDirty(true);
    setMessage('');
  }
  function select(project?: ClientProject) {
    if (
      busy ||
      (dirty &&
        !window.confirm(t('تغییرات ذخیره نشده را کنار بگذاریم؟', 'Discard unsaved changes?')))
    )
      return;
    setDraft(project ?? blank(draft.clientId));
    setDirty(false);
    setError('');
    setMessage('');
  }
  function updateStage(index: number, value: Partial<ProjectStage>) {
    update({
      stages: draft.stages.map((item, position) =>
        position === index ? { ...item, ...value } : item,
      ),
    });
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void mutate<ClientProject>('client-projects', draft, (saved) => {
      setDraft(saved);
      setDirty(false);
      setDashboard((current) => ({
        ...current,
        projects: [saved, ...current.projects.filter((item) => item.id !== saved.id)],
      }));
      setMessage(
        t(
          'گزارش ذخیره شد و برای همین مشتری قابل مشاهده است.',
          'Saved. The assigned client can now see this report.',
        ),
      );
    });
  }
  return (
    <section className="client-admin" aria-label={t('پروژه‌های مشتریان', 'Client projects')}>
      <h2>{t('اتصال مشتری به پروژه', 'Connect a client to their project')}</h2>
      <p>
        {t(
          'گزارش‌ها خصوصی‌اند. کلید ورود فقط یک بار نمایش داده می‌شود؛ آن را مستقیم و امن به مشتری بدهید.',
          'Reports are private. Access keys are shown once; share each key directly and securely with its client.',
        )}
      </p>
      {loading && <p role="status">{t('در حال بارگذاری…', 'Loading…')}</p>}
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <form
        className="client-create-account"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          void mutate<{ account: ClientAccount; key: string }>(
            'client-accounts',
            { name: new FormData(form).get('name') },
            (result) => {
              setDashboard((current) => ({
                ...current,
                accounts: [result.account, ...current.accounts],
              }));
              setPrivateKey(result.key);
              if (!draft.id) update({ clientId: result.account.id });
              form.reset();
            },
          );
        }}
      >
        <label>
          {t('نام مشتری جدید', 'New client name')}
          <input name="name" required maxLength={120} />
        </label>
        <button type="submit" disabled={busy || loading || !!privateKey}>
          {t('ساخت حساب و کلید ورود', 'Create account & access key')}
        </button>
      </form>
      {privateKey && (
        <div className="client-key-reveal">
          <strong>{t('کلید خصوصی — اکنون ذخیره کنید', 'Private key — save it now')}</strong>
          <textarea
            aria-label={t('کلید خصوصی مشتری', 'Client private key')}
            readOnly
            value={privateKey}
            dir="ltr"
            rows={3}
          />
          <button type="button" onClick={() => setPrivateKey('')}>
            {t('ذخیره کردم، پنهان شود', 'Saved it — dismiss')}
          </button>
        </div>
      )}
      <div className="client-admin-columns">
        <aside>
          <button type="button" disabled={busy || loading} onClick={() => select()}>
            {t('پروژهٔ جدید', 'New project')} ＋
          </button>
          {dashboard.projects.map((project) => (
            <button
              type="button"
              key={project.id}
              disabled={busy}
              aria-pressed={draft.id === project.id}
              onClick={() => select(project)}
            >
              {project.title}
              <small>
                {dashboard.accounts.find((account) => account.id === project.clientId)?.name}
              </small>
            </button>
          ))}
        </aside>
        <form onSubmit={save} className="client-project-editor">
          <fieldset disabled={busy || loading}>
            <label>
              {t('حساب مشتری', 'Client account')}
              <select
                value={draft.clientId}
                disabled={!!draft.id}
                required
                onChange={(event) => update({ clientId: event.target.value })}
              >
                <option value="">{t('انتخاب مشتری', 'Choose a client')}</option>
                {dashboard.accounts.map((account) => (
                  <option value={account.id} key={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
            {draft.clientId && (
              <div className="client-key-actions">
                <button
                  type="button"
                  disabled={!!privateKey}
                  onClick={() => {
                    if (
                      !window.confirm(
                        t(
                          'کلید قبلی و همهٔ ورودهای مشتری باطل شود و کلید جدید بسازیم؟',
                          'Replace the access key and revoke all existing client sessions?',
                        ),
                      )
                    )
                      return;
                    void mutate<{ key: string }>(
                      `client-accounts/${draft.clientId}/rotate`,
                      {},
                      (result) => setPrivateKey(result.key),
                    );
                  }}
                >
                  {t('تعویض کلید ورود', 'Replace access key')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      !window.confirm(
                        t(
                          'دسترسی این مشتری بسته شود؟ گزارش‌ها باقی می‌مانند.',
                          'Revoke this client’s access? Reports will remain saved.',
                        ),
                      )
                    )
                      return;
                    void mutate(`client-accounts/${draft.clientId}/revoke`, {}, () => {
                      setPrivateKey('');
                      setMessage(
                        t(
                          'دسترسی بسته شد. برای اتصال دوباره کلید جدید بسازید.',
                          'Access revoked. Replace the key to restore access.',
                        ),
                      );
                    });
                  }}
                >
                  {t('بستن دسترسی', 'Revoke access')}
                </button>
              </div>
            )}
            <label>
              {t('عنوان پروژه', 'Project title')}
              <input
                required
                maxLength={180}
                value={draft.title}
                onChange={(event) => update({ title: event.target.value })}
              />
            </label>
            <label>
              {t('محل پروژه (اختیاری)', 'Location (optional)')}
              <input
                maxLength={180}
                value={draft.location}
                onChange={(event) => update({ location: event.target.value })}
              />
            </label>
            <label>
              {t('آخرین گزارش یا توضیح پروژه', 'Latest update or project summary')}
              <textarea
                rows={3}
                maxLength={3000}
                value={draft.summary}
                onChange={(event) => update({ summary: event.target.value })}
              />
            </label>
            <h3>{t('مراحل واقعی پروژه', 'Project stages')}</h3>
            <p>
              {t(
                'نام مراحل را برای همین پروژه بنویسید. شمارندهٔ پیشرفت تعداد مراحل تکمیل‌شده را نشان می‌دهد، نه درصد اجرای فیزیکی.',
                'Name the stages for this project. Progress counts completed stages; it is not a physical completion percentage.',
              )}
            </p>
            {draft.stages.map((item, index) => (
              <div className="client-stage-editor" key={item.id}>
                <label>
                  {t('نام مرحله', 'Stage title')} {index + 1}
                  <input
                    required
                    maxLength={140}
                    value={item.title}
                    onChange={(event) => updateStage(index, { title: event.target.value })}
                  />
                </label>
                <label>
                  {t('وضعیت', 'Status')} {index + 1}
                  <select
                    aria-label={`${t('وضعیت', 'Status')} ${index + 1}`}
                    value={item.state}
                    onChange={(event) =>
                      updateStage(index, { state: event.target.value as ProjectStage['state'] })
                    }
                  >
                    <option value="pending">{t('در انتظار شروع', 'Pending')}</option>
                    <option value="active">{t('مرحلهٔ جاری', 'Current')}</option>
                    <option value="done">{t('تکمیل‌شده', 'Completed')}</option>
                  </select>
                </label>
                <label>
                  {t('گزارش مرحله', 'Stage note')} {index + 1}
                  <textarea
                    rows={2}
                    maxLength={1800}
                    value={item.note}
                    onChange={(event) => updateStage(index, { note: event.target.value })}
                  />
                </label>
                <button
                  type="button"
                  disabled={draft.stages.length === 1}
                  onClick={() =>
                    update({ stages: draft.stages.filter((_, position) => position !== index) })
                  }
                >
                  {t('حذف مرحله', 'Remove stage')}
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={draft.stages.length >= 12}
              onClick={() => update({ stages: [...draft.stages, stage()] })}
            >
              {t('افزودن مرحله', 'Add stage')} ＋
            </button>
            <button type="submit" className="client-save-project" disabled={!dirty}>
              {t('ذخیرهٔ گزارش پروژه', 'Save project report')}
            </button>
          </fieldset>
        </form>
      </div>
    </section>
  );
}
