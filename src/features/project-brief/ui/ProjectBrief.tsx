'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Locale } from '@/shared/config/locale';
import { questions } from '../model/questions';
import { readinessQuestion } from '../model/readiness';
import { projectRoute } from '@/shared/config/project-route';
import { useExperience, useExperienceApi } from '@/entities/experience/model/provider';

type Answers = {
  type: string;
  phase: string;
  services: string[];
  readiness: string;
};
export function ProjectBrief({ locale }: { locale: Locale }) {
  const fa = locale === 'fa';
  const t = (persian: string, english: string) => (fa ? persian : english);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({
    type: '',
    phase: '',
    services: [],
    readiness: '',
  });
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const heading = useRef<HTMLHeadingElement>(null);
  const submitting = useRef(false);
  const submission = useRef<AbortController | null>(null);
  useEffect(() => () => submission.current?.abort(), []);
  const preset = useExperience((state) => state.briefPreset);
  const store = useExperienceApi();
  const sequence = [
    questions[locale][0],
    questions[locale][1],
    questions[locale][2],
    readinessQuestion(answers.type, locale),
  ];
  const question = sequence[step];
  const route = projectRoute(answers.type, locale);
  useEffect(() => {
    if (!preset || submitting.current || status === 'sent') return;
    moved.current = true;
    setAnswers({ type: preset, phase: '', services: [], readiness: '' });
    setStep(1);
    store.setState({ briefPreset: null });
  }, [preset, store, status]);
  const selected = question ? answers[question.key] : '';
  const valid = Array.isArray(selected) ? selected.length > 0 : !!selected;
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current && step >= 0) heading.current?.focus({ preventScroll: true });
  }, [step]);
  function move(next: number) {
    moved.current = true;
    setStep(next);
  }
  function choose(value: string) {
    if (!question) return;
    if (question.key === 'services')
      setAnswers((current) => ({
        ...current,
        services: current.services.includes(value)
          ? current.services.filter((item) => item !== value)
          : [...current.services, value],
      }));
    else
      setAnswers((current) => ({
        ...current,
        [question.key]: value,
        ...(question.key === 'type' ? { readiness: '' } : {}),
      }));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setStatus('sending');
    const controller = new AbortController();
    submission.current = controller;
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/inquiries', {
        signal: controller.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...answers,
          name: form.get('name'),
          phone: form.get('phone'),
          location: form.get('location'),
          message: form.get('message') || '',
          website: form.get('website') || '',
          locale,
        }),
      });
      if (!response.ok) throw new Error('Unable to submit');
      if (!controller.signal.aborted) setStatus('sent');
    } catch {
      if (!controller.signal.aborted) setStatus('error');
    } finally {
      submitting.current = false;
    }
  }
  return (
    <div className="guided-brief" data-step={step}>
      <nav className="brief-progress" aria-label={t('مراحل تعریف پروژه', 'Project brief progress')}>
        {sequence.map((item, index) => (
          <button
            key={item.key}
            type="button"
            disabled={index > step || status === 'sending' || status === 'sent'}
            aria-current={step === index ? 'step' : undefined}
            data-connected={index < step || status === 'sent'}
            aria-label={`${item.title}${index < step ? t('، متصل', ', connected') : ''}`}
            onClick={() => move(index)}
          >
            <span>{index < step ? '✓' : `0${index + 1}`}</span>
            <small>
              {
                (fa
                  ? ['پروژه', 'مرحله', 'خدمات', 'آمادگی']
                  : ['Project', 'Stage', 'Services', 'Readiness'])[index]
              }
            </small>
            <i />
          </button>
        ))}
        <span className="brief-contact-step">{t('اتصال', 'CONNECT')}</span>
      </nav>
      {status === 'sent' ? (
        <div className="brief-success" role="status">
          <span aria-hidden="true">↗</span>
          <h3>{t('مسیر پروژهٔ شما مشخص شد.', 'Your next connection is taking shape.')}</h3>
          <p>
            {t(
              'درخواستتان ثبت شد. تیم برق کلیک برای پیگیری با شمارهٔ شما تماس می‌گیرد.',
              'We received your request. The BarghClick team will call you at the number you provided.',
            )}
          </p>
          <button
            className="text-button"
            type="button"
            onClick={() => {
              setStatus('idle');
              setStep(0);
              setAnswers({ type: '', phase: '', services: [], readiness: '' });
            }}
          >
            {t('تعریف پروژهٔ دیگر', 'Start another brief')}
          </button>
        </div>
      ) : question ? (
        <div className="brief-question" key={question.key}>
          <span className="brief-step-count" dir="ltr">
            0{step + 1} / 04
          </span>
          <h3 ref={heading} tabIndex={-1}>
            {question.title}
          </h3>
          <p>{question.hint}</p>
          <fieldset className="brief-choices">
            <legend className="sr-only">{question.title}</legend>
            {question.options.map((option, index) => (
              <label
                key={option.value}
                className="brief-choice"
                data-selected={
                  Array.isArray(selected)
                    ? selected.includes(option.value)
                    : selected === option.value
                }
              >
                <input
                  type={question.key === 'services' ? 'checkbox' : 'radio'}
                  name={question.key}
                  value={option.value}
                  checked={
                    Array.isArray(selected)
                      ? selected.includes(option.value)
                      : selected === option.value
                  }
                  onChange={() => choose(option.value)}
                />
                <span className="choice-index" aria-hidden="true">
                  0{index + 1}
                </span>
                <span>
                  <strong>{option.title}</strong>
                  <small>{option.detail}</small>
                </span>
                <span className="choice-check" aria-hidden="true">
                  ＋
                </span>
              </label>
            ))}
          </fieldset>
          <div className="brief-actions">
            <button
              className="text-button"
              type="button"
              disabled={step === 0}
              onClick={() => move(step - 1)}
            >
              {t('بازگشت', 'Back')}
            </button>
            <button
              className="solid-button"
              type="button"
              disabled={!valid}
              onClick={() => move(step + 1)}
            >
              {step === 3
                ? t('ثبت راه ارتباطی', 'Make the connection')
                : t('سؤال بعدی', 'Next question')}
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="brief-contact-form">
          <span className="brief-step-count" dir="ltr">
            {t('پروژهٔ شما / آغاز گفت‌وگو', 'YOUR PROJECT / LET’S CONNECT')}
          </span>
          <h3 ref={heading} tabIndex={-1}>
            {t('چطور با شما در ارتباط باشیم؟', 'How can we reach you?')}
          </h3>
          <div className="brief-summary">
            {sequence.map((item) => {
              const value = answers[item.key];
              return (
                <span key={item.key}>
                  {item.options
                    .filter((option) =>
                      Array.isArray(value) ? value.includes(option.value) : value === option.value,
                    )
                    .map((option) => option.title)
                    .join(' · ')}
                </span>
              );
            })}
          </div>
          <details
            className="brief-route"
            aria-label={t('مسیر پیشنهادی پروژه', 'Suggested project route')}
          >
            <summary>
              {route.title}
              <span aria-hidden="true">＋</span>
            </summary>
            <ol>
              {route.steps.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
            <p>{route.next}</p>
            <a
              download="barghclick-project-brief.txt"
              href={`data:text/plain;charset=utf-8,${encodeURIComponent(
                [
                  route.title,
                  ...sequence.map((item) =>
                    item.options
                      .filter((option) =>
                        Array.isArray(answers[item.key])
                          ? answers.services.includes(option.value)
                          : answers[item.key] === option.value,
                      )
                      .map((option) => option.title)
                      .join(' / '),
                  ),
                  ...route.steps,
                  route.next,
                ].join('\n'),
              )}`}
            >
              {t('ذخیرهٔ خلاصهٔ پروژه', 'Save your project brief')} ↓
            </a>
          </details>
          <div className="field-pair">
            <label>
              {t('نام شما', 'Your name')}
              <input name="name" required autoComplete="name" maxLength={100} />
            </label>
            <label>
              {t('شماره تماس برای پیگیری', 'Callback phone number')}
              <input
                name="phone"
                type="tel"
                required
                autoComplete="tel"
                dir="ltr"
                maxLength={30}
                pattern={String.raw`[+0-9۰-۹٠-٩\s\(\)\-]{7,30}`}
              />
            </label>
          </div>
          <label>
            {t('شهر یا محل پروژه (اختیاری)', 'Project location (optional)')}
            <input name="location" autoComplete="address-level2" maxLength={120} />
          </label>
          <label>
            {t('یادداشت شما (اختیاری)', 'Your notes (optional)')}
            <textarea
              name="message"
              rows={3}
              maxLength={3000}
              placeholder={t(
                'متراژ، تعداد واحدها یا نکته‌ای که برای شما مهم است…',
                'Floor area, number of units, or anything that matters to you…',
              )}
            />
          </label>
          <div className="honey-field" aria-hidden="true">
            <label>
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <p className="form-note">
            {t(
              'اطلاعات شما برای بررسی همین درخواست پروژه استفاده می‌شود.',
              'Your details are used to review this project enquiry.',
            )}
          </p>
          {status === 'error' && (
            <p className="form-error" role="alert">
              {t(
                'ثبت نشد. دوباره تلاش کنید؛ انتخاب‌های شما حفظ شده است.',
                'Could not submit. Your choices are still here—please retry.',
              )}
            </p>
          )}
          <div className="brief-actions">
            <button
              className="text-button"
              type="button"
              disabled={status === 'sending'}
              onClick={() => move(3)}
            >
              {t('بازگشت', 'Back')}
            </button>
            <button className="solid-button" type="submit" disabled={status === 'sending'}>
              {status === 'sending'
                ? t('در حال ثبت…', 'Sending…')
                : t('درخواست تماس', 'Request a callback')}
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
