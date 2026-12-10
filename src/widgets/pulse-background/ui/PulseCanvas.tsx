'use client';

import { Component, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Vector2, type ShaderMaterial } from 'three';
import { useExperience } from '@/entities/experience/model/provider';
import { fieldFragment, fieldVertex } from '../lib/current-shaders';

type Props = { active: boolean; onFailure: () => void; onReady: () => void };
class Boundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Field({ active, onFailure, onReady }: Props) {
  const material = useRef<ShaderMaterial>(null);
  const ready = useRef(false);
  const pointer = useRef(new Vector2(0.5, 0.5));
  const tap = useRef({ point: new Vector2(0.5, 0.5), age: 10 });
  const powered = useExperience((s) => s.powered);
  const paused = useExperience((s) => s.motionPaused);
  const reduced = useExperience((s) => s.reducedMotion);
  const side = useExperience((s) => s.composition.side);
  const { gl, invalidate, size } = useThree();
  const animate = active && powered && !paused && !reduced;
  const liveState = useRef({ animate });
  liveState.current = { animate };
  const callbacks = useRef({ onReady, onFailure });
  callbacks.current = { onReady, onFailure };
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPower: { value: 1 },
      uSide: { value: 1 },
      uPointer: { value: new Vector2(0.5, 0.5) },
      uTap: { value: new Vector2(0.5, 0.5) },
      uTapAge: { value: 10 },
      uSize: { value: new Vector2(1, 1) },
    }),
    [],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: Demand rendering needs a frame after each visual input changes.
  useEffect(() => {
    if (active) invalidate();
  }, [active, powered, paused, reduced, side, size.width, size.height, invalidate]);
  useEffect(() => {
    if (!animate) return;
    const timer = window.setInterval(invalidate, 1000 / 30);
    return () => window.clearInterval(timer);
  }, [animate, invalidate]);
  useEffect(() => {
    const coordinates = (event: PointerEvent, target: Vector2) =>
      target.set(
        Math.min(1, Math.max(0, event.clientX / window.innerWidth)),
        Math.min(1, Math.max(0, 1 - event.clientY / window.innerHeight)),
      );
    const move = (event: PointerEvent) => {
      if (liveState.current.animate && event.isPrimary) coordinates(event, pointer.current);
    };
    const inject = (event: PointerEvent) => {
      if (!liveState.current.animate || !event.isPrimary || event.button !== 0) return;
      if (
        event.target instanceof Element &&
        event.target.closest('input,textarea,select,[contenteditable],dialog')
      )
        return;
      coordinates(event, tap.current.point);
      tap.current.age = 0;
      invalidate();
    };
    const lost = (event: Event) => {
      event.preventDefault();
      callbacks.current.onFailure();
    };
    gl.domElement.addEventListener('webglcontextlost', lost);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', inject, { passive: true });
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', lost);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', inject);
    };
  }, [gl, invalidate]);
  useFrame((_, rawDelta) => {
    const live = material.current?.uniforms;
    if (!live) return;
    const delta = Math.min(rawDelta, 0.05);
    live.uPower.value = powered ? 1 : 0;
    live.uSide.value = side;
    live.uSize.value.set(size.width, size.height);
    if (animate) {
      live.uTime.value += delta;
      live.uPointer.value.lerp(pointer.current, 1 - Math.exp(-delta * 5));
      tap.current.age = Math.min(10, tap.current.age + delta);
    } else tap.current.age = 10;
    live.uTap.value.copy(tap.current.point);
    live.uTapAge.value = tap.current.age;
  });
  return (
    <mesh
      renderOrder={-10}
      frustumCulled={false}
      onAfterRender={() => {
        if (!ready.current) {
          ready.current = true;
          callbacks.current.onReady();
        }
      }}
    >
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={fieldVertex}
        fragmentShader={fieldFragment}
        transparent
        depthWrite={false}
        depthTest={false}
        toneMapped={false}
      />
    </mesh>
  );
}
export default function PulseCanvas(props: Props) {
  return (
    <Boundary onFailure={props.onFailure}>
      <Canvas
        orthographic
        camera={{ position: [0, 0, 20], zoom: 100, near: 0.1, far: 100 }}
        frameloop={props.active ? 'demand' : 'never'}
        dpr={1}
        gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}
        fallback={<div />}
      >
        <Field {...props} />
      </Canvas>
    </Boundary>
  );
}
