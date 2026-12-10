'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useExperience } from '@/entities/experience/model/provider';
import {
  circuitColors,
  circuitIds,
  circuitLabels,
  circuitSide,
  type CircuitId,
} from '@/shared/config/circuits';
import { SectionEnergy } from './SectionEnergy';

type Wire = {
  id: CircuitId;
  input: string;
  output: string;
  feed: string;
  neutral: string;
  earth: string;
};
type Geometry = {
  width: number;
  height: number;
  supply: string;
  neutral: string;
  earth: string;
  earthPanel: string;
  wires: Wire[];
  duct: string;
  clamps: { x: number; y: number }[];
};
type Point = { x: number; y: number };

/** Layout coordinates are measured only on resize/content changes, never in a render loop. */
export function CircuitWiring() {
  const root = useRef<SVGSVGElement>(null);
  const copperId = `copper-${useId().replace(/:/g, '')}`;
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const circuits = useExperience((state) => state.circuits);
  const paused = useExperience((state) => state.motionPaused || state.reducedMotion);
  const locale = useExperience((state) => state.locale);

  useEffect(() => {
    const shell = root.current?.parentElement;
    if (!shell) return;
    let frame = 0;
    let disposed = false;
    function measure() {
      frame = 0;
      if (!shell || disposed) return;
      const bounds = shell.getBoundingClientRect();
      const point = (selector: string): Point | null => {
        const box = shell.querySelector(selector)?.getBoundingClientRect();
        return box
          ? { x: box.left + box.width / 2 - bounds.left, y: box.top + box.height / 2 - bounds.top }
          : null;
      };
      const feed = point('[data-feed]');
      const neutral = point('[data-neutral]');
      const earth = point('[data-earth-start]');
      const footer = point('[data-earth-end]');
      const routing = point('[data-routing]');
      if (!feed || !neutral || !earth || !footer || !routing) return;
      const rtl = locale === 'fa';
      const wires: Wire[] = [];
      const inletX = rtl ? 13 : bounds.width - 13;
      const enclosure = shell.querySelector('.control-enclosure')?.getBoundingClientRect();
      if (!enclosure) return;
      const innerLeft = enclosure.left - bounds.left + 9;
      const innerRight = enclosure.right - bounds.left - 9;
      for (const [index, id] of circuitIds.entries()) {
        const copper = point(`[data-copper="${id}"]`);
        const input = point(`[data-switch-in="${id}"]`);
        const output = point(`[data-switch-out="${id}"]`);
        const end = point(`[data-wire-end="${id}"]`);
        const neutralSource = point(`[data-neutral-source="${id}"]`);
        const neutralEnd = point(`[data-neutral-end="${id}"]`);
        const earthEnd = point(`[data-earth-section="${id}"]`);
        if (!copper || !input || !output || !end || !neutralSource || !neutralEnd || !earthEnd)
          continue;
        const start = circuitSide(id) === 'start';
        const physicalRight = start ? rtl : !rtl;
        const localIndex = start ? index : 3 - index;
        const lane = physicalRight ? bounds.width - 12 - localIndex * 12 : 12 + localIndex * 12;
        const neutralLane = lane + (physicalRight ? -4 : 4);
        const groundLane = physicalRight ? bounds.width - 5 : 5;
        const bend = routing.y + localIndex * 7;
        const column = shell
          .querySelector(`[data-copper="${id}"]`)
          ?.closest('.control-channel')
          ?.getBoundingClientRect();
        const side = column
          ? physicalRight
            ? column.right - bounds.left + 3
            : column.left - bounds.left - 3
          : output.x;
        const sectionTop = shell.querySelector(`#${id}`)?.getBoundingClientRect().top ?? bounds.top;
        const entryY = sectionTop - bounds.top + 12;
        wires.push({
          id,
          feed: index === 3 ? `M${feed.x} ${feed.y} V${copper.y} H${copper.x}` : '',
          input: `M${copper.x} ${copper.y} V${input.y}`,
          output: `M${output.x} ${output.y} V${output.y + 24} H${side} V${bend} H${lane} V${id === 'project' ? entryY : end.y} H${end.x}${id === 'project' ? ` V${end.y}` : ''}`,
          neutral: `M${neutralSource.x} ${neutralSource.y} V${neutralSource.y + 14 + localIndex * 6} H${neutralLane} V${id === 'project' ? entryY + 6 : neutralEnd.y} H${neutralEnd.x}${id === 'project' ? ` V${neutralEnd.y}` : ''}`,
          earth: `M${groundLane} ${id === 'project' ? entryY + 12 : earthEnd.y} H${earthEnd.x}${id === 'project' ? ` V${earthEnd.y}` : ''}`,
        });
      }
      const earthLeft = 5;
      const earthRight = bounds.width - 5;
      const groundBend = earth.y + 22;
      const transferBox = shell.querySelector('#client')?.getBoundingClientRect();
      if (!transferBox) return;
      const transferY = transferBox.top - bounds.top + 1;
      const startGround = rtl ? earthRight : earthLeft;
      const endGround = rtl ? earthLeft : earthRight;
      const firstDock = point('[data-neutral-end="project"]');
      const lastDock = point('[data-neutral-end="journal"]');
      if (!firstDock || !lastDock) return;
      setGeometry({
        width: bounds.width,
        height: bounds.height,
        supply: `M${inletX} 0 V${feed.y - 18} H${feed.x} V${feed.y}`,
        neutral: `M${feed.x - 4} ${feed.y} V${feed.y + 10} H${innerLeft} V${neutral.y} H${neutral.x}`,
        earthPanel: `M${feed.x + 4} ${feed.y} V${feed.y + 16} H${innerRight} V${earth.y} H${earth.x}`,
        earth: `M${earth.x} ${earth.y} V${groundBend} H${startGround} V${transferY} H${endGround} V${footer.y} H${footer.x}`,

        duct: `M${rtl ? bounds.width - 20 : 20} ${routing.y} V${firstDock.y} M${rtl ? 20 : bounds.width - 20} ${routing.y} V${lastDock.y}`,
        clamps: Array.from({ length: Math.max(0, Math.floor((feed.y - 45) / 64)) }, (_, index) => ({
          x: inletX,
          y: 30 + index * 64,
        })),
        wires,
      });
    }
    const schedule = () => {
      if (!disposed && !frame) frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(shell);
    shell
      .querySelectorAll('section, .control-board, .control-enclosure, .site-header, footer')
      .forEach((element) => {
        observer.observe(element);
      });
    document.fonts.ready.then(schedule);
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [locale]);

  return (
    <svg
      ref={root}
      className="circuit-wiring"
      width="100%"
      height={geometry?.height ?? 0}
      viewBox={geometry ? `0 0 ${geometry.width} ${geometry.height}` : undefined}
      aria-hidden="true"
      data-paused={paused}
    >
      {geometry && (
        <>
          <defs>
            <linearGradient id={`${copperId}-metal`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#644129" />
              <stop offset=".35" stopColor="#e6b07c" />
              <stop offset=".65" stopColor="#b77745" />
              <stop offset="1" stopColor="#71462a" />
            </linearGradient>
            <pattern id={`${copperId}-braid`} width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M-5 0 5 10M0 0 10 10M5 0 15 10" stroke="#f0c095" strokeWidth="1" />
              <path d="M-5 10 5 0M0 10 10 0M5 10 15 0" stroke="#5f3c24" strokeWidth=".9" />
            </pattern>
          </defs>
          <path className="route-duct" d={geometry.duct} />
          <path className="supply-jacket" d={geometry.supply} />
          <path className="supply-sheen" d={geometry.supply} />
          <path className="supply-core" d={geometry.supply} />
          {geometry.clamps.map((clamp) => (
            <rect
              key={clamp.y}
              className="cable-clip"
              x={clamp.x - 10}
              y={clamp.y}
              width="20"
              height="5"
              rx="1"
            />
          ))}
          {geometry.wires.map((wire) => (
            <g
              key={wire.id}
              data-wire={wire.id}
              data-on={circuits[wire.id]}
              style={{ color: circuitColors[wire.id] }}
            >
              <path className="phase-conductor" d={wire.feed} />
              <path className="wire-sleeve" d={`${wire.input} ${wire.output}`} />
              <path className="phase-conductor" d={wire.input} />
              <path className="wire-insulation" d={wire.output} />
              <path className="wire-live" pathLength="1" d={wire.output} />
              <path className="wire-highlight" d={wire.output} />
              <path className="neutral-branch" d={wire.neutral} />
              <path className="neutral-highlight" d={wire.neutral} />
            </g>
          ))}
          <path className="wire-sleeve" d={geometry.neutral} />
          <path className="neutral-conductor" d={geometry.neutral} />
          <path className="wire-sleeve" d={geometry.earthPanel} />
          <path className="earth-conductor" d={geometry.earthPanel} />
          <path className="earth-stripes" d={geometry.earthPanel} />
          <g className="bare-earth">
            <defs>
              <linearGradient
                id={`${copperId}-burial`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                x2="0"
                y1={geometry.height - 148}
                y2={geometry.height - 92}
              >
                <stop offset="0" stopColor="white" />
                <stop offset="1" stopColor="black" />
              </linearGradient>
              <mask id={`${copperId}-ground-mask`}>
                <rect
                  width={geometry.width}
                  height={geometry.height}
                  fill={`url(#${copperId}-burial)`}
                />
              </mask>
            </defs>
            <path
              className="copper-core"
              stroke={`url(#${copperId}-metal)`}
              mask={`url(#${copperId}-ground-mask)`}
              d={geometry.earth}
            />
            <path
              className="copper-braid"
              stroke={`url(#${copperId}-braid)`}
              mask={`url(#${copperId}-ground-mask)`}
              d={geometry.earth}
            />
            {geometry.wires.map((wire) => (
              <g key={wire.id} data-earth-wire={wire.id}>
                <path className="copper-core" stroke={`url(#${copperId}-metal)`} d={wire.earth} />
                <path className="copper-braid" stroke={`url(#${copperId}-braid)`} d={wire.earth} />
              </g>
            ))}
          </g>
        </>
      )}
    </svg>
  );
}

export function CircuitTerminal({ id }: { id: CircuitId }) {
  const on = useExperience((state) => state.circuits[id]);
  const toggle = useExperience((state) => state.toggleCircuit);
  const locale = useExperience((state) => state.locale);
  const fa = locale === 'fa';
  const label = circuitLabels[locale][circuitIds.indexOf(id)];
  return (
    <>
      {id !== 'work' && id !== 'project' && <SectionEnergy id={id} />}
      <div
        className="section-circuit-control"
        data-kind={id}
        data-on={on}
        data-side={circuitSide(id)}
      >
        <div className="section-dock">
          <div className="section-socket-bank" aria-hidden="true">
            <span
              className="section-terminal"
              data-wire-end={id}
              data-on={on}
              style={{ color: circuitColors[id] }}
              aria-hidden="true"
            >
              <i />
            </span>
            <span className="section-return-terminal" data-neutral-end={id} aria-hidden="true">
              <i />
            </span>
            <span className="section-earth-terminal" data-earth-section={id} aria-hidden="true">
              <i />
            </span>
          </div>
          <button
            className="section-power"
            type="button"
            role="switch"
            aria-checked={on}
            aria-controls={id}
            aria-label={
              id === 'work'
                ? fa
                  ? 'نور گالری'
                  : 'Gallery lighting'
                : id === 'project'
                  ? fa
                    ? 'اتصال پروژه'
                    : 'Project connection'
                  : `${fa ? 'جریان' : 'Power'} ${label}`
            }
            title={
              id === 'work'
                ? fa
                  ? 'نور گالری'
                  : 'Gallery lighting'
                : id === 'project'
                  ? fa
                    ? 'اتصال پروژه'
                    : 'Project connection'
                  : label
            }
            onClick={() => toggle(id)}
          >
            {id === 'project' ? (
              <span className="project-plug" aria-hidden="true">
                <i className="plug-socket" />
                <i className="plug-head" />
                <i className="plug-cord" />
              </span>
            ) : (
              <svg
                className="power-light-icon"
                viewBox="0 0 32 32"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
              >
                {id === 'work' ? (
                  <>
                    <path d="M11 22v-3c-7-6-3-15 5-15s12 9 5 15v3M11 22h10M12 26h8M14 29h4" />
                    <path className="light-rays" d="M16 0v2M1 12h3M28 12h3M4 3l3 3M25 6l3-3" />
                  </>
                ) : (
                  <path d="M16 3v12M9 7a11 11 0 1 0 14 0" />
                )}
              </svg>
            )}
            {id === 'project' && (
              <span className="relay-label">{fa ? 'اتصال پروژه' : 'Project connection'}</span>
            )}
          </button>
          {(id === 'work' || id === 'project') && <SectionEnergy id={id} compact />}
          <span className="dock-output" aria-hidden="true" />
        </div>
      </div>
    </>
  );
}
