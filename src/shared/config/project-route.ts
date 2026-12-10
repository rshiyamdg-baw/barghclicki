import type { Locale } from './locale';

export function projectRoute(type: string, locale: Locale) {
  const fa = locale === 'fa';
  return type === 'development'
    ? {
        code: 'DEVELOPMENT',
        title: fa ? 'مسیر پیشنهادی: بررسی فنی پروژه' : 'Suggested route: technical project review',
        steps: fa
          ? [
              'بررسی نقشه، فهرست مقادیر و مرز مسئولیت‌ها',
              'پیشنهاد فنی با گزینه‌های تأمین و برنامهٔ اجرا',
              'کنترل تغییرات، آزمون و مدارک تحویل',
            ]
          : [
              'Review drawings, quantities and responsibility boundaries',
              'Technical proposal with procurement and delivery options',
              'Change control, testing and handover records',
            ],
        next: fa
          ? 'برای گفت‌وگوی اول، نقشه‌های موجود و اطلاعات مشاور را آماده کنید؛ مدارک محرمانه را اینجا بارگذاری نکنید.'
          : 'Have available drawings and consultant details ready for the first conversation. Do not upload confidential plans here.',
      }
    : {
        code: 'FOCUSED SCOPE',
        title: fa
          ? 'مسیر پیشنهادی: اجرای محدودهٔ مشخص'
          : 'Suggested route: a focused installation scope',
        steps: fa
          ? [
              'بررسی نیاز و وضع موجود، پیش از برآورد',
              'پیشنهاد تفکیک‌شده با محدوده و استثناهای روشن',
              'هماهنگی نوبت اجرا و کنترل کیفیت تحویل',
            ]
          : [
              'Assess needs and existing conditions before estimating',
              'Itemised proposal with explicit scope and exclusions',
              'Coordinate an installation visit and handover checks',
            ],
        next: fa
          ? 'برای گفت‌وگوی اول، فهرست نیازها و چند عکس از وضع موجود آماده کنید. قیمت و زمان پس از بررسی تأیید می‌شود.'
          : 'Have a short needs list and photos of existing conditions ready. Price and timing are confirmed after review.',
      };
}
