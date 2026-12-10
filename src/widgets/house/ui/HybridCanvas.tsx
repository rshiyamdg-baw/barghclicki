// biome-ignore-all lint/a11y/noStaticElementInteractions: Image raycasts have native light and action buttons.
'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, useCursor } from '@react-three/drei';
import {
  MathUtils,
  NoColorSpace,
  Texture,
  Vector3,
  Vector4,
  type ShaderMaterial,
  type OrthographicCamera,
} from 'three';
import { useExperience, useExperienceApi } from '@/entities/experience/model/provider';
import { roomContentIndex, roomIds, type RoomId } from '@/shared/config/house';
import { sceneLightAt } from '@/shared/config/lighting';
import {
  plateDimensions,
  scenePlates,
  type PhotoPoint,
  projectPenAnchor,
  journalAnchor,
  televisionCorners,
  usesFramedScene,
} from '@/shared/config/scene-plates';
import { plateFragment, plateVertex } from '../lib/relighting';

type Props = {
  screenRef: RefObject<HTMLDivElement | null>;
  onBrief: () => void;
  onJournal: () => void;
  onReady: (room: RoomId) => void;
  onFailure: () => void;
};
type Plate = { room: RoomId; texture: Texture; bitmap: ImageBitmap };
const fadeDuration = 0.42;
const revealDelays = [0.28, 0, 0.56, 0.84, 1.12];
const mobilePixelBudget = 2_400_000;

function sceneDpr(width: number, height: number, limited = false) {
  const nativeDpr = window.devicePixelRatio || 1;
  const mobile = width / height < 0.85 || window.matchMedia('(pointer: coarse)').matches;
  if (!mobile) return Math.min(nativeDpr, limited ? 1 : 1.15);

  const budgetDpr = Math.sqrt(mobilePixelBudget / Math.max(1, width * height));
  return Math.min(nativeDpr, limited ? 1.75 : 2.5, budgetDpr);
}

function disposePlate(plate: Plate) {
  plate.texture.dispose();
  plate.bitmap.close();
}

function usePhotoLayers(room: RoomId, onReady: Props['onReady'], onFailure: Props['onFailure']) {
  const { size, gl } = useThree();
  const still = useExperience((state) => state.reducedMotion || state.motionPaused);
  const small =
    plateDimensions(size.width, size.height).width * sceneDpr(size.width, size.height) <= 960;
  const [layers, setLayers] = useState<Plate[]>([]);
  const cache = useRef(new Map<string, Plate>());
  const shown = useRef<Plate[]>([]);
  const mounted = useRef<Plate[]>([]);
  useLayoutEffect(() => {
    mounted.current = layers;
  }, [layers]);

  useEffect(
    () => () => {
      for (const plate of cache.current.values()) disposePlate(plate);
      cache.current.clear();
      shown.current = [];
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let prefetchTimer: ReturnType<typeof setTimeout>;

    async function load(target: RoomId) {
      const file = scenePlates[target].file + (small ? '-small' : '');
      const cached = cache.current.get(file);
      if (cached) {
        cache.current.delete(file);
        cache.current.set(file, cached);
        return cached;
      }
      const response = await fetch(`/scenes/${file}.webp`, { signal });
      if (!response.ok) throw new Error('Scene image unavailable');
      const bitmap = await createImageBitmap(await response.blob(), { imageOrientation: 'flipY' });
      if (signal.aborted) {
        bitmap.close();
        signal.throwIfAborted();
      }
      const texture = new Texture(bitmap);
      texture.colorSpace = NoColorSpace;
      texture.flipY = false;
      texture.needsUpdate = true;
      const plate = { room: target, texture, bitmap };
      cache.current.set(file, plate);
      for (const [key, candidate] of cache.current) {
        if (cache.current.size <= 4) break;
        if (
          candidate === plate ||
          shown.current.includes(candidate) ||
          mounted.current.includes(candidate)
        )
          continue;
        disposePlate(candidate);
        cache.current.delete(key);
      }
      return plate;
    }

    void load(room)
      .then((next) => {
        if (signal.aborted) return;
        const previous = shown.current.at(-1);
        if (next !== previous) {
          gl.initTexture(next.texture);
          shown.current = previous && !still ? [previous, next] : [next];
          setLayers(shown.current);
        }
        onReady(room);

        // Warm nearby images after the transition so decoding cannot delay the current room.
        prefetchTimer = setTimeout(async () => {
          const index = roomIds.indexOf(room);
          for (const neighbor of [roomIds[index + 1], roomIds[index - 1]]) {
            if (!neighbor || signal.aborted || document.hidden) continue;
            await load(neighbor).catch(() => undefined);
          }
        }, 650);
      })
      .catch(() => {
        if (!signal.aborted) onFailure();
      });

    return () => {
      controller.abort();
      clearTimeout(prefetchTimer);
    };
  }, [room, small, still, gl, onReady, onFailure]);

  function finishTransition(plate: Plate) {
    if (shown.current.length < 2 || shown.current.at(-1) !== plate) return;
    shown.current = [plate];
    setLayers(shown.current);
  }

  return { layers, finishTransition };
}

