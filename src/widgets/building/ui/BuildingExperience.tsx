'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useExperience, useExperienceApi } from '@/entities/experience/model/provider';
import { circuitIds, circuitLabels, type CircuitId } from '@/shared/config/circuits';
import type { Locale } from '@/shared/config/locale';

function LightIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M9 17h6M10 20h4M8 14a6 6 0 1 1 8 0l-1 3H9zM12 1v2M3 5l2 2M21 5l-2 2" />
    </svg>
  );
}

export function LightControl({ id }: { id: CircuitId }) {
  const on = useExperience((s) => s.circuits[id]);
  const toggle = useExperience((s) => s.toggleCircuit);
  const locale = useExperience((s) => s.locale);
  const label = circuitLabels[locale][circuitIds.indexOf(id)];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-controls={id}
      aria-label={`${locale === 'fa' ? 'روشنایی' : 'Lighting:'} ${label}`}
      className="room-light-control"
      onClick={() => toggle(id)}
    >
      <LightIcon />
      <span className="presence-lens" aria-hidden="true" />
    </button>
  );
}

export function ArchitecturalRoom({
  id,
  className = '',
  localControl = true,
  children,
}: {
  id: CircuitId;
  className?: string;
  localControl?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const store = useExperienceApi();
  const on = useExperience((s) => s.circuits[id]);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) store.getState().detectPresence(id);
      },
      { rootMargin: '-12% 0px -18% 0px', threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [id, store]);
  return (
    <section
      ref={ref}
      id={id}
      className={`architectural-room ${className}`}
      data-lit={on}
      data-still={still}
      aria-labelledby={`${id}-title`}
    >
      <div className="ceiling-reveal" aria-hidden="true" />
      {localControl && (
        <div className="room-control-position">
          <LightControl id={id} />
        </div>
      )}
      {children}
    </section>
  );
}

// Supply a short, silent owner-approved film here once produced. No missing-media request is made.
const entranceFilm = '';

