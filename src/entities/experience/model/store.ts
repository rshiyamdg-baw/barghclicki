import { createStore } from 'zustand/vanilla';
import { compositionFor, type Locale } from '@/shared/config/locale';
import type { CircuitId } from '@/shared/config/circuits';
import type { RoomId } from '@/shared/config/house';
import type { LightIndex, RoomLightState } from '@/shared/config/lighting';

export type Quality = 'low' | 'medium' | 'high';
export type Stage = 0 | 1 | 2;
export type ExperienceState = {
  locale: Locale;
  composition: ReturnType<typeof compositionFor>;
  powered: boolean;
  room: RoomId;
  arrivalComplete: boolean;
  entranceGardenRight: boolean;
  illuminateArrival: () => void;
  roomLights: Record<RoomId, boolean>;
  roomLightZones: Record<RoomId, RoomLightState>;
  toggleSceneLight: (room: RoomId, light: LightIndex) => void;
  televisionOn: boolean;
  galleryIndex: number;
  galleryCount: number;
  setGalleryIndex: (index: number) => void;
  setGalleryCount: (count: number) => void;
  cabinetOpen: boolean;
  entranceZones: Record<'ceiling' | 'wall' | 'floor', boolean>;
  amenities: Record<'pool' | 'sauna' | 'gym', boolean>;
  setRoom: (room: RoomId) => void;
  toggleRoomLight: (room: RoomId) => void;
  toggleTelevision: () => void;
  setCabinetOpen: (open: boolean) => void;
  toggleEntranceZone: (zone: 'ceiling' | 'wall' | 'floor') => void;
  toggleAmenity: (amenity: 'pool' | 'sauna' | 'gym') => void;
  circuits: Record<CircuitId, boolean>;
  toggleCircuit: (id: CircuitId) => void;
  setCircuit: (id: CircuitId, powered: boolean) => void;
  automaticLighting: boolean;
  manualCircuits: Partial<Record<CircuitId, boolean>>;
  detectPresence: (id: CircuitId) => void;
  setBuildingPower: (powered: boolean) => void;
  motionPaused: boolean;
  reducedMotion: boolean;
  quality: Quality;
  stage: Stage;
  projectScale: 'development' | 'home';
  briefPreset: 'development' | 'home' | null;
  setProjectScale: (scale: 'development' | 'home') => void;
  startBrief: () => void;
  setLocale: (locale: Locale) => void;
  setPowered: (powered: boolean) => void;
  setMotionPaused: (paused: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setQuality: (quality: Quality) => void;
  setStage: (stage: Stage) => void;
};

export function createExperienceStore(locale: Locale) {
  return createStore<ExperienceState>()((set) => ({
    locale,
    composition: compositionFor(locale),
    powered: true,
    room: 'entrance',
    arrivalComplete: false,
    entranceGardenRight: false,
    illuminateArrival: () =>
      set((s) =>
        s.arrivalComplete
          ? s
          : {
              arrivalComplete: true,
              entranceGardenRight: true,
              roomLights: { ...s.roomLights, entrance: true },
              roomLightZones: { ...s.roomLightZones, entrance: [true, true, true] },
            },
      ),
    roomLights: { entrance: false, work: true, project: true, journal: true, wellness: true },
    roomLightZones: {
      entrance: [false, false, false],
      work: [true, true, true],
      project: [true, true, true],
      journal: [true, true, true],
      wellness: [true, true, true],
    },
    toggleSceneLight: (room, light) =>
      set((s) => {
        if (room === 'entrance' && light === 4)
          return { entranceGardenRight: !s.entranceGardenRight };
        if (light === 0) return { roomLights: { ...s.roomLights, [room]: !s.roomLights[room] } };
        const zones: RoomLightState = [...s.roomLightZones[room]];
        zones[light - 1] = !zones[light - 1];
        return { roomLightZones: { ...s.roomLightZones, [room]: zones } };
      }),
    televisionOn: false,
    galleryIndex: 0,
    galleryCount: 3,
    setGalleryIndex: (index) =>
      set((s) => ({ galleryIndex: ((index % s.galleryCount) + s.galleryCount) % s.galleryCount })),
    setGalleryCount: (count) =>
      set((s) => {
        const safe = Math.max(1, count);
        return safe === s.galleryCount
          ? s
          : { galleryCount: safe, galleryIndex: Math.min(s.galleryIndex, safe - 1) };
      }),
    cabinetOpen: false,
    entranceZones: { ceiling: true, wall: true, floor: true },
    amenities: { pool: true, sauna: true, gym: true },
    setRoom: (room) => set({ room }),
    toggleRoomLight: (room) =>
      set((s) => ({ roomLights: { ...s.roomLights, [room]: !s.roomLights[room] } })),
    toggleTelevision: () => set((s) => ({ televisionOn: !s.televisionOn })),
    setCabinetOpen: (cabinetOpen) => set({ cabinetOpen }),
    toggleEntranceZone: (zone) =>
      set((s) => ({ entranceZones: { ...s.entranceZones, [zone]: !s.entranceZones[zone] } })),
    toggleAmenity: (amenity) =>
      set((s) => ({ amenities: { ...s.amenities, [amenity]: !s.amenities[amenity] } })),
    circuits: { work: true, project: false, client: false, journal: false },
    automaticLighting: true,
    manualCircuits: {},
    toggleCircuit: (id) =>
      set((state) => ({
        circuits: { ...state.circuits, [id]: !state.circuits[id] },
        manualCircuits: { ...state.manualCircuits, [id]: true },
      })),
    setCircuit: (id, powered) =>
      set((state) =>
        state.circuits[id] === powered ? state : { circuits: { ...state.circuits, [id]: powered } },
      ),
    detectPresence: (id) =>
      set((state) =>
        !state.automaticLighting || state.manualCircuits[id] || state.circuits[id]
          ? state
          : { circuits: { ...state.circuits, [id]: true } },
      ),
    setBuildingPower: (powered) =>
      set({
        circuits: { work: powered, project: powered, client: powered, journal: powered },
        automaticLighting: powered,
        manualCircuits: {},
      }),
    motionPaused: false,
    // Conservative until the browser reports the user's preference.
    reducedMotion: true,
    quality: 'medium',
    stage: 0,
    projectScale: 'development',
    briefPreset: null,
    setProjectScale: (projectScale) => set({ projectScale }),
    startBrief: () => set((state) => ({ briefPreset: state.projectScale })),
    setLocale: (next) => set({ locale: next, composition: compositionFor(next) }),
    setPowered: (powered) => set({ powered }),
    setMotionPaused: (motionPaused) => set({ motionPaused }),
    setReducedMotion: (reducedMotion) => set({ reducedMotion }),
    setQuality: (quality) => set({ quality }),
    setStage: (stage) => set({ stage }),
  }));
}

export type ExperienceStore = ReturnType<typeof createExperienceStore>;
