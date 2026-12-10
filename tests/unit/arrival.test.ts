import { describe, expect, it } from 'vitest';
import { createExperienceStore } from '@/entities/experience/model/store';
import { closestLight, entranceInteriorParts } from '@/shared/config/lighting';
describe('architectural arrival', () => {
  it('maps all three interior regions to their shared circuit', () => {
    for (const {
      bounds: [x0, y0, x1, y1],
    } of entranceInteriorParts) {
      for (const point of [
        [x0 + 0.002, y0 + 0.002],
        [(x0 + x1) / 2, (y0 + y1) / 2],
        [x1 - 0.002, y1 - 0.002],
      ] as const)
        expect(closestLight('entrance', point)).toBe(3);
    }
    expect(closestLight('entrance', [0.31, 0.41])).toBe(0);
    expect(closestLight('entrance', [0.65, 0.66])).toBe(2);
  });
  it('begins dark, reveals all exterior groups once and preserves later choices', () => {
    const store = createExperienceStore('fa');
    expect(store.getState().arrivalComplete).toBe(false);
    expect(store.getState().roomLights.entrance).toBe(false);
    expect(store.getState().roomLightZones.entrance).toEqual([false, false, false]);
    store.getState().illuminateArrival();
    expect(store.getState().arrivalComplete).toBe(true);
    expect(store.getState().roomLightZones.entrance).toEqual([true, true, true]);
    store.getState().toggleSceneLight('entrance', 1);
    store.getState().setRoom('work');
    store.getState().setRoom('entrance');
    store.getState().illuminateArrival();
    expect(store.getState().roomLightZones.entrance[0]).toBe(false);
  });
});