function PhotoLayer({
  plate,
  leaving,
  first,
  finishTransition,
}: {
  plate: Plate;
  leaving: boolean;
  first: boolean;
  finishTransition: (plate: Plate) => void;
}) {
  const { room, texture } = plate;
  const ref = useRef<ShaderMaterial>(null);
  const { size, invalidate } = useThree();
  const store = useExperienceApi();
  const still = useExperience((s) => s.reducedMotion || s.motionPaused);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered, 'url("/cursor.svg") 5 3, pointer', 'auto');
  const dimensions = plateDimensions(size.width, size.height);
  const wasLeaving = useRef(leaving);
  const pulse = useRef({ x: 0.5, y: 0.5, age: 10 });
  const initialOpacity = useRef(first ? 1 : 0);
  const wasArrived = useRef(store.getState().arrivalComplete);
  const earlyArrival = useRef(first && room === 'entrance' && store.getState().arrivalComplete);
  const revealAge = useRef(earlyArrival.current ? 0 : 10);
  const uniforms = useMemo(() => {
    const state = store.getState();
    return {
      uPlate: { value: texture },
      uLights: {
        value: new Vector4(
          earlyArrival.current ? 0 : Number(state.roomLights[room]),
          ...(earlyArrival.current
            ? ([0, 0, 0] as [number, number, number])
            : (state.roomLightZones[room].map(Number) as [number, number, number])),
        ),
      },
      uGardenRight: { value: earlyArrival.current ? 0 : Number(state.entranceGardenRight) },
      uTelevision: { value: Number(state.televisionOn) },
      uKind: { value: roomContentIndex[room] },
      uTime: { value: 0 },
      uMotion: { value: 0 },
      uOpacity: { value: initialOpacity.current },
      uClick: { value: new Vector3(0.5, 0.5, 10) },
    };
  }, [texture, room, store]);
  useFrame((_, d) => {
    const u = ref.current?.uniforms;
    if (!u) return;
    if (wasLeaving.current && !leaving) u.uOpacity.value = 0;
    wasLeaving.current = leaving;
    if (leaving) {
      u.uOpacity.value = 1;
      return;
    }
    if (first || still) u.uOpacity.value = 1;
    else u.uOpacity.value = Math.min(1, u.uOpacity.value + Math.min(d, 0.05) / fadeDuration);
    if (!first && u.uOpacity.value === 1) finishTransition(plate);
    const s = store.getState(),
      delta = Math.min(d, 0.06);
    const damp = (a: number, b: number) => (still ? b : MathUtils.damp(a, b, 7, delta));
    const target = s.roomLightZones[room];
    if (room === 'entrance' && !wasArrived.current && s.arrivalComplete) {
      wasArrived.current = true;
      revealAge.current = 0;
    }
    revealAge.current += delta;
    const reveal = (index: number, value: boolean) =>
      Number(value) *
      (still || room !== 'entrance' || revealAge.current >= revealDelays[index] ? 1 : 0);
    u.uLights.value.set(
      damp(u.uLights.value.x, reveal(0, s.roomLights[room])),
      damp(u.uLights.value.y, reveal(1, target[0])),
      damp(u.uLights.value.z, reveal(2, target[1])),
      damp(u.uLights.value.w, reveal(3, target[2])),
    );

    u.uGardenRight.value = damp(u.uGardenRight.value, reveal(4, s.entranceGardenRight));
    u.uTelevision.value = damp(u.uTelevision.value, Number(s.televisionOn));
    u.uMotion.value = still ? 0 : 1;
    if (!still) {
      u.uTime.value += delta;
      pulse.current.age += delta;
    }
    u.uClick.value.set(pulse.current.x, pulse.current.y, still ? 10 : pulse.current.age);
  });
  return (
    <mesh
      position={[
        (dimensions.centerX - size.width / 2) / 100,
        (size.height / 2 - dimensions.centerY) / 100,
        leaving ? -1.1 : -1,
      ]}
      renderOrder={leaving ? 0 : 1}
      onPointerOver={() => {
        if (!leaving) setHovered(false);
      }}
      onPointerMove={(event) => {
        if (!leaving && event.uv)
          setHovered(sceneLightAt(room, [event.uv.x, 1 - event.uv.y]) !== null);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (leaving || room !== store.getState().room || e.delta > 8 || !e.uv) return;
        const point: PhotoPoint = [e.uv.x, 1 - e.uv.y];
        if (room === 'entrance' && !store.getState().arrivalComplete)
          store.getState().illuminateArrival();
        else {
          const light = sceneLightAt(room, point);
          if (light === null) return;
          store.getState().toggleSceneLight(room, light);
        }
        pulse.current = { x: point[0], y: point[1], age: 0 };
        invalidate();
      }}
    >
      <planeGeometry args={[dimensions.width / 100, dimensions.height / 100]} />
      <shaderMaterial
        ref={ref}
        uniforms={uniforms}
        vertexShader={plateVertex}
        fragmentShader={plateFragment}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
function PhotoTarget({
  point,
  width,
  height,
  imageWidth,
  imageHeight,
  offsetX = 0,
  offsetY = 0,
  onClick,
}: {
  point: PhotoPoint;
  width: number;
  height: number;
  imageWidth: number;
  imageHeight: number;
  offsetX?: number;
  offsetY?: number;
  onClick: () => void;
}) {
  return (
    <mesh
      position={[
        (point[0] - 0.5) * imageWidth + offsetX,
        (0.5 - point[1]) * imageHeight + offsetY,
        0.08,
      ]}
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta < 8) onClick();
      }}
    >
      <planeGeometry args={[width * imageWidth, height * imageHeight]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}
