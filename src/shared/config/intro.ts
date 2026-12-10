export type IntroVisit = { __bargharaIntroPlayed?: boolean };
type IntroOptions = {
  reloaded?: boolean;
  storage?: () => Pick<Storage, 'getItem' | 'setItem'>;
};
export function claimIntroPlayback(visit: IntroVisit, options: IntroOptions = {}) {
  if (visit.__bargharaIntroPlayed) return false;
  visit.__bargharaIntroPlayed = true;
  try {
    const storage = options.storage?.();
    const seen = storage?.getItem('barghara:intro-played');
    if (seen && !options.reloaded) return false;
    storage?.setItem('barghara:intro-played', '1');
  } catch {
    // Storage can be unavailable; the document claim still prevents a replay.
  }
  return true;
}
