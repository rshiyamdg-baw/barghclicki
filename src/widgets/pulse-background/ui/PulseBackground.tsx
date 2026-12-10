'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useExperience, useExperienceApi } from '@/entities/experience/model/provider';
import { showcase } from '@/shared/config/showcase';

const PulseCanvas = dynamic(() => import('./PulseCanvas'), { ssr: false });

export function PulseBackground() {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const failure = useCallback(() => setFailed(true), []);
  const loaded = useCallback(() => setReady(true), []);
  const powered = useExperience((s) => s.powered);
  const paused = useExperience((s) => s.motionPaused);
  const reduced = useExperience((s) => s.reducedMotion);
  const [injection, setInjection] = useState(0);
  useEffect(() => {
    let visible = true;
    const sync = () => setActive(visible && document.visibilityState === 'visible');
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.03 },
    );
    if (root.current) observer.observe(root.current);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  useEffect(() => {
    if ((ready && !failed) || paused || reduced || !active || !powered) {
      setInjection(0);
      return;
    }
    const inject = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      if (
        event.target instanceof Element &&
        event.target.closest('input,textarea,select,[contenteditable]')
      )
        return;
      setInjection((value) => value + 1);
    };
    window.addEventListener('pointerdown', inject, { passive: true });
    return () => window.removeEventListener('pointerdown', inject);
  }, [ready, failed, paused, reduced, active, powered]);
  return (
    <div
      className="pulse-background"
      ref={root}
      aria-hidden="true"
      data-powered={powered}
      data-ready={ready && !failed}
      data-animate={active && !paused && !reduced && powered}
    >
      <div className="pulse-fallback">
        <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {Array.from({ length: 13 }, (_, index) => {
            const y = 110 + index * 43;
            const bend = 280 + index * 19;
            const path = `M-20 ${y} H${bend} L${bend + 110} ${y - 110} H1220`;
            return (
              <g key={y}>
                <path className="fallback-conductor" d={path} />
                <path
                  className="fallback-packet"
                  d={path}
                  style={{ animationDelay: `${-index * 0.7}s` }}
                />
                {injection > 0 && (
                  <path
                    key={injection}
                    className="fallback-injection"
                    d={path}
                    style={{ animationDelay: `${index * 0.025}s` }}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>
      {!failed && <PulseCanvas active={active} onFailure={failure} onReady={loaded} />}
    </div>
  );
}

export function CurrentControl() {
  const store = useExperienceApi();
  const powered = useExperience((s) => s.powered);
  const paused = useExperience((s) => s.motionPaused);
  const locale = useExperience((s) => s.locale);
  const copy = showcase[locale];
  return (
    <div className="current-controls" data-powered={powered}>
      <div className="current-readout">
        <span className="current-readout-icon" aria-hidden="true">
          <svg
            aria-hidden="true"
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M16 3v13M9 7a11 11 0 1 0 14 0" />
          </svg>
        </span>
        <span>
          <small>{locale === 'fa' ? 'برق کلیک / جریان' : 'BARGHCLICK / CURRENT'}</small>
          <strong>
            {powered ? copy.live : locale === 'fa' ? 'آمادهٔ اتصال' : 'READY TO CONNECT'}
          </strong>
        </span>
        <span className="switch-state" aria-hidden="true">
          {powered ? 'I' : 'O'}
        </span>
      </div>
      <button
        className="motion-toggle"
        type="button"
        aria-pressed={paused}
        onClick={() => store.getState().setMotionPaused(!paused)}
      >
        {paused ? copy.resume : copy.pause}
        <span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span>
      </button>
    </div>
  );
}
