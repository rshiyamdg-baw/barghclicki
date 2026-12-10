'use client';

import { useEffect, useRef, useState } from 'react';
import { useExperience } from '@/entities/experience/model/provider';
import { circuitSide, type CircuitId } from '@/shared/config/circuits';

const traces = [
  'M0 20 H130 V46 H540',
  'M0 38 H92 V98 H310 V146 H730',
  'M0 56 H58 V208 H460',
  'M130 280 V246 H780 V92 H1000',
];

export function SectionEnergy({ id, compact = false }: { id: CircuitId; compact?: boolean }) {
  const root = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(false);
  const [foreground, setForeground] = useState(false);
  const on = useExperience((state) => state.circuits[id]);
  const paused = useExperience((state) => state.motionPaused || state.reducedMotion);
  const locale = useExperience((state) => state.locale);
  useEffect(() => {
    const section = root.current?.closest('section');
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(section);
    const visibility = () => setForeground(document.visibilityState === 'visible');
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  const fromRight = (circuitSide(id) === 'start') === (locale === 'fa');
  return (
    <svg
      ref={root}
      className="section-energy"
      data-compact={compact}
      viewBox="0 0 1000 280"
      preserveAspectRatio="none"
      aria-hidden="true"
      data-on={on}
      data-animate={on && visible && foreground && !paused}
    >
      <g transform={fromRight ? 'translate(1000 0) scale(-1 1)' : undefined}>
        {(compact ? ['M0 140 H1000'] : traces).map((path, index) => (
          <g key={path}>
            <path className="section-energy-trace" d={path} />
            <path
              className="section-energy-packet"
              pathLength="100"
              d={path}
              style={{ animationDelay: `${index * -0.8}s` }}
            />
          </g>
        ))}
      </g>
    </svg>
  );
}
