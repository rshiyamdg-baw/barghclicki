// biome-ignore-all lint/a11y/noStaticElementInteractions: Three.js canvas raycast surfaces use equivalent accessible DOM controls in HouseExperience.
'use client';

import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Lightformer,
  PerformanceMonitor,
  RoundedBox,
  useCursor,
} from '@react-three/drei';
import {
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  PerspectiveCamera,
  MathUtils,
  type Group,
  type PointLight,
  type ShaderMaterial,
  type Texture,
} from 'three';
import { useExperience, useExperienceApi } from '@/entities/experience/model/provider';
import type { RoomId } from '@/shared/config/house';

type V3 = [number, number, number];
type Props = {
  screenRef: RefObject<HTMLDivElement | null>;
  onReady: () => void;
  onFailure: () => void;
  onBrief: () => void;
  onJournal: () => void;
};
type BoxProps = {
  position: V3;
  size: V3;
  color?: string;
  metal?: number;
  rough?: number;
  map?: Texture;
  rotation?: V3;
  onClick?: (event: ThreeEvent<MouseEvent>) => void;
};
function Block({
  position,
  size,
  color = '#53524c',
  metal = 0,
  rough = 0.8,
  map,
  rotation,
  onClick,
}: BoxProps) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow onClick={onClick}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={rough} metalness={metal} map={map} />
    </mesh>
  );
}
function stoneTexture(floor = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = floor ? '#aba394' : '#7b7a72';
    ctx.fillRect(0, 0, 512, 512);
    let seed = floor ? 174 : 34;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 18000; i++) {
      const c = 80 + Math.floor(random() * 90);
      ctx.fillStyle = `rgba(${c},${c},${c},.065)`;
      ctx.fillRect(random() * 512, random() * 512, random() * 3 + 1, 1);
    }
    for (let i = 0; i < 28; i++) {
      ctx.beginPath();
      const x = random() * 750 - 150;
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 35, 150, x - 80, 300, x + 120, 512);
      ctx.strokeStyle = `rgba(220,211,190,${0.015 + random() * 0.08})`;
      ctx.lineWidth = random() * 1.5 + 0.2;
      ctx.stroke();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(floor ? 3 : 1, floor ? 3 : 1);
  return texture;
}
function useStone() {
  const textures = useMemo(() => ({ wall: stoneTexture(), floor: stoneTexture(true) }), []);
  useEffect(
    () => () => {
      textures.wall.dispose();
      textures.floor.dispose();
    },
    [textures],
  );
  return textures;
}
function Label({
  text,
  position,
  width = 1.8,
  color = '#bdb99f',
  rotation,
}: {
  text: string;
  position: V3;
  width?: number;
  color?: string;
  rotation?: V3;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = color;
      ctx.font = '500 94px "Vazirmatn Variable", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 384, 100);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [text, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, width / 4]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
function Strip({
  position,
  size,
  on,
  color = '#ffe0ab',
}: {
  position: V3;
  size: V3;
  on: boolean;
  color?: string;
}) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={on ? color : '#343531'}
        emissive={color}
        emissiveIntensity={on ? 2.7 : 0}
        roughness={0.45}
      />
    </mesh>
  );
}

