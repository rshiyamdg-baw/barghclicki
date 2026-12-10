'use client';

import { useEffect, useState } from 'react';
import { useExperience } from '@/entities/experience/model/provider';
import { circuitIds, circuitColors, circuitLabels } from '@/shared/config/circuits';
import type { CSSProperties } from 'react';
import type { Locale } from '@/shared/config/locale';

export function CommissioningIntro() {
  const locale = useExperience((state) => state.locale);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 850);
    const close = () => setVisible(false);
    window.addEventListener('pointerdown', close, { once: true });
    window.addEventListener('keydown', close, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', close);
    };
  }, []);
  return visible ? (
    <div className="commissioning-intro" aria-hidden="true">
      <svg className="intro-switch" viewBox="0 0 320 80" fill="none" aria-hidden="true">
        <path className="intro-wire" d="M0 48H125M193 48H320" />
        <circle cx="125" cy="48" r="4" />
        <circle cx="193" cy="48" r="4" />
        <path className="intro-contact" d="M130 48H189" />
        <path className="intro-impulse" d="M0 48H320" />
      </svg>
      <span>{locale === 'fa' ? 'برق کلیک / برقراری اتصال' : 'BARGHCLICK / CONNECTING'}</span>
    </div>
  ) : null;
}

export function DistributionBoard({ locale }: { locale: Locale }) {
  const fa = locale === 'fa';
  const circuits = useExperience((state) => state.circuits);
  const toggle = useExperience((state) => state.toggleCircuit);
  return (
    <div className="distribution-board control-board">
      <span className="supply-gland" data-feed="true" aria-hidden="true" />
      <div className="control-enclosure">
        <div className="phase-bus" aria-hidden="true" />
        <span className="routing-anchor" data-routing="true" aria-hidden="true" />
        <div className="control-channels">
          {circuitIds.map((id, index) => (
            <div
              className="control-channel"
              key={id}
              style={{ '--circuit': circuitColors[id] } as CSSProperties}
              data-on={circuits[id]}
            >
              <div className="copper-pad" aria-hidden="true">
                <i data-copper={id} className="bolt" />
              </div>
              <button
                className="channel-switch"
                type="button"
                role="switch"
                aria-checked={circuits[id]}
                aria-controls={id}
                aria-label={circuitLabels[locale][index]}
                onClick={() => toggle(id)}
              >
                <span className="switch-hardware" aria-hidden="true">
                  <i className="bolt input-lug" data-switch-in={id} />
                  <span className="switch-rocker">
                    <b>⏽</b>
                    <b>○</b>
                    <i />
                  </span>
                  <i className="bolt output-lug" />
                  <span className="cable-terminal" data-switch-out={id} />
                </span>
              </button>
              <a
                className="switch-nameplate"
                href={`#${id}`}
                aria-label={`${fa ? 'رفتن به' : 'Go to'} ${circuitLabels[locale][index]}`}
              >
                {circuitLabels[locale][index]}
              </a>
            </div>
          ))}
        </div>
        <div className="return-bars" aria-hidden="true" dir="ltr">
          <div className="return-bar neutral">
            {circuitIds.map((id, index) => (
              <i
                key={id}
                className="bolt"
                data-neutral={index === 0 ? 'true' : undefined}
                data-neutral-source={id}
              />
            ))}
          </div>
          <div className="return-bar protective">
            <i className="bolt" />
            <i className="bolt" />
            <i className="bolt" data-earth-start="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
