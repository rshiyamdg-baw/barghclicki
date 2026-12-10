import { notFound } from 'next/navigation';
import { resolveLocale } from '@/shared/config/locale';
import { HouseExperience } from '@/widgets/house/ui/HouseExperience';
import { WorkGallery } from '@/widgets/work-gallery/ui/WorkGallery';
import { ProjectBrief } from '@/features/project-brief/ui/ProjectBrief';

export default async function Home({ params }: { params: Promise<{ locale?: string[] }> }) {
  const locale = resolveLocale((await params).locale);
  if (!locale) notFound();
  const fa = locale === 'fa';
  return (
    <div className="immersive-home">
      <HouseExperience
        locale={locale}
        gallery={<WorkGallery locale={locale} />}
        brief={
          <>
            <span className="house-panel-kicker">
              {fa ? 'شروع همکاری' : 'THE DESK / YOUR PROJECT'}
            </span>
            <h2>{fa ? 'دربارهٔ پروژه‌تان بگویید.' : 'Let’s start here.'}</h2>
            <ProjectBrief locale={locale} />
          </>
        }
        journal={
          <div className="house-journal">
            <span className="house-panel-kicker">
              {fa ? 'مجلهٔ برق کلیک' : 'BARGHCLICK JOURNAL'}
            </span>
            <h2>{fa ? 'یادداشت‌های فنی و اجرایی.' : 'Experience behind every choice.'}</h2>
            <p>
              {fa
                ? 'یادداشت‌های طراحی، انتخاب تجهیزات و اجرای برق و هوشمندسازی.'
                : 'Notes on electrical design, equipment and intelligent installation.'}
            </p>
            <a className="house-journal-link" href={`/${locale}/journal/`}>
              {fa ? 'مطالعهٔ یادداشت‌ها' : 'Read the journal'} ↗
            </a>
            <a href={`/${locale}/projects/`}>{fa ? 'روایت پروژه‌ها' : 'Project records'} ↗</a>
          </div>
        }
      />
      <noscript>
        <div className="house-no-script">
          <h1>
            {fa
              ? 'برق کلیک؛ طراحی و اجرای برق ساختمان'
              : 'BarghClick — electrical design and installation'}
          </h1>
          <p>
            {fa
              ? 'برای تجربهٔ خانهٔ تعاملی، جاوااسکریپت را فعال کنید.'
              : 'Enable JavaScript to explore the interactive house.'}
          </p>
          <a href={`/${locale}/projects/`}>{fa ? 'پروژه‌ها' : 'Projects'}</a>
          <a href={`/${locale}/journal/`}>{fa ? 'مجله' : 'Journal'}</a>
        </div>
      </noscript>
    </div>
  );
}