const washVertex = `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const washFragment = `varying vec2 vUv; uniform float uTime; uniform float uPower; void main(){float taper=pow(1.-vUv.y,2.5);float side=smoothstep(0.,.25,vUv.x)*(1.-smoothstep(.75,1.,vUv.x));float breath=.97+.03*sin(uTime*.5);gl_FragColor=vec4(.96,.79,.51,taper*side*.18*uPower*breath);}`;
function ConcealedWash({ on }: { on: boolean }) {
  const ref = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPower: { value: 1 } }), []);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  useFrame((_, delta) => {
    if (!ref.current) return;
    const u = ref.current.uniforms;
    u.uPower.value = still
      ? Number(on)
      : MathUtils.damp(u.uPower.value, Number(on), 5, Math.min(delta, 0.06));
    if (!still) u.uTime.value += Math.min(delta, 0.06);
  });
  return (
    <mesh position={[0, 3.5, -3.665]} rotation={[0, 0, Math.PI]}>
      <planeGeometry args={[10.8, 2.3]} />
      <shaderMaterial
        ref={ref}
        uniforms={uniforms}
        vertexShader={washVertex}
        fragmentShader={washFragment}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
function RoomLighting({
  on,
  ceiling = true,
  wall = true,
}: {
  on: boolean;
  ceiling?: boolean;
  wall?: boolean;
}) {
  const main = useRef<PointLight>(null);
  const fill = useRef<PointLight>(null);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  useFrame((_, delta) => {
    const d = Math.min(delta, 0.06);
    if (main.current)
      main.current.intensity = still
        ? on && ceiling
          ? 50
          : 0
        : MathUtils.damp(main.current.intensity, on && ceiling ? 50 : 0, 6, d);
    if (fill.current)
      fill.current.intensity = still
        ? on && wall
          ? 26
          : 0
        : MathUtils.damp(fill.current.intensity, on && wall ? 26 : 0, 6, d);
  });
  return (
    <>
      <ambientLight intensity={0.32} color="#9ba8b4" />
      <pointLight
        ref={main}
        position={[1, 4, 1]}
        color="#fff0d4"
        intensity={on ? 65 : 0}
        decay={2}
        distance={18}
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.001}
      />
      <pointLight
        ref={fill}
        position={[-4, 2.5, -1]}
        color="#dfd4bb"
        intensity={on ? 26 : 0}
        distance={12}
        decay={2}
      />
      <directionalLight position={[5, 6, 5]} intensity={0.2} color="#b3c9dc" />
    </>
  );
}
function RoomShell({ room, on }: { room: RoomId; on: boolean }) {
  const { wall, floor } = useStone();
  const zones = useExperience((s) => s.entranceZones);
  const ceiling = on && (room !== 'entrance' || zones.ceiling);
  const floorOn = on && (room !== 'entrance' || zones.floor);
  return (
    <>
      {room !== 'wellness' ? (
        <Block
          position={[0, -0.12, 0]}
          size={[13, 0.22, 12]}
          color="#767367"
          map={floor}
          rough={0.38}
        />
      ) : (
        <>
          <Block position={[-4.9, -0.1, 0]} size={[3.4, 0.2, 12]} map={floor} color="#706b5f" />
          <Block position={[4.4, -0.1, 0]} size={[4.4, 0.2, 12]} map={floor} color="#706b5f" />
          <Block
            position={[-0.5, -0.1, -3.65]}
            size={[5.4, 0.2, 1.2]}
            map={floor}
            color="#706b5f"
          />
          <Block position={[-0.5, -0.1, 4.3]} size={[5.4, 0.2, 3.4]} map={floor} color="#706b5f" />
        </>
      )}
      {[-4.4, -2.2, 0, 2.2, 4.4].map((x) => (
        <Block
          key={x}
          position={[x, 2.45, -3.85]}
          size={[2.18, 5, 0.3]}
          color={room === 'journal' ? '#535348' : '#494b48'}
          map={wall}
          rough={0.65}
        />
      ))}
      <Block position={[-5.65, 2.45, 0]} size={[0.25, 5, 8]} color="#363b38" map={wall} />
      <Block position={[5.65, 2.45, 0]} size={[0.25, 5, 8]} color="#363b38" map={wall} />
      <Block position={[0, 5, -0.4]} size={[11.5, 0.18, 8]} color="#343630" rough={0.9} />
      <Strip position={[0, 4.78, -3.62]} size={[10.8, 0.035, 0.035]} on={ceiling} />
      <Strip position={[-5.42, 4.78, -0.3]} size={[0.035, 0.035, 6.7]} on={ceiling} />
      <Strip position={[5.42, 4.78, -0.3]} size={[0.035, 0.035, 6.7]} on={ceiling} />
      <Strip position={[0, 0.12, -3.66]} size={[10.8, 0.025, 0.025]} on={floorOn} />
      <Strip position={[-5.5, 0.12, -0.2]} size={[0.025, 0.025, 6.5]} on={floorOn} />
      {ceiling && <ConcealedWash on={ceiling} />}
      <RoomLighting
        on={on}
        ceiling={room !== 'entrance' || zones.ceiling}
        wall={room !== 'entrance' || zones.wall}
      />
      <ContactShadows
        position={[0, 0.005, 0]}
        opacity={0.38}
        scale={18}
        blur={2.6}
        far={5}
        resolution={256}
        frames={1}
      />
    </>
  );
}
function Breaker({ position, on, onClick }: { position: V3; on: boolean; onClick: () => void }) {
  const lever = useRef<Group>(null);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  useFrame((_, delta) => {
    if (lever.current)
      lever.current.position.y = still
        ? on
          ? 0.08
          : -0.19
        : MathUtils.damp(lever.current.position.y, on ? 0.08 : -0.19, 15, Math.min(delta, 0.06));
  });
  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <RoundedBox args={[0.4, 1.13, 0.28]} radius={0.025} smoothness={2} castShadow>
        <meshStandardMaterial color="#dfddd1" roughness={0.42} />
      </RoundedBox>
      <Block position={[0, -0.04, 0.151]} size={[0.29, 0.58, 0.03]} color="#242a26" rough={0.45} />
      <group ref={lever} position={[0, on ? 0.08 : -0.19, 0.22]}>
        <RoundedBox args={[0.33, 0.19, 0.19]} radius={0.02} smoothness={2}>
          <meshStandardMaterial color="#373d37" roughness={0.5} />
        </RoundedBox>
        {[-0.05, 0, 0.05].map((y) => (
          <Block key={y} position={[0, y, 0.101]} size={[0.3, 0.014, 0.009]} color="#7c8070" />
        ))}
      </group>
      {[-0.43, 0.43].map((y) => (
        <mesh key={y} position={[0, y, 0.17]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 0.025, 12]} />
          <meshStandardMaterial color="#92978c" metalness={0.8} roughness={0.25} />
        </mesh>
      ))}
      <Strip position={[0, 0.3, 0.155]} size={[0.07, 0.026, 0.025]} on={on} color="#d8bc76" />
    </group>
  );
}
function Cabinet({ on }: { on: boolean }) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const store = useExperienceApi();
  const open = useExperience((s) => s.cabinetOpen);
  const zones = useExperience((s) => s.entranceZones);
  const fa = useExperience((s) => s.locale === 'fa');
  const door = useRef<Group>(null);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  useFrame((_, delta) => {
    if (door.current)
      door.current.rotation.y = still
        ? open
          ? -1.9
          : 0
        : MathUtils.damp(door.current.rotation.y, open ? -1.9 : 0, 7, Math.min(delta, 0.06));
  });
  const controls = [
    () => store.getState().toggleRoomLight('entrance'),
    ...(['ceiling', 'wall', 'floor'] as const).map(
      (zone) => () => store.getState().toggleEntranceZone(zone),
    ),
  ];
  return (
    <group
      position={[-1.15, 2.25, -3.54]}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <RoundedBox args={[2.38, 2.65, 0.24]} radius={0.035} smoothness={2} castShadow>
        <meshStandardMaterial color="#44494a" metalness={0.7} roughness={0.38} />
      </RoundedBox>
      <Block position={[0, 0, 0.16]} size={[2.13, 2.39, 0.12]} color="#111916" />
      <Block
        position={[0, 0, 0.23]}
        size={[1.95, 0.32, 0.05]}
        color="#7e827a"
        metal={0.8}
        rough={0.3}
      />
      {[on, zones.ceiling, zones.wall, zones.floor].map((enabled, i) => (
        <Breaker
          key={['main', 'ceiling', 'wall', 'floor'][i]}
          position={[-0.72 + i * 0.48, 0, 0.3]}
          on={enabled}
          onClick={controls[i]}
        />
      ))}
      <Label
        text={fa ? 'سقف     دیوار     کف' : 'CEILING  WALL  FLOOR'}
        position={[0.23, -0.85, 0.35]}
        width={1.45}
      />
      <group ref={door} position={[-1.16, 0, 0.72]}>
        <group
          position={[1.16, 0, 0]}
          onClick={(e) => {
            e.stopPropagation();
            store.getState().setCabinetOpen(!open);
          }}
        >
          <RoundedBox args={[2.3, 2.57, 0.09]} radius={0.03} smoothness={2} castShadow>
            <meshStandardMaterial color="#646764" metalness={0.72} roughness={0.38} />
          </RoundedBox>
          <Label
            text={fa ? 'برق کلیک' : 'BARGHCLICK'}
            position={[0, 0.12, 0.053]}
            width={1.25}
            color="#bfc0b4"
          />
          <Block
            position={[0.95, -0.07, 0.1]}
            size={[0.055, 0.4, 0.09]}
            color="#858a83"
            metal={0.9}
            rough={0.24}
          />
        </group>
      </group>
    </group>
  );
}
function Entrance({ on }: { on: boolean }) {
  const fa = useExperience((s) => s.locale === 'fa');
  const wall = useExperience((s) => s.entranceZones.wall);
  return (
    <>
      <Cabinet on={on} />
      <Label
        text={fa ? 'برق کلیک' : 'BARGHCLICK'}
        position={[2.4, 2.5, -3.65]}
        width={2.5}
        color="#a49d89"
      />
      <Strip position={[2.4, 1.98, -3.63]} size={[2.7, 0.025, 0.025]} on={on && wall} />
      <Block
        position={[2.3, 0.42, -2.6]}
        size={[3.2, 0.15, 0.85]}
        color="#6e6b61"
        metal={0.15}
        rough={0.36}
      />
      <Block position={[1, 0.18, -2.6]} size={[0.12, 0.36, 0.7]} color="#262c28" metal={0.7} />
      <Block position={[3.6, 0.18, -2.6]} size={[0.12, 0.36, 0.7]} color="#262c28" metal={0.7} />
      <Planter position={[-3.7, 0, -2.7]} />
    </>
  );
}
function Planter({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.25, 0.72, 20]} />
        <meshStandardMaterial color="#343d34" roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} rotation={[0, i * 1.25, 0]}>
          <Block
            position={[0.07, 1.05, 0]}
            size={[0.025, 1.5, 0.025]}
            color="#353e2b"
            rotation={[0, 0, 0.1]}
          />
          <mesh position={[0.1, 1.55, 0]} rotation={[0.4, 0, -0.3]} scale={[0.24, 0.65, 0.08]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color="#475340" roughness={1} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
function Lounge({ on }: { on: boolean }) {
  const tv = useExperience((s) => s.televisionOn);
  return (
    <>
      <Block
        position={[0, 2.45, -3.53]}
        size={[6.55, 3.58, 0.18]}
        color="#090d0e"
        metal={0.55}
        rough={0.22}
      />
      <Strip position={[0, 4.27, -3.54]} size={[6.4, 0.02, 0.02]} on={on} />
      <Block position={[0, 0.48, -3.0]} size={[7.1, 0.55, 0.68]} color="#393c34" rough={0.5} />
      {[-2.2, 0, 2.2].map((x) => (
        <Block key={x} position={[x, 0.48, -2.65]} size={[2.15, 0.49, 0.035]} color="#4b4b3e" />
      ))}
      <Strip position={[0, 0.17, -2.73]} size={[6.9, 0.025, 0.025]} on={on} />
      <mesh position={[0, 2.45, -3.42]}>
        <planeGeometry args={[6.28, 3.34]} />
        <meshStandardMaterial color="#020405" roughness={0.15} metalness={0.3} />
      </mesh>

      {tv && <pointLight position={[0, 2, -2.7]} intensity={6} color="#abc9dc" distance={6} />}
      <RoundedBox
        position={[0, 0.46, 2]}
        args={[4.4, 0.75, 1.5]}
        radius={0.16}
        smoothness={3}
        castShadow
      >
        <meshStandardMaterial color="#7b7b6c" roughness={0.94} />
      </RoundedBox>
      <Block position={[0, 0.88, 2.55]} size={[4.5, 0.8, 0.3]} color="#656b5e" rough={1} />
      <mesh position={[0, 0.32, 0.3]} castShadow>
        <cylinderGeometry args={[1.15, 1.15, 0.1, 36]} />
        <meshStandardMaterial color="#3c4540" metalness={0.25} roughness={0.3} />
      </mesh>
      <Planter position={[4.2, 0, -2.5]} />
    </>
  );
}
function Study({ onBrief }: { onBrief: () => void }) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const fa = useExperience((s) => s.locale === 'fa');
  return (
    <>
      <Block position={[0, 1.05, -0.5]} size={[4.6, 0.13, 2.1]} color="#766e5d" rough={0.4} />
      {[-1.9, 1.9].map((x) => (
        <Block
          key={x}
          position={[x, 0.5, -0.5]}
          size={[0.13, 1, 1.7]}
          color="#313936"
          metal={0.6}
        />
      ))}
      <group
        position={[0.3, 1.33, -0.8]}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        rotation={[-0.45, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onBrief();
        }}
      >
        <RoundedBox args={[1.65, 1.05, 0.055]} radius={0.06} smoothness={3}>
          <meshStandardMaterial color="#20282a" metalness={0.8} roughness={0.26} />
        </RoundedBox>
        <Block position={[0, 0, 0.04]} size={[1.5, 0.91, 0.01]} color="#1e3634" rough={0.4} />
        <Label
          text={fa ? 'پروژهٔ شما ↗' : 'YOUR PROJECT ↗'}
          position={[0, 0, 0.055]}
          width={1.2}
          color="#eee4bf"
        />
      </group>
      <Block
        position={[-1.25, 1.17, -0.4]}
        size={[0.9, 0.035, 0.65]}
        color="#c7c1b2"
        rotation={[0, 0.12, 0]}
      />
      {[0.0, 0.1, 0.2].map((v) => (
        <Block
          key={v}
          position={[-1.3 + v, 1.19, -0.4]}
          size={[0.025, 0.01, 0.5]}
          color="#777b70"
        />
      ))}
      <RoundedBox position={[0, 0.65, 1]} args={[1.3, 0.2, 1.25]} radius={0.12} smoothness={3}>
        <meshStandardMaterial color="#343d37" roughness={0.9} />
      </RoundedBox>
      <Block position={[0, 1.15, 1.6]} size={[1.3, 1.15, 0.15]} color="#3e4940" />
      <Block position={[-3.35, 2.1, -3.5]} size={[2.2, 3.6, 0.4]} color="#2e3731" />
      {[0.7, 1.5, 2.3, 3.1].map((y, j) => (
        <group key={y}>
          <Block position={[-3.35, y, -3.1]} size={[2.1, 0.055, 0.6]} color="#77705f" />
          {[0, 1, 2, 3].map((i) => (
            <Block
              key={i}
              position={[-4 + i * 0.2, y + 0.23, -3.1]}
              size={[0.14, 0.4 + (i % 2) * 0.1, 0.32]}
              color={['#777b66', '#a09a82', '#4b6259', '#646559'][(i + j) % 4]}
            />
          ))}
        </group>
      ))}
      <Pendant position={[1.2, 4.4, -0.6]} />
      <Planter position={[4.2, 0, -2.6]} />
    </>
  );
}
function Pendant({ position }: { position: V3 }) {
  const ref = useRef<Group>(null);
  const time = useRef(0);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  useFrame((_, d) => {
    if (!still && ref.current) {
      time.current += Math.min(d, 0.06);
      ref.current.rotation.z = Math.sin(time.current * 0.45) * 0.008;
    }
  });
  return (
    <group position={position} ref={ref}>
      <Block position={[0, -0.42, 0]} size={[0.018, 0.8, 0.018]} color="#343c36" metal={0.5} />
      <mesh position={[0, -0.9, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.34, 0.24, 28]} />
        <meshStandardMaterial color="#5f695f" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}
function Kitchen({ on, onJournal }: { on: boolean; onJournal: () => void }) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const { floor } = useStone();
  const fa = useExperience((s) => s.locale === 'fa');
  return (
    <>
      {[-3.3, -1.65, 0, 1.65, 3.3].map((x, i) => (
        <Block
          key={x}
          position={[x, 2.0, -3.4]}
          size={[1.62, 3.8, 0.55]}
          color={i < 2 ? '#53584c' : '#373e35'}
          rough={0.55}
        />
      ))}
      <Block
        position={[1.65, 2, -3.07]}
        size={[4.9, 1.05, 0.04]}
        color="#8c8676"
        map={floor}
        rough={0.35}
      />
      <Strip position={[1.65, 2.56, -3.01]} size={[4.8, 0.025, 0.02]} on={on} />
      <Block position={[0, 0.67, -0.1]} size={[4.4, 1.34, 1.9]} color="#55594c" rough={0.6} />
      <Block
        position={[0, 1.38, -0.1]}
        size={[4.65, 0.11, 2.1]}
        color="#b3ac98"
        map={floor}
        rough={0.27}
      />
      <Strip position={[0, 0.12, 0.86]} size={[4.2, 0.03, 0.03]} on={on} />
      {[-1.4, 0, 1.4].map((x) => (
        <Pendant key={x} position={[x, 4.8, -0.2]} />
      ))}
      <group
        position={[0.35, 1.49, 0.02]}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        rotation={[-Math.PI / 2, 0, -0.12]}
        onClick={(e) => {
          e.stopPropagation();
          onJournal();
        }}
      >
        <Block position={[0, 0, 0]} size={[1.1, 1.4, 0.06]} color="#182e2c" rough={0.7} />
        <Label
          text={fa ? 'مجلهٔ برق کلیک' : 'BARGHCLICK JOURNAL'}
          position={[0, 0.12, 0.04]}
          width={1}
          color="#d1c8a6"
        />
        <Strip position={[0, -0.15, 0.045]} size={[0.8, 0.012, 0.012]} on={on} />
      </group>
      {[-1.6, 0, 1.6].map((x) => (
        <group key={x} position={[x, 0, 1.7]}>
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[0.31, 0.31, 0.12, 20]} />
            <meshStandardMaterial color="#555e52" roughness={0.8} />
          </mesh>
          <Block position={[0, 0.42, 0]} size={[0.06, 0.8, 0.06]} color="#777f70" metal={0.8} />
        </group>
      ))}
    </>
  );
}
const waterFragment = `varying vec2 vUv;uniform float uTime;uniform float uPower;void main(){vec2 p=vUv*22.;float caustic=pow(.5+.5*sin(p.x+sin(p.y+uTime*.3))*cos(p.y*.8+sin(p.x*.7-uTime*.2)),5.);float rim=pow(max(abs(vUv.x-.5),abs(vUv.y-.5))*2.,12.);vec3 base=mix(vec3(.035,.065,.073),vec3(.07,.24,.25),uPower);vec3 col=base+vec3(.5,.7,.61)*(caustic*.15+rim*.12)*uPower;gl_FragColor=vec4(col,.97);}`;
function PoolWater({ on }: { on: boolean }) {
  const ref = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPower: { value: 1 } }), []);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  useFrame((_, d) => {
    if (!ref.current) return;
    const u = ref.current.uniforms;
    if (!still) u.uTime.value += Math.min(d, 0.06);
    u.uPower.value = still
      ? Number(on)
      : MathUtils.damp(u.uPower.value, Number(on), 5, Math.min(d, 0.06));
  });
  return (
    <mesh position={[-0.5, -0.16, -0.15]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[5.45, 5.7]} />
      <shaderMaterial
        ref={ref}
        uniforms={uniforms}
        vertexShader={washVertex}
        fragmentShader={waterFragment}
        transparent
        toneMapped={false}
      />
    </mesh>
  );
}
function Wellness() {
  const amenities = useExperience((s) => s.amenities);
  const pool = amenities.pool;
  const sauna = amenities.sauna;
  const gym = amenities.gym;
  return (
    <>
      <Block position={[-0.5, -0.8, -0.15]} size={[5.6, 0.12, 5.9]} color="#213b39" rough={0.3} />
      <PoolWater on={pool} />
      {[-3.3, 2.3].map((x) => (
        <Block
          key={x}
          position={[x, 0.035, -0.15]}
          size={[0.16, 0.12, 6]}
          color="#9a9584"
          rough={0.4}
        />
      ))}
      {[-3.12, 2.82].map((z) => (
        <Block
          key={z}
          position={[-0.5, 0.035, z]}
          size={[5.6, 0.12, 0.16]}
          color="#9a9584"
          rough={0.4}
        />
      ))}
      {[-2.7, 1.7].map((x) => (
        <Strip
          key={x}
          position={[x, -0.12, -0.15]}
          size={[0.025, 0.025, 5.4]}
          on={pool}
          color="#a1e1d8"
        />
      ))}
      {pool && (
        <pointLight position={[-0.5, 0.7, -0.1]} intensity={9} color="#81c7bc" distance={7} />
      )}
      <group position={[3.8, 0, -2.3]}>
        <Block position={[0, 1.5, -0.7]} size={[2.8, 3, 0.15]} color="#726046" />
        <Block position={[1.35, 1.5, 0]} size={[0.15, 3, 1.6]} color="#65563f" />
        {Array.from({ length: 15 }, (_, i) => i).map((i) => (
          <Block
            key={-1.23 + i * 0.175}
            position={[-1.23 + i * 0.175, 1.5, -0.6]}
            size={[0.145, 2.9, 0.035]}
            color={i % 2 ? '#907b54' : '#796746'}
            rough={0.8}
          />
        ))}
        <Block position={[0, 0.55, -0.1]} size={[2.5, 0.15, 1]} color="#a48c61" />
        <Block position={[0, 1.05, -0.5]} size={[2.5, 0.13, 0.45]} color="#9a8259" />
        <Strip position={[0, 2.8, -0.48]} size={[2.4, 0.03, 0.03]} on={sauna} color="#ffd094" />
        {sauna && (
          <pointLight position={[0, 1.6, 0.1]} intensity={12} color="#edb16c" distance={4} />
        )}
        <mesh position={[0, 1.5, 0.8]}>
          <planeGeometry args={[2.7, 3]} />
          <meshPhysicalMaterial
            color="#91ada1"
            transparent
            opacity={0.08}
            roughness={0.13}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
        <Block position={[-1.34, 1.5, 0.81]} size={[0.035, 3, 0.035]} color="#8a9284" metal={0.8} />
        <Block position={[0.7, 1.5, 0.85]} size={[0.035, 0.6, 0.035]} color="#9aa092" metal={0.8} />
      </group>
      <group position={[-4.25, 0, -1.2]}>
        <Block position={[0, 0.08, 0]} size={[1.45, 0.12, 3.5]} color="#262d28" />
        <Block position={[0, 0.65, 0.2]} size={[0.7, 0.14, 1.7]} color="#4e5c50" />
        {[-0.45, 0.45].map((x) => (
          <group key={x}>
            <Block position={[x, 0.9, -0.9]} size={[0.05, 1.8, 0.05]} color="#6e7e75" metal={0.8} />
            {[-0.55, 0.55].map((z) => (
              <mesh key={z} position={[x, 0.35, z]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.22, 0.22, 0.13, 16]} />
                <meshStandardMaterial color="#222b26" roughness={0.7} metalness={0.25} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0, 1.25, -0.85]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, 1.25, 12]} />
          <meshStandardMaterial color="#9aa79a" metalness={0.9} roughness={0.25} />
        </mesh>
        <Strip position={[0, 2.4, -1.2]} size={[1.3, 0.03, 0.03]} on={gym} />
      </group>
    </>
  );
}
const cameras: Record<RoomId, { eye: V3; target: V3 }> = {
  entrance: { eye: [4.7, 3.0, 7.8], target: [0.0, 2.1, -2.7] },
  work: { eye: [0.9, 2.8, 7.7], target: [0, 2.3, -2.7] },
  project: { eye: [5.8, 4.0, 7.4], target: [-0.3, 1.4, -1.2] },
  journal: { eye: [5.8, 3.9, 7.6], target: [0, 1.6, -1.1] },
  wellness: { eye: [4.2, 3.7, 10], target: [0, 1, -0.4] },
};
function ScreenProjector({
  surface,
  room,
}: {
  surface: RefObject<HTMLDivElement | null>;
  room: RoomId;
}) {
  const { camera, size } = useThree();
  const corners = useMemo(
    () => [
      new Vector3(-3.14, 4.12, -3.38),
      new Vector3(3.14, 4.12, -3.38),
      new Vector3(3.14, 0.78, -3.38),
      new Vector3(-3.14, 0.78, -3.38),
    ],
    [],
  );
  const projected = useMemo(() => corners.map(() => new Vector3()), [corners]);
  useFrame(() => {
    const element = surface.current;
    if (room !== 'work' || !element) return;
    camera.updateMatrixWorld();
    for (let i = 0; i < 4; i++) {
      projected[i].copy(corners[i]).project(camera);
      projected[i].set(
        ((projected[i].x + 1) * size.width) / 2,
        ((1 - projected[i].y) * size.height) / 2,
        projected[i].z,
      );
    }
    const [p0, p1, p2, p3] = projected;
    const dx1 = p1.x - p2.x,
      dx2 = p3.x - p2.x,
      dx3 = p0.x - p1.x + p2.x - p3.x;
    const dy1 = p1.y - p2.y,
      dy2 = p3.y - p2.y,
      dy3 = p0.y - p1.y + p2.y - p3.y;
    const denominator = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(denominator) < 0.00001) return;
    const g = (dx3 * dy2 - dx2 * dy3) / denominator,
      h = (dx1 * dy3 - dx3 * dy1) / denominator;
    const a = p1.x - p0.x + g * p1.x,
      b = p3.x - p0.x + h * p3.x,
      d = p1.y - p0.y + g * p1.y,
      e = p3.y - p0.y + h * p3.y;
    element.style.transform = `matrix3d(${a / 880},${d / 880},0,${g / 880},${b / 470},${e / 470},0,${h / 470},0,0,1,0,${p0.x},${p0.y},0,1)`;
  });
  return null;
}
function CameraRig({ room }: { room: RoomId }) {
  const { camera, size, pointer, invalidate } = useThree();
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const aspect = size.width / size.height;
    camera.fov =
      room === 'work' && aspect < 0.85
        ? Math.max(48, (2 * Math.atan(6.7 / (2 * 12.5 * aspect)) * 180) / Math.PI)
        : 48;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, room, size.width, size.height, invalidate]);
  const target = useRef(new Vector3(0, 2, -2));
  const elapsed = useRef(0);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  const eye = useMemo(() => new Vector3(), []);
  const look = useMemo(() => new Vector3(), []);
  useFrame((_, d) => {
    const delta = Math.min(d, 0.06);
    if (!still) elapsed.current += delta;
    const spec = cameras[room];
    const mobile = size.width / size.height < 0.85;
    eye.fromArray(spec.eye);
    look.fromArray(spec.target);
    if (mobile) {
      eye.x *= room === 'wellness' ? 0.8 : 0.35;
      eye.z += room === 'wellness' ? 7 : room === 'project' || room === 'journal' ? 3 : 1.5;
      eye.y += room === 'wellness' ? 1 : 0;
    }
    if (!still) {
      eye.x += pointer.x * 0.1;
      eye.y += Math.sin(elapsed.current * 0.4) * 0.016 + pointer.y * 0.035;
    }
    if (still) {
      camera.position.copy(eye);
      target.current.copy(look);
    } else {
      camera.position.lerp(eye, 1 - Math.exp(-delta * 4));
      target.current.lerp(look, 1 - Math.exp(-delta * 4));
    }
    camera.lookAt(target.current);
  });
  return null;
}
function Scene({ screenRef, onReady, onFailure, onBrief, onJournal }: Props) {
  const room = useExperience((s) => s.room);
  const on = useExperience((s) => s.roomLights[s.room]);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  const { gl, invalidate, scene } = useThree();
  const [foreground, setForeground] = useState(true);
  const ready = useRef(false);
  useEffect(() => {
    const sync = () => setForeground(!document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    const lost = (event: Event) => {
      event.preventDefault();
      onFailure();
    };
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      gl.domElement.removeEventListener('webglcontextlost', lost);
    };
  }, [gl, onFailure]);
  useEffect(() => {
    if (still || !foreground) return;
    const timer = window.setInterval(invalidate, 1000 / 30);
    return () => window.clearInterval(timer);
  }, [still, foreground, invalidate]);
  useEffect(() => {
    scene.environmentIntensity = on ? 0.7 : 0.18;
    invalidate();
  }, [scene, on, invalidate]);
  const store = useExperienceApi();
  useEffect(
    () =>
      store.subscribe(() => {
        if (!document.hidden) invalidate();
      }),
    [store, invalidate],
  );
  useFrame(() => {
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
  });
  return (
    <>
      <color attach="background" args={['#111715']} />
      <fog attach="fog" args={['#111715', 25, 48]} />
      <CameraRig room={room} />
      <ScreenProjector surface={screenRef} room={room} />
      <Environment resolution={128} frames={1}>
        <Lightformer
          intensity={2}
          position={[0, 6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[10, 8, 1]}
        />
        <Lightformer
          intensity={1.2}
          position={[7, 3, 2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[6, 6, 1]}
        />
      </Environment>
      <group key={room}>
        <RoomShell room={room} on={on} />
        {room === 'entrance' && <Entrance on={on} />}
        {room === 'work' && <Lounge on={on} />}
        {room === 'project' && <Study onBrief={onBrief} />}
        {room === 'journal' && <Kitchen on={on} onJournal={onJournal} />}
        {room === 'wellness' && <Wellness />}
      </group>
    </>
  );
}
export default function HouseCanvas(props: Props) {
  const [dpr, setDpr] = useState(1.25);
  return (
    <Canvas
      className="live-house-canvas"
      shadows
      dpr={dpr}
      frameloop="demand"
      camera={{ position: [5, 3.3, 11], fov: 48, near: 0.1, far: 65 }}
      gl={{ alpha: false, antialias: true, powerPreference: 'high-performance' }}
      fallback={<div />}
    >
      <PerformanceMonitor
        onDecline={() => setDpr(1)}
        flipflops={1}
        onFallback={() => setDpr(1)}
        bounds={() => [20, 45]}
      />
      <Suspense fallback={null}>
        <Scene {...props} />
      </Suspense>
    </Canvas>
  );
}