function SurfaceProjector({
  offsetX,
  offsetY,
  room,
  imageWidth,
  imageHeight,
  surface,
}: {
  room: RoomId;
  offsetX: number;
  offsetY: number;
  imageWidth: number;
  imageHeight: number;
  surface: RefObject<HTMLDivElement | null>;
}) {
  const { camera, size } = useThree();
  const projected = useMemo(() => televisionCorners.map(() => new Vector3()), []);
  const previousTransform = useRef('');
  useFrame(() => {
    const element = surface.current;
    if (!element || room !== 'work') return;
    camera.updateMatrixWorld();
    for (let i = 0; i < 4; i++) {
      const uv = televisionCorners[i];
      projected[i]
        .set((uv[0] - 0.5) * imageWidth + offsetX, (0.5 - uv[1]) * imageHeight + offsetY, 0.02)
        .project(camera);
      projected[i].set(
        ((projected[i].x + 1) * size.width) / 2,
        ((1 - projected[i].y) * size.height) / 2,
        0,
      );
    }
    const [p0, p1, p2, p3] = projected;
    const dx1 = p1.x - p2.x,
      dx2 = p3.x - p2.x,
      dx3 = p0.x - p1.x + p2.x - p3.x;
    const dy1 = p1.y - p2.y,
      dy2 = p3.y - p2.y,
      dy3 = p0.y - p1.y + p2.y - p3.y;
    const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(den) < 0.00001) return;
    const g = (dx3 * dy2 - dx2 * dy3) / den,
      h = (dx1 * dy3 - dx3 * dy1) / den;
    const transform = `matrix3d(${(p1.x - p0.x + g * p1.x) / 880},${(p1.y - p0.y + g * p1.y) / 880},0,${g / 880},${(p3.x - p0.x + h * p3.x) / 470},${(p3.y - p0.y + h * p3.y) / 470},0,${h / 470},0,0,1,0,${p0.x},${p0.y},0,1)`;
    if (transform !== previousTransform.current || element.dataset.projected !== 'true') {
      element.style.transform = transform;
      element.dataset.projected = 'true';
      previousTransform.current = transform;
    }
  });
  return null;
}

