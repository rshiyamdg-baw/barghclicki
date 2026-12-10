import type { RoomId } from './house';

export type PhotoPoint = readonly [number, number];
export const plateAspect = 1672 / 941;
export const portraitVisibleSpan = 0.85;
export const scenePlates: Record<RoomId, { file: string }> = {
  entrance: { file: 'villa-rain-v2' },
  work: { file: 'lounge-aquarium-v1' },
  project: { file: 'project-garden-v2' },
  journal: { file: 'journal-balcony-v2' },
  wellness: { file: 'wellness' },
};
export const cabinetAnchor: PhotoPoint = [0.525, 0.49];
export const projectPenAnchor: PhotoPoint = [0.438, 0.807];
export const journalAnchor: PhotoPoint = [0.41, 0.88];
export const televisionCorners: readonly PhotoPoint[] = [
  [0.223, 0.282],
  [0.571, 0.282],
  [0.571, 0.608],
  [0.223, 0.608],
];

export function usesFramedScene(width: number, height: number) {
  return width <= 1024 || width / height < 0.85;
}

export function plateDimensions(width: number, height: number) {
  const widthAtFullHeight = height * plateAspect;
  const framed = usesFramedScene(width, height);
  const portrait = framed && height > width;
  const imageWidth = framed
    ? Math.min(portrait ? width / portraitVisibleSpan : width, widthAtFullHeight)
    : Math.max(width, widthAtFullHeight);
  return {
    width: imageWidth,
    height: imageWidth / plateAspect,
    centerX: width / 2,
    centerY: height / 2,
  };
}

export function photoPointToPixels(point: PhotoPoint, width: number, height: number) {
  const image = plateDimensions(width, height);
  return {
    x: image.centerX + (point[0] - 0.5) * image.width,
    y: image.centerY + (point[1] - 0.5) * image.height,
  };
}
