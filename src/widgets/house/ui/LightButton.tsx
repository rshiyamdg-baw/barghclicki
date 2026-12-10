'use client';
import { useEffect, useRef } from 'react';
import { useExperience } from '@/entities/experience/model/provider';

export function LightButton({
  label,
  ariaLabel,
  on,
  toggle,
  primary = false,
}: {
  label: string;
  ariaLabel?: string;
  on: boolean;
  toggle: () => void;
  primary?: boolean;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const previous = useRef(on);
  const still = useExperience((s) => s.reducedMotion || s.motionPaused);
  useEffect(() => {
    if (previous.current === on) return;
    previous.current = on;
    if (still) return;
    const animations = Array.from(button.current?.querySelectorAll('.control-sparks i') ?? []).map(
      (mote, index) => {
        const angle = (index * Math.PI) / 3;
        return mote.animate(
          [
            { opacity: 0, transform: 'translate(0,0) scale(.5)' },
            { opacity: 0.65, offset: 0.15 },
            {
              opacity: 0,
              transform: `translate(${Math.cos(angle) * 23}px,${Math.sin(angle) * 18}px) scale(.2)`,
            },
          ],
          { duration: 650, delay: index * 18, easing: 'cubic-bezier(.16,1,.3,1)' },
        );
      },
    );
    return () =>
      animations.forEach((animation) => {
        animation.cancel();
      });
  }, [on, still]);
  return (
    <button
      ref={button}
      className={`physical-control light-control${primary ? ' primary-light' : ''}`}
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={ariaLabel ?? label}
      onClick={toggle}
    >
      <span>{label}</span>
      <i />
      <span className="control-sparks" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <i key={index} />
        ))}
      </span>
    </button>
  );
}
