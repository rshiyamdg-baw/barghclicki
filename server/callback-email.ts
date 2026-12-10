import type { Inquiry } from './types.ts';
import { questions } from '../src/features/project-brief/model/questions.ts';
import { readinessQuestion } from '../src/features/project-brief/model/readiness.ts';

export function callbackEmail(inquiry: Inquiry, recipient: string) {
  const [projectType, phase, services] = questions.fa;
  const titleFor = (options: readonly { value: string; title: string }[], value: string) =>
    options.find((option) => option.value === value)?.title ?? value;
  return {
    from: { email: 'callbacks@barghclick.ir', name: 'برق کلیک' },
    to: recipient,
    subject: 'درخواست تماس از سایت برق کلیک',
    text: [
      `نام: ${inquiry.name}`,
      `شماره یا راه تماس: ${inquiry.contact}`,
      `نوع پروژه: ${titleFor(projectType.options, inquiry.type)}`,
      inquiry.phase && `مرحله: ${titleFor(phase.options, inquiry.phase)}`,
      inquiry.services?.length &&
        `خدمات: ${inquiry.services.map((value) => titleFor(services.options, value)).join('، ')}`,
      inquiry.readiness &&
        `آمادگی پروژه: ${titleFor(readinessQuestion(inquiry.type, 'fa').options, inquiry.readiness)}`,
      inquiry.timeline && `زمان‌بندی: ${inquiry.timeline}`,
      inquiry.location && `محل پروژه: ${inquiry.location}`,
      inquiry.message && `یادداشت:\n${inquiry.message}`,
      `زمان ثبت (UTC): ${inquiry.createdAt}`,
      `شناسه درخواست: ${inquiry.id}`,
    ]
      .filter(Boolean)
      .join('\n'),
  };
}
