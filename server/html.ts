import type { GalleryItem, Post } from './types.ts';
import { hasCaseStudy, caseStudyPath } from '../src/shared/config/case-study.ts';
import { escapeHtml as e, renderBody } from './validation.ts';

type Locale = 'fa' | 'en';
function document(
  locale: Locale,
  title: string,
  description: string,
  body: string,
  canonical?: string,
  extraHead = '',
) {
  const fa = locale === 'fa';
  return `<!doctype html><html lang="${locale}" dir="${fa ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#131b1e"><title>${e(title)} — ${fa ? 'برق کلیک' : 'BARGHCLICK'}</title><meta name="description" content="${e(description)}"><link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/journal.css">${canonical ? `<link rel="canonical" href="${e(canonical)}"><meta property="og:url" content="${e(canonical)}">` : ''}<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}">${extraHead}</head><body><a class="skip" href="#main">${fa ? 'رفتن به محتوا' : 'Skip to content'}</a><header><a class="brand" href="/${locale}/" dir="${fa ? 'rtl' : 'ltr'}">${fa ? 'برق کلیک' : 'BARGHCLICK'}<span>.</span></a><nav aria-label="${fa ? 'ناوبری' : 'Navigation'}"><a href="/${locale}/">${fa ? 'تجربهٔ سه‌بعدی' : 'The experience'} ↗</a><a href="/${fa ? 'en' : 'fa'}/journal/">${fa ? 'انگلیسی' : 'Persian'}</a></nav></header>${body}<footer><a href="/${locale}/">${fa ? 'شروع یک پروژه' : 'Start a project'} ↗</a><span dir="ltr">${fa ? 'برق کلیک / مهندسی برق' : 'BARGHCLICK / ELECTRICAL ENGINEERING'}</span></footer></body></html>`;
}

export function journalHtml(locale: Locale, posts: Post[], origin?: string) {
  const fa = locale === 'fa';
  const title = fa ? 'یادداشت‌های مدار' : 'The current journal.';
  const intro = fa
    ? 'ایده‌ها و تجربه‌ها؛ از نقشه تا روشنایی.'
    : 'Ideas from the installation. From blueprint to brilliance.';
  const list = posts
    .map(
      (post, index) =>
        `<article class="journal-row"><span class="index">${String(index + 1).padStart(2, '0')}</span><div><span class="category">${e(post.category || (fa ? 'مهندسی برق' : 'Electrical design'))}</span><h2><a href="/${locale}/journal/${encodeURIComponent(post.slug)}/">${e(post.title)}</a></h2><p>${e(post.excerpt)}</p><time datetime="${post.createdAt}">${new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(post.createdAt))}</time></div>${post.cover ? `<img src="${post.cover}" alt="${e(post.coverAlt)}" loading="lazy" width="480" height="320">` : `<div class="circuit-art" aria-hidden="true"><span></span><i></i><b>↗</b></div>`}</article>`,
    )
    .join('');
  return document(
    locale,
    title,
    intro,
    `<main id="main"><section class="journal-intro"><span class="eyebrow">${fa ? 'برق کلیک / دانش و تجربه' : 'BARGHCLICK / JOURNAL'}</span><h1>${title}</h1><p>${intro}</p></section><section aria-label="${fa ? 'مقاله‌ها' : 'Articles'}">${list || `<div class="empty"><span aria-hidden="true">＋</span><h2>${fa ? 'مدار تازه‌ای در راه است.' : 'A new connection is taking shape.'}</h2><p>${fa ? 'مقاله‌های تازه، به‌زودی در این‌جا.' : 'New articles will appear here as they are published.'}</p></div>`}</section></main>`,
    origin ? `${origin}/${locale}/journal/` : undefined,
    '<meta property="og:type" content="website">',
  );
}

export function articleHtml(post: Post, origin?: string) {
  const fa = post.locale === 'fa';
  const url = origin
    ? `${origin}/${post.locale}/journal/${encodeURIComponent(post.slug)}/`
    : undefined;
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    inLanguage: post.locale,
    datePublished: post.createdAt,
    dateModified: post.updatedAt,
    author: { '@type': 'Organization', name: 'BarghClick' },
    ...(url
      ? {
          mainEntityOfPage: url,
          ...(post.cover ? { image: `${origin}${post.cover}` } : {}),
        }
      : {}),
  };
  const head = `<meta property="og:type" content="article"><meta property="article:published_time" content="${post.createdAt}"><meta property="article:modified_time" content="${post.updatedAt}">${post.cover && origin ? `<meta property="og:image" content="${e(origin + post.cover)}">` : ''}<script type="application/ld+json">${JSON.stringify(structured).replace(/</g, '\\u003c')}</script>`;
  const date = new Intl.DateTimeFormat(post.locale, {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(post.createdAt));
  return document(
    post.locale,
    post.title,
    post.excerpt,
    `<main id="main" class="article"><a class="back" href="/${post.locale}/journal/">${fa ? 'بازگشت به مجله' : 'Back to journal'} ↗</a><span class="eyebrow">${e(post.category)}</span><h1>${e(post.title)}</h1><p class="deck">${e(post.excerpt)}</p><div class="byline"><span>${fa ? 'تحریریهٔ برق کلیک' : 'BarghClick editorial'}</span><time datetime="${post.createdAt}">${date}</time></div>${post.cover ? `<img class="cover" src="${post.cover}" alt="${e(post.coverAlt)}" fetchpriority="high">` : ''}<div class="prose">${renderBody(post.body)}</div><aside>${fa ? 'برای پروژهٔ خودتان آماده‌اید؟' : 'Ready to connect your own project?'} <a href="/${post.locale}/">${fa ? 'ساختمان بعدی را با هم روشن کنیم' : 'Let’s bring the next building to life'} ↗</a></aside></main>`,
    url,
    head,
  );
}

