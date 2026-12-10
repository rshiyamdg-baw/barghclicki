import type { Locale } from '@/shared/config/locale';

export function readinessQuestion(type: string, locale: Locale) {
  const fa = locale === 'fa',
    large = type === 'development';
  return {
    key: 'readiness' as const,
    title: large
      ? fa
        ? 'چه مدارکی برای بررسی آماده است؟'
        : 'What is ready for technical review?'
      : fa
        ? 'نیاز شما چقدر مشخص است؟'
        : 'How clearly is the work defined?',
    hint: large
      ? fa
        ? 'برای پیشنهاد دقیق، نقطهٔ شروع فنی را مشخص کنیم.'
        : 'Choose the technical starting point for a useful proposal.'
      : fa
        ? 'ابتدا محدوده را روشن کنیم؛ بعد دربارهٔ هزینه صحبت کنیم.'
        : 'Clarify the scope first, then discuss the cost.',
    options: large
      ? [
          {
            value: 'drawings',
            title: fa ? 'نقشه‌ها آماده است' : 'Drawings are available',
            detail: fa ? 'برای بازبینی و هماهنگی اجرا' : 'Ready for review and coordination',
          },
          {
            value: 'quantities',
            title: fa ? 'نقشه و فهرست مقادیر' : 'Drawings and quantities',
            detail: fa
              ? 'برای پیشنهاد فنی و مقایسهٔ گزینه‌ها'
              : 'Ready to compare technical and procurement options',
          },
          {
            value: 'design-needed',
            title: fa ? 'به تعریف و طراحی نیاز داریم' : 'We need scope and design',
            detail: fa ? 'هنوز مدارک کامل نیست' : 'The documentation is not complete yet',
          },
        ]
      : [
          {
            value: 'defined',
            title: fa ? 'فهرست کار مشخص است' : 'The work is defined',
            detail: fa ? 'برای بررسی و پیشنهاد اجرا' : 'Ready for assessment and a proposal',
          },
          {
            value: 'survey',
            title: fa ? 'ابتدا بررسی وضع موجود' : 'Assess the existing installation',
            detail: fa
              ? 'قبل از انتخاب تجهیزات یا اجرا'
              : 'Before choosing equipment or installation',
          },
          {
            value: 'advice',
            title: fa ? 'برای انتخاب راه‌حل راهنمایی می‌خواهم' : 'Help me choose a solution',
            detail: fa ? 'برای اولویت‌بندی نیازها' : 'Start by prioritising the needs',
          },
        ],
  };
}
