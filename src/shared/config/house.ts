export const roomIds = ['entrance', 'wellness', 'work', 'journal', 'project'] as const;
export type RoomId = (typeof roomIds)[number];
export const roomNames = {
  fa: ['ورود', 'آرامش', 'پروژه‌ها', 'یادداشت‌ها', 'همکاری'],
  en: ['Arrival', 'Wellness', 'Our work', 'Journal', 'Your project'],
};
export const roomCopy = {
  fa: [
    ['معماری، روشن می‌شود.', 'طراحی و اجرای برق، روشنایی و هوشمندسازی؛ از ویلا تا برج.'],
    ['جزئیات، تفاوت می‌سازند.', 'گزیده‌ای از پروژه‌های ما؛ در تصویر و اجرا.'],
    ['برای پروژهٔ بعدی شما.', 'از طراحی اولیه تا تحویل و راه‌اندازی، همراه پروژه‌تان هستیم.'],
    ['از تجربهٔ اجرا.', 'دربارهٔ نور، تجهیزات و تصمیم‌هایی که کیفیت می‌سازند.'],
    ['آرامش، با طراحی دقیق.', 'روشنایی و کنترل یکپارچهٔ استخر، سونا و فضای ورزشی.'],
  ],
  en: [
    [
      'Architecture, illuminated.',
      'Electrical engineering, lighting and building control. From villas to towers.',
    ],
    ['See the work.', 'Our portfolio, on the big screen.'],
    ['Your next space.', 'Start a project. Or follow the one already in progress.'],
    ['A considered decision.', 'Design, equipment and notes from practice.'],
    ['Another level of comfort.', 'Electrical systems for private pools, saunas and gyms.'],
  ],
};
export function roomFromHash(hash: string): RoomId {
  const id = hash.replace(/^#/, '');
  if (id === 'client') return 'project';
  return roomIds.some((room) => room === id) ? (id as RoomId) : 'entrance';
}

export const roomContentIndex: Record<RoomId, number> = {
  entrance: 0,
  work: 1,
  project: 2,
  journal: 3,
  wellness: 4,
};
