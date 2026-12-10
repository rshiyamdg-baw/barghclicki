import type { Locale } from './locale';

export const showcase = {
  fa: {
    nav: ['شروع', 'کارنامه', 'پروژهٔ شما'],
    journal: 'مجله',
    eyebrow: 'برق کلیک / طراحی و اجرای برق هوشمند',
    title: ['پیش از اجرا،', 'مسیر روشن.'],
    intro:
      'از تأسیسات برق برج‌ها و مجتمع‌ها تا هوشمندسازی یک واحد؛ نیاز را دقیق تعریف می‌کنیم تا اجرا قابل اتکا باشد.',
    work: 'کار را ببینید',
    start: 'از پروژه‌تان بگویید',
    expertise: ['مهندسی و طراحی', 'نصب و اجرا', 'یکپارچه‌سازی هوشمند'],
    powerOn: 'اتصال دوبارهٔ سیستم',
    powerOff: 'قطع جریان سیستم',
    powerHint: 'یک لمس. یک جریان تازه.',
    live: 'سیستم یکپارچه، متصل است',
    pause: 'توقف حرکت',
    resume: 'ادامهٔ حرکت',
    workLabel: '۰۱ / کارهای ما',
    workTitle: 'جزئیات، تفاوت می‌سازند.',
    workIntro: 'از زیرساخت تا تجربهٔ فضا؛ تصویرهایی از کاری که برای ما مهم است.',
    previewNote: 'پیش‌نمایش مفهومی — تصاویر پروژه‌های واقعی به‌زودی اضافه می‌شوند.',
    previous: 'کار قبلی',
    next: 'کار بعدی',
    open: 'نگاه نزدیک‌تر',
    briefLabel: '۰۲ / پروژهٔ شما',
    briefTitle: 'شروع خوب، با یک سؤال.',
    briefIntro: 'چهار تصمیم کوتاه. یک مسیر روشن برای پروژهٔ شما.',
    assistant: 'دستیار برق کلیک',
    assistantIntro: 'دربارهٔ خدمات، روش کار یا پیش‌نویس قرارداد بپرسید.',
  },
  en: {
    nav: ['The idea', 'Selected work', 'Your project'],
    journal: 'Journal',
    eyebrow: 'BARGHCLICK / INTELLIGENT ELECTRICAL WORK',
    title: ['Before power.', 'Clarity.'],
    intro:
      'From towers and complex developments to one intelligent space. Define the scope. Coordinate the work. Deliver with precision.',
    work: 'Explore the work',
    start: 'Tell us what’s next',
    expertise: ['Engineering & design', 'Installation & delivery', 'Intelligent integration'],
    powerOn: 'Reconnect the system',
    powerOff: 'Isolate the system',
    powerHint: 'One touch. A new current.',
    live: 'ONE SYSTEM. CONNECTED.',
    pause: 'Pause motion',
    resume: 'Resume motion',
    workLabel: '01 / SELECTED WORK',
    workTitle: 'The difference is in the details.',
    workIntro:
      'From infrastructure to the experience of a space. A closer look at what matters to us.',
    previewNote: 'Concept previews — real project imagery will be added soon.',
    previous: 'Previous work',
    next: 'Next work',
    open: 'Take a closer look',
    briefLabel: '02 / YOUR NEXT PROJECT',
    briefTitle: 'Good work begins with a question.',
    briefIntro: 'Four considered decisions. A clear direction for your project.',
    assistant: 'BarghClick assistant',
    assistantIntro: 'Ask about our services, process, or a first contract draft.',
  },
} satisfies Record<Locale, unknown>;

export type GalleryItem = {
  id: string;
  titleFa: string;
  titleEn: string;
  categoryFa: string;
  categoryEn: string;
  src: string;
  kind: 'image' | 'video';
  poster: string;
  altFa: string;
  altEn: string;
  year: string;
  location: string;
  descriptionFa: string;
  descriptionEn: string;
  captions?: string;
  captionLanguage?: 'fa' | 'en';
  status: 'draft' | 'published';
  order: number;
  concept: boolean;
  fit?: 'contain';
  instagramUrl?: string;
  revision: string;
};

export const featuredPortfolio: GalleryItem[] = [
  {
    id: 'emiro-caffe',
    titleFa: 'امیرو کافه',
    titleEn: 'Emiro Caffè',
    categoryFa: 'کافه',
    categoryEn: 'CAFÉ',
    src: '/previews/emiro-caffe-views.webp',
    kind: 'image',
    poster: '',
    altFa: 'نمای بیرونی، فضای نشستن و پیشخوان امیرو کافه',
    altEn: 'Emiro Caffè storefront, seating and coffee counter',
    year: '',
    location: '',
    descriptionFa: 'سه نما از امیرو کافه، از صفحهٔ اینستاگرام کافه.',
    descriptionEn: 'Three views of Emiro Caffè from the café’s Instagram grid.',
    status: 'published',
    order: 0,
    concept: false,
    fit: 'contain',
    instagramUrl: 'https://www.instagram.com/emirocaffe/',
    revision: 'emiro-caffe-views',
  },
];
