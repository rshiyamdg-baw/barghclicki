import type { GalleryItem } from './showcase';
import type { Locale } from './locale';

export function hasCaseStudy(item: GalleryItem, locale: Locale) {
  return (
    !item.concept &&
    item.status === 'published' &&
    (locale === 'fa' ? item.descriptionFa : item.descriptionEn).trim().length >= 180
  );
}
export const caseStudyPath = (item: GalleryItem, locale: Locale) =>
  `/${locale}/projects/${item.id}/`;