export function BuildingEntrance({ locale }: { locale: Locale }) {
  const fa = locale === 'fa';
  const [open, setOpen] = useState(false);
  const [filmVisible, setFilmVisible] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const circuits = useExperience((s) => s.circuits);
  const toggle = useExperience((s) => s.toggleCircuit);
  const setPower = useExperience((s) => s.setBuildingPower);
  const still = useExperience((s) => s.motionPaused || s.reducedMotion);
  const powered = Object.values(circuits).some(Boolean);
  const enabled = Object.values(circuits).filter(Boolean).length;

  useEffect(() => {
    if (!entranceFilm || still) {
      setFilmVisible(false);
      return;
    }
    setFilmVisible(true);
    const timer = window.setTimeout(() => setFilmVisible(false), 12000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [still]);
  useEffect(() => {
    const element = video.current;
    if (!filmVisible || !element) return;
    let cancelled = false;
    element.play().catch(() => {
      if (!cancelled) setFilmVisible(false);
    });
    return () => {
      cancelled = true;
      element.pause();
    };
  }, [filmVisible]);

  return (
    <section
      id="idea"
      className="building-entrance"
      aria-labelledby="hero-title"
      data-lit={powered}
      data-still={still}
      data-cabinet-open={open}
    >
      <div className="entrance-image" aria-hidden="true">
        <Image src="/previews/entrance.webp" alt="" fill priority sizes="100vw" />
      </div>
      <div className="arrival-shade" aria-hidden="true" />
      <div className="entrance-copy">
        <p className="architectural-eyebrow">
          {fa ? 'برق ساختمان · هوشمندسازی' : 'ELECTRICAL ENGINEERING · INTELLIGENT SPACES'}
        </p>
        <h1 id="hero-title">
          {fa ? (
            <>
              پیدا نیست.
              <br />
              <em>احساس می‌شود.</em>
            </>
          ) : (
            <>
              Unseen.
              <br />
              <em>Unmistakable.</em>
            </>
          )}
        </h1>
        <p className="entrance-description">
          {fa
            ? 'زیرساخت دقیق. فضایی که به حضور شما پاسخ می‌دهد.'
            : 'Precision behind the walls. A space that responds to you.'}
        </p>
        <a className="entrance-link" href="#work">
          {fa ? 'وارد شوید' : 'Step inside'} <span aria-hidden="true">↓</span>
        </a>
      </div>

      <div className="cabinet-installation">
        <div className="cabinet-topline">
          <span>{fa ? 'کنترل فضا' : 'SPACE CONTROL'}</span>
          <button
            type="button"
            className="building-master"
            role="switch"
            aria-checked={powered}
            aria-label={fa ? 'روشنایی کل ساختمان' : 'Building lighting'}
            onClick={() => setPower(!powered)}
          >
            <LightIcon />
            <span className="master-slider" aria-hidden="true" />
          </button>
        </div>
        <div className="flush-cabinet" data-open={open}>
          <div className="cabinet-interior" id="cabinet-interior" inert={!open}>
            <div className="cabinet-inner-top">
              <span>{fa ? 'روشنایی فضاها' : 'ROOM LIGHTING'}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={fa ? 'بستن تابلو' : 'Close cabinet'}
              >
                ×
              </button>
            </div>
            <div className="din-rail" aria-hidden="true" />
            <div className="precision-breakers">
              {circuitIds.map((id, index) => (
                <div key={id} className="breaker-module" data-on={circuits[id]}>
                  <button
                    type="button"
                    className="precision-breaker"
                    role="switch"
                    aria-checked={circuits[id]}
                    aria-label={circuitLabels[locale][index]}
                    aria-controls={`preview-${id} ${id}`}
                    onClick={() => toggle(id)}
                  >
                    <span className="terminal-screw" aria-hidden="true" />
                    <span className="breaker-indicator" aria-hidden="true" />
                    <span className="breaker-lever" aria-hidden="true">
                      <i />
                      <b>Ⅰ</b>
                      <b>○</b>
                    </span>
                    <span className="terminal-screw" aria-hidden="true" />
                  </button>
                  <span className="breaker-name">{circuitLabels[locale][index]}</span>
                </div>
              ))}
            </div>
            <div className="cabinet-seal" aria-hidden="true">
              <span />
              <i />
              <span />
            </div>
          </div>
          <button
            type="button"
            className="cabinet-door"
            aria-expanded={open}
            aria-controls="cabinet-interior"
            aria-label={fa ? 'باز کردن تابلو برق' : 'Open electrical cabinet'}
            onClick={() => setOpen(!open)}
            tabIndex={open ? -1 : 0}
          >
            <span className="door-logo">
              {fa ? 'برق کلیک' : 'BARGHCLICK'}
              <i>.</i>
            </span>
            <span className="door-handle" aria-hidden="true" />
            <span className="door-caption">{fa ? 'برای باز کردن لمس کنید' : 'TOUCH TO OPEN'}</span>
          </button>
        </div>
        <fieldset
          className="room-maquette"
          aria-label={fa ? 'پیش‌نمایش زندهٔ روشنایی فضاها' : 'Live room lighting preview'}
        >
          {circuitIds.map((id, index) => (
            <div key={id} id={`preview-${id}`} className="maquette-room" data-lit={circuits[id]}>
              <div className="maquette-space" aria-hidden="true">
                <i className="maquette-cove" />
                <i className="maquette-object" />
              </div>
              <a href={`#${id}`}>{circuitLabels[locale][index]}</a>
            </div>
          ))}
        </fieldset>
        <span className="cabinet-readout" aria-live="polite">
          {fa
            ? `${new Intl.NumberFormat('fa').format(enabled)} فضای روشن`
            : `${enabled} spaces illuminated`}
        </span>
      </div>
      <div className="entrance-bottom">
        <span>
          {fa
            ? 'طراحی و اجرای برق · از خانه تا برج'
            : 'DESIGN & INSTALLATION · HOMES TO HIGH-RISES'}
        </span>
        <span>{fa ? 'تصویر مفهومی فضا' : 'ARCHITECTURAL CONCEPT'}</span>
      </div>
      {filmVisible && entranceFilm && (
        <div className="entrance-film">
          <video
            ref={video}
            src={entranceFilm}
            muted
            playsInline
            onEnded={() => setFilmVisible(false)}
            onError={() => setFilmVisible(false)}
            tabIndex={-1}
          />
          <button type="button" onClick={() => setFilmVisible(false)}>
            {fa ? 'ورود به فضا' : 'Enter the space'} ↓
          </button>
        </div>
      )}
    </section>
  );
}
