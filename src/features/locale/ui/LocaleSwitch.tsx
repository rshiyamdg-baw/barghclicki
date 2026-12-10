'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Locale } from '@/shared/config/locale';

export function LocaleSwitch({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  // Route is authoritative. The layout/provider commits locale only after navigation succeeds.
  const current = pathname.startsWith('/en') ? 'en' : locale;
  const target = current === 'fa' ? 'en' : 'fa';
  return (
    <Link
      className="locale-switch"
      href={`/${target}/`}
      hrefLang={target}
      lang={current}
      dir="ltr"
      aria-label={current === 'fa' ? 'تغییر زبان به انگلیسی' : 'Switch to Persian'}
      scroll={false}
    >
      {current === 'fa' ? 'انگلیسی' : 'Persian'}
      <span aria-hidden="true">↗</span>
    </Link>
  );
}