export function projectsHtml(locale: Locale, works: GalleryItem[], origin?: string) {
  const fa = locale === 'fa';
  const title = fa ? 'کارنامهٔ پروژه‌ها' : 'Project record';
  const intro = fa
    ? 'دامنهٔ کار، چالش اجرا و جزئیات تحویل؛ روایت مستند پروژه‌ها.'
    : 'Scope, installation constraints and handover. Documented work, in detail.';
  const list = works
    .filter((item) => hasCaseStudy(item, locale))
    .map(
      (item) =>
        `<article class="journal-row"><div><span class="category">${e(fa ? item.categoryFa : item.categoryEn)}</span><h2><a href="${caseStudyPath(item, locale)}">${e(fa ? item.titleFa : item.titleEn)}</a></h2><p>${e((fa ? item.descriptionFa : item.descriptionEn).slice(0, 200))}</p></div>${item.kind === 'image' ? `<img src="${e(item.src)}" alt="${e(fa ? item.altFa : item.altEn)}" loading="lazy">` : ''}</article>`,
    )
    .join('');
  return document(
    locale,
    title,
    intro,
    `<main id="main"><section class="journal-intro"><span class="eyebrow">${fa ? 'برق کلیک / کارنامهٔ پروژه‌ها' : 'BARGHCLICK / PROJECT RECORD'}</span><h1>${title}</h1><p>${intro}</p></section>${list || `<p class="empty">${fa ? 'روایت پروژه‌ها پس از افزودن رسانه و جزئیات واقعی منتشر می‌شود.' : 'Project records will appear as real media and documentation are added.'}</p>`}</main>`,
    origin ? `${origin}/${locale}/projects/` : undefined,
  );
}

export function projectHtml(locale: Locale, item: GalleryItem, origin?: string) {
  const fa = locale === 'fa',
    title = fa ? item.titleFa : item.titleEn;
  const description = fa ? item.descriptionFa : item.descriptionEn;
  const url = origin ? origin + caseStudyPath(item, locale) : undefined;
  const image = item.kind === 'image' ? item.src : item.poster;
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: title,
    description,
    inLanguage: locale,
    creator: { '@type': 'Organization', name: 'BarghClick' },
    ...(url ? { url, ...(image ? { image: origin + image } : {}) } : {}),
  };
  const extra = `<meta property="og:type" content="article">${origin && image ? `<meta property="og:image" content="${e(origin + image)}">` : ''}<script type="application/ld+json">${JSON.stringify(structured).replace(/</g, '\\u003c')}</script>`;
  const media =
    item.kind === 'image'
      ? `<img class="cover" src="${e(item.src)}" alt="${e(fa ? item.altFa : item.altEn)}" fetchpriority="high">`
      : `<video class="cover" controls playsinline preload="metadata"${item.poster ? ` poster="${e(item.poster)}"` : ''} src="${e(item.src)}">${item.captions ? `<track kind="captions" default srclang="${item.captionLanguage === 'en' ? 'en' : 'fa'}" src="${e(item.captions)}">` : ''}</video>`;
  return document(
    locale,
    title,
    description.slice(0, 300),
    `<main id="main" class="article"><a class="back" href="/${locale}/projects/">${fa ? 'کارنامهٔ پروژه‌ها' : 'Project record'} ↗</a><span class="eyebrow">${e(fa ? item.categoryFa : item.categoryEn)}</span><h1>${e(title)}</h1><div class="byline">${e([item.location, item.year].filter(Boolean).join(' / '))}</div>${media}<div class="prose">${renderBody(description)}</div><aside><a href="/${locale}/#project">${fa ? 'مسیر پروژهٔ خودتان را مشخص کنید' : 'Define the route for your project'} ↗</a></aside></main>`,
    url,
    extra,
  );
}

export function sitemapXml(posts: Post[], origin?: string, works: GalleryItem[] = []) {
  if (!origin)
    return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>';
  const paths = [
    '/fa/',
    '/en/',
    '/fa/journal/',
    '/en/journal/',
    '/fa/projects/',
    '/en/projects/',
    ...works.flatMap((item) =>
      (['fa', 'en'] as const)
        .filter((locale) => hasCaseStudy(item, locale))
        .map((locale) => caseStudyPath(item, locale)),
    ),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((path) => `<url><loc>${e(origin + path)}</loc></url>`).join('')}${posts.map((post) => `<url><loc>${e(`${origin}/${post.locale}/journal/${encodeURIComponent(post.slug)}/`)}</loc><lastmod>${post.updatedAt}</lastmod></url>`).join('')}</urlset>`;
}
