export const circuitIds = ['work', 'project', 'client', 'journal'] as const;
export type CircuitId = (typeof circuitIds)[number];

// Website control channels, not phase or protective-conductor designations.
export const circuitColors: Record<CircuitId, string> = {
  work: '#f7db05',
  project: '#f7db05',
  client: '#f7db05',
  journal: '#f7db05',
};
export const circuitSide = (id: CircuitId) => (circuitIds.indexOf(id) < 2 ? 'start' : 'end');
export const circuitLabels = {
  fa: ['کارهای ما', 'پروژهٔ جدید', 'پروژهٔ من', 'دانش و تجربه'],
  en: ['Our work', 'New project', 'My project', 'Journal'],
};