function CameraRig() {
  const { camera, pointer, size } = useThree();
  const framed = usesFramedScene(size.width, size.height);
  const room = useExperience((s) => s.room);
  const age = useRef(10);
  const previousRoom = useRef(room);
  const still = useExperience((s) => s.reducedMotion || s.motionPaused);
  useFrame((_, d) => {
    if (previousRoom.current !== room) {
      previousRoom.current = room;
      age.current = 0;
    }
    age.current += Math.min(d, 0.06);
    const lens = camera as OrthographicCamera;
    const zoom =
      still || framed || room === 'journal' || room === 'project'
        ? 100
        : 100 * (1 + 0.024 * Math.exp(-age.current * 4));
    if (lens.zoom !== zoom) {
      lens.zoom = zoom;
      lens.updateProjectionMatrix();
    }
    camera.position.x =
      still || framed || room === 'journal' || room === 'project'
        ? 0
        : MathUtils.damp(camera.position.x, pointer.x * 0.012, 5, Math.min(d, 0.06));
    camera.position.y =
      still || framed || room === 'journal' || room === 'project'
        ? 0
        : MathUtils.damp(camera.position.y, pointer.y * 0.008, 5, Math.min(d, 0.06));
    camera.updateMatrixWorld();
  });
  return null;
}
function Scene(props: Props) {
  const room = useExperience((s) => s.room);
  const still = useExperience((s) => s.reducedMotion || s.motionPaused);
  const { size, gl, invalidate } = useThree();
  const store = useExperienceApi();
  const [visible, setVisible] = useState(true);
  const { layers, finishTransition } = usePhotoLayers(room, props.onReady, props.onFailure);
  const image = plateDimensions(size.width, size.height);
  const width = image.width / 100,
    height = image.height / 100;
  const offsetX = (image.centerX - size.width / 2) / 100;
  const offsetY = (size.height / 2 - image.centerY) / 100;
  useEffect(() => {
    const sync = () => setVisible(!document.hidden);
    const lost = (event: Event) => {
      event.preventDefault();
      props.onFailure();
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      gl.domElement.removeEventListener('webglcontextlost', lost);
    };
  }, [gl, props.onFailure]);
  useEffect(() => {
    if (still || !visible) return;
    const timer = setInterval(invalidate, 1000 / 30);
    return () => clearInterval(timer);
  }, [still, visible, invalidate]);
  useEffect(
    () =>
      store.subscribe(() => {
        if (!document.hidden) invalidate();
      }),
    [store, invalidate],
  );
  return (
    <>
      <CameraRig />
      <SurfaceProjector
        offsetX={offsetX}
        offsetY={offsetY}
        room={room}
        imageWidth={width}
        imageHeight={height}
        surface={props.screenRef}
      />
      {layers.map((plate, index) => (
        <PhotoLayer
          key={plate.texture.uuid}
          plate={plate}
          leaving={index < layers.length - 1}
          first={layers.length === 1}
          finishTransition={finishTransition}
        />
      ))}
      {room === 'project' && (
        <PhotoTarget
          point={projectPenAnchor}
          offsetX={offsetX}
          offsetY={offsetY}
          width={0.11}
          height={0.055}
          imageWidth={width}
          imageHeight={height}
          onClick={props.onBrief}
        />
      )}
      {room === 'journal' && (
        <PhotoTarget
          point={journalAnchor}
          offsetX={offsetX}
          offsetY={offsetY}
          width={0.21}
          height={0.1}
          imageWidth={width}
          imageHeight={height}
          onClick={props.onJournal}
        />
      )}
    </>
  );
}
export default function HybridCanvas(props: Props) {
  const limited = useRef(false);
  const [dpr, setDpr] = useState(() => sceneDpr(window.innerWidth, window.innerHeight));

  useEffect(() => {
    function resize() {
      setDpr(sceneDpr(window.innerWidth, window.innerHeight, limited.current));
    }

    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  function reduceResolution() {
    if (limited.current) return;
    limited.current = true;
    setDpr(sceneDpr(window.innerWidth, window.innerHeight, true));
  }

  return (
    <Canvas
      className="live-house-canvas hybrid-canvas"
      orthographic
      camera={{ position: [0, 0, 100], zoom: 100, near: 0.1, far: 200 }}
      dpr={dpr}
      frameloop="demand"
      gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}
      fallback={<div />}
    >
      <PerformanceMonitor
        onDecline={reduceResolution}
        flipflops={1}
        onFallback={reduceResolution}
        bounds={() => [20, 45]}
      />
      <Scene {...props} />
    </Canvas>
  );
}
