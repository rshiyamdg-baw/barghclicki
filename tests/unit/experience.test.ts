import { describe, expect, it } from 'vitest';
import { createExperienceStore } from '@/entities/experience/model/store';
import { resolveLocale } from '@/shared/config/locale';
import { roomFromHash, roomIds } from '@/shared/config/house';
import { claimIntroPlayback } from '@/shared/config/intro';
import { closestLight, roomLighting, type LightIndex } from '@/shared/config/lighting';

describe('route locale and scene composition', () => {
  it('keeps four light sources independent per room and per visitor', () => {
    const store = createExperienceStore('fa');
    const other = createExperienceStore('fa');
    store.getState().illuminateArrival();
    other.getState().illuminateArrival();
    for (const room of roomIds) {
      for (const light of [0, 1, 2, 3] as LightIndex[])
        store.getState().toggleSceneLight(room, light);
      expect(store.getState().roomLights[room]).toBe(false);
      expect(store.getState().roomLightZones[room]).toEqual([false, false, false]);
      store.getState().toggleSceneLight(room, 2);
      store.getState().setRoom(room);
      expect(store.getState().roomLightZones[room]).toEqual([false, true, false]);
      expect(other.getState().roomLightZones[room]).toEqual([true, true, true]);
      roomLighting[room].forEach((source, i) => {
        expect(closestLight(room, source.point)).toBe(i);
      });
    }
  });
  it('claims the intro once across navigation and allows it again after a fresh document', () => {
    const visit = {};
    expect(claimIntroPlayback(visit)).toBe(true);
    expect(claimIntroPlayback(visit)).toBe(false);
    expect(claimIntroPlayback(visit)).toBe(false);
    expect(claimIntroPlayback({})).toBe(true);
  });
  it('suppresses intro playback across full navigations but permits an explicit refresh', () => {
    const values = new Map<string, string>();
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
    });
    expect(claimIntroPlayback({}, { storage })).toBe(true);
    expect(claimIntroPlayback({}, { storage })).toBe(false);
    const refreshed = {};
    expect(claimIntroPlayback(refreshed, { storage, reloaded: true })).toBe(true);
    expect(claimIntroPlayback(refreshed, { storage, reloaded: true })).toBe(false);
    expect(
      claimIntroPlayback(
        {},
        {
          storage: () => {
            throw new Error('Blocked storage');
          },
        },
      ),
    ).toBe(true);
  });
  it('keeps room lighting, TV, zone switches and media selection independent across room navigation', () => {
    const store = createExperienceStore('fa');
    const other = createExperienceStore('fa');
    expect(store.getState().roomLights.entrance).toBe(false);
    store.getState().toggleRoomLight('work');
    store.getState().toggleTelevision();
    store.getState().setRoom('wellness');
    store.getState().toggleAmenity('sauna');
    store.getState().setRoom('work');
    expect(store.getState().roomLights.work).toBe(false);
    expect(store.getState().roomLights.wellness).toBe(true);
    expect(store.getState().amenities).toEqual({ pool: true, sauna: false, gym: true });
    expect(store.getState().televisionOn).toBe(true);
    store.getState().setGalleryIndex(-1);
    expect(store.getState().galleryIndex).toBe(2);
    store.getState().setGalleryCount(1);
    expect(store.getState().galleryIndex).toBe(0);
    expect(other.getState().televisionOn).toBe(false);
    expect(roomIds.map((id) => roomFromHash(`#${id}`))).toEqual(roomIds);
    expect(roomFromHash('#client')).toBe('project');
    expect(roomFromHash('#not-a-room')).toBe('entrance');
  });
  it('presence respects explicit darkness and global power while local controls remain independent', () => {
    const store = createExperienceStore('en');
    store.getState().detectPresence('client');
    expect(store.getState().circuits.client).toBe(true);
    store.getState().toggleCircuit('client');
    store.getState().detectPresence('client');
    expect(store.getState().circuits.client).toBe(false);
    store.getState().setBuildingPower(false);
    store.getState().detectPresence('journal');
    expect(Object.values(store.getState().circuits).every((on) => !on)).toBe(true);
    store.getState().toggleCircuit('journal');
    expect(store.getState().circuits.journal).toBe(true);
    expect(store.getState().circuits.work).toBe(false);
    store.getState().setBuildingPower(true);
    expect(store.getState().manualCircuits).toEqual({});
    expect(store.getState().automaticLighting).toBe(true);
  });
  it('keeps circuit switches independent without changing global power or another visitor', () => {
    const store = createExperienceStore('fa');
    const other = createExperienceStore('fa');
    store.getState().toggleCircuit('project');
    store.getState().toggleCircuit('journal');
    expect(store.getState().circuits).toEqual({
      work: true,
      project: true,
      client: false,
      journal: true,
    });
    store.getState().toggleCircuit('work');
    expect(store.getState().circuits.project).toBe(true);
    expect(store.getState().circuits.work).toBe(false);
    expect(store.getState().powered).toBe(true);
    expect(other.getState().circuits.project).toBe(false);
    store.getState().setCircuit('project', true);
    store.getState().setCircuit('project', true);
    expect(store.getState().circuits.project).toBe(true);
    expect(store.getState().circuits.work).toBe(false);
  });
  it('connects the system on a fresh visit and allows deliberate isolation', () => {
    const store = createExperienceStore('fa');
    expect(store.getState().powered).toBe(true);
    store.getState().setPowered(false);
    expect(store.getState().powered).toBe(false);
    store.getState().setProjectScale('home');
    store.getState().startBrief();
    expect(store.getState().powered).toBe(false);
    expect(store.getState().projectScale).toBe('home');
    expect(store.getState().briefPreset).toBe('home');
  });
  it('rejects unknown and nested paths instead of treating them as Persian', () => {
    expect(resolveLocale()).toBe('fa');
    expect(resolveLocale(['en'])).toBe('en');
    expect(resolveLocale(['de'])).toBeNull();
    expect(resolveLocale(['en', 'arbitrary'])).toBeNull();
  });
  it('atomically mirrors composition while preserving motion preferences', () => {
    const store = createExperienceStore('fa');
    const initial = store.getState().composition;
    store.getState().setMotionPaused(true);
    store.getState().setPowered(true);
    store.getState().setLocale('en');
    const next = store.getState();
    expect(next.composition.direction).toBe('ltr');
    expect(next.composition.cameraX).toBe(-initial.cameraX);
    expect(next.composition.assetYaw).toBe(-initial.assetYaw);
    expect(next.composition.assetX).toBe(-initial.assetX);
    expect(next.motionPaused).toBe(true);
    expect(next.powered).toBe(true);
  });
  it('isolates each rendered application store', () => {
    const fa = createExperienceStore('fa');
    const en = createExperienceStore('en');
    fa.getState().setQuality('low');
    fa.getState().setLocale('en');
    expect(en.getState().quality).toBe('medium');
    expect(en.getState().motionPaused).toBe(false);
  });
});
