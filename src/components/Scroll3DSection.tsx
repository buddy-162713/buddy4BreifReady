import React, { useEffect, useRef } from 'react';
import { computeSection3DTransform } from '../utils/scroll3dMath';

interface Scroll3DSectionProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Applies smooth GPU-composited 3D perspective depth (rotateX, translateZ, scale, opacity)
 * directly to DOM transforms during scrolling without triggering React re-renders.
 */
export function Scroll3DSection({ children, className = '' }: Scroll3DSectionProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let rafId = 0;
    let scheduled = false;

    const update = () => {
      scheduled = false;
      const rect = outer.getBoundingClientRect();
      const t = computeSection3DTransform(
        rect.top,
        rect.height,
        window.innerHeight,
        false
      );
      inner.style.transform = `translate3d(0px, ${t.translateYpx}px, ${t.translateZpx}px) rotateX(${t.rotateXDeg}deg) scale(${t.scale})`;
      inner.style.opacity = String(t.opacity);
    };

    const scheduleUpdate = () => {
      if (scheduled) return;
      scheduled = true;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return (
    <div
      ref={outerRef}
      className={className}
      style={{ perspective: '1400px', transformStyle: 'preserve-3d' }}
    >
      <div
        ref={innerRef}
        style={{
          transformOrigin: 'center center',
          willChange: 'transform, opacity',
          transition: 'transform 120ms cubic-bezier(0.16, 1, 0.3, 1), opacity 140ms ease-out',
        }}
      >
        {children}
      </div>
    </div>
  );
}
