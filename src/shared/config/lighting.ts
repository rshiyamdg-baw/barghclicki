import type { RoomId } from './house';
import type { Locale } from './locale';
import type { PhotoPoint } from './scene-plates';

export type LightIndex = 0 | 1 | 2 | 3 | 4;
export type LightSource = {
  label: Record<Locale, string>;
  point: PhotoPoint;
  radius: PhotoPoint;
};
export type RoomLightState = [boolean, boolean, boolean];
// Three window sections share the living-room circuit.
export const entranceInteriorParts = [
  { name: 'left glazing', bounds: [0.542, 0.457, 0.636, 0.68] },
  { name: 'center glazing', bounds: [0.636, 0.457, 0.732, 0.68] },
  { name: 'right glazing', bounds: [0.732, 0.457, 0.828, 0.68] },
] as const;
// Clockwise photo-space quadrilaterals shared by the shader and scene hit testing.
export const projectLightAreas: readonly (readonly PhotoPoint[])[] = [
  [
    [0.043, 0.401],
    [0.175, 0.423],
    [0.175, 0.566],
    [0.043, 0.552],
  ],
  [
    [0.207, 0.102],
    [0.3, 0.216],
    [0.3, 0.579],
    [0.207, 0.631],
  ],
  [
    [0.606, 0.371],
    [0.653, 0.375],
    [0.653, 0.457],
    [0.606, 0.45],
  ],
  [
    [0.73, 0.579],
    [1, 0.628],
    [1, 0.92],
    [0.73, 0.871],
  ],
];
export const projectLightStrips: readonly (readonly [PhotoPoint, PhotoPoint])[] = [
  [
    [77 / 1672, 380 / 941],
    [270 / 1672, 395 / 941],
  ],
  [
    [1230 / 1672, 548 / 941],
    [1, 594 / 941],
  ],
];
function insidePhotoPolygon(point: PhotoPoint, polygon: readonly PhotoPoint[]) {
  return polygon.every((start, index) => {
    const end = polygon[(index + 1) % polygon.length];
    return (
      (end[0] - start[0]) * (point[1] - start[1]) - (end[1] - start[1]) * (point[0] - start[0]) >= 0
    );
  });
}
const light = (fa: string, en: string, point: PhotoPoint, radius: PhotoPoint): LightSource => ({
  label: { fa, en },
  point,
  radius,
});
export const roomLighting: Record<RoomId, readonly LightSource[]> = {
  entrance: [
    light('نما', 'Facade', [0.23, 0.29], [0.13, 0.23]),
    light('باغ چپ', 'Left garden', [0.81, 0.73], [0.21, 0.09]),
    light('ورودی', 'Entrance', [0.44, 0.54], [0.085, 0.18]),
    light('داخل', 'Interior', [0.68, 0.57], [0.15, 0.12]),
    light('باغ راست', 'Right garden', [0.87, 0.73], [0.13, 0.09]),
  ],
  work: [
    light('دیوار تلویزیون', 'TV wall', [0.4, 0.25], [0.23, 0.4]),
    light('درخت', 'Tree alcove', [0.09, 0.51], [0.065, 0.27]),
    light('آکواریوم', 'Aquarium', [0.713, 0.53], [0.055, 0.085]),
    light('نشیمن', 'Seating', [0.4, 0.85], [0.5, 0.15]),
  ],
  project: [
    light('نور طاقچه', 'Shelf light', [0.11, 0.42], [0.07, 0.09]),
    light('داخل ویلا', 'Villa interior', [0.25, 0.39], [0.05, 0.22]),
    light('اتاق باغ', 'Garden room', [0.63, 0.415], [0.03, 0.05]),
    light('نور کابینت', 'Sideboard light', [0.86, 0.64], [0.14, 0.13]),
  ],
  journal: [
    light('نور تابلو', 'Artwork light', [0.16, 0.06], [0.13, 0.23]),
    light('نور گلدان', 'Planter light', [0.42, 0.54], [0.075, 0.1]),
    light('نور نیمکت', 'Bench light', [0.88, 0.76], [0.14, 0.1]),
    light('نور محیط', 'Ambient', [0.2, 0.96], [0.1, 0.04]),
  ],
  wellness: [
    light('سقف', 'Ceiling', [0.5, 0.08], [0.7, 0.5]),
    light('استخر', 'Pool', [0.5, 0.69], [0.38, 0.32]),
    light('سونا', 'Sauna', [0.86, 0.36], [0.2, 0.4]),
    light('باشگاه', 'Gym', [0.14, 0.36], [0.2, 0.4]),
  ],
};

// Only actual fixtures and their lit surfaces are interactive in Journal.
// A distant mountain, the sky and the valley are scenery, never switches.
export function sceneLightAt(room: RoomId, point: PhotoPoint): LightIndex | null {
  if (room === 'entrance') {
    const [x, y] = point;
    if (x >= 0.37 && x <= 0.515 && y >= 0.37 && y <= 0.75) return 2;
    if (x >= 0.54 && x <= 0.835 && y >= 0.45 && y <= 0.68) return 3;
    if (x > 0.55 && y > 0.68 && y < 0.89) return 4;
    if (x > 0.85 && y > 0.29 && y < 0.8) return 4;
    if (x < 0.34 && y > 0.48) return 1;
    if (x >= 0.115 && x <= 0.34 && y >= 0.09 && y <= 0.49) return 0;
    return null;
  }
  if (room === 'project') {
    const index = projectLightAreas.findIndex((polygon) => insidePhotoPolygon(point, polygon));
    return index < 0 ? null : (index as LightIndex);
  }
  if (room !== 'journal') return closestLight(room, point);
  const [x, y] = point;
  if (x >= 0.034 && x <= 0.284 && y <= 0.553) return 0;
  if (x >= 0.355 && x <= 0.493 && y >= 0.42 && y <= 0.559) return 1;
  if (x >= 0.745 && y >= 0.68 && y <= 0.88) return 2;
  return null;
}

export function closestLight(room: RoomId, point: PhotoPoint): LightIndex {
  if (room === 'journal' || room === 'project') {
    return sceneLightAt(room, point) ?? 0;
  }
  if (room === 'work') {
    if (point[0] >= 0.655 && point[0] <= 0.771 && point[1] >= 0.44 && point[1] <= 0.62) return 2;
    if (point[0] < 0.16 && point[1] > 0.2 && point[1] < 0.78) return 1;
    if (point[1] >= 0.785) return 3;
    if (point[0] >= 0.165 && point[0] <= 0.63 && point[1] < 0.785) return 0;
  }
  if (room === 'entrance') return sceneLightAt(room, point) ?? 0;
  let selected: LightIndex = 0;
  let nearest = Infinity;
  roomLighting[room].forEach((source, i) => {
    const distance =
      ((point[0] - source.point[0]) / source.radius[0]) ** 2 +
      ((point[1] - source.point[1]) / source.radius[1]) ** 2;
    if (distance < nearest) {
      nearest = distance;
      selected = i as LightIndex;
    }
  });
  return selected;
}
