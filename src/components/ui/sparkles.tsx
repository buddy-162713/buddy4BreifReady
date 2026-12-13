'use client';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import Particles, { ParticlesProvider } from '@tsparticles/react';
import type { Container, Engine, ISourceOptions } from '@tsparticles/engine';
import { loadSlim } from '@tsparticles/slim';
import { motion, useAnimation } from 'framer-motion';

type ParticlesProps = {
  id?: string;
  className?: string;
  background?: string;
  particleSize?: number;
  minSize?: number;
  maxSize?: number;
  speed?: number;
  particleColor?: string;
  particleDensity?: number;
};

const initSlimParticles = async (engine: Engine): Promise<void> => {
  await loadSlim(engine);
};

export const SparklesCore = (props: ParticlesProps) => {
  const {
    id,
    className,
    background,
    minSize,
    maxSize,
    speed,
    particleColor,
    particleDensity,
  } = props;

  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const controls = useAnimation();
  const generatedId = useId().replace(/:/g, '_');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileMq = window.matchMedia('(max-width: 767px)');
    const sync = () => {
      setReducedMotion(motionMq.matches);
      setIsMobile(mobileMq.matches);
    };
    sync();
    motionMq.addEventListener('change', sync);
    mobileMq.addEventListener('change', sync);
    return () => {
      motionMq.removeEventListener('change', sync);
      mobileMq.removeEventListener('change', sync);
    };
  }, []);

  const particlesLoaded = useCallback(
    async (container?: Container) => {
      if (container) {
        await controls.start({
          opacity: 1,
          transition: {
            duration: reducedMotion ? 0.01 : 0.85,
          },
        });
      }
    },
    [controls, reducedMotion]
  );

  const baseDensity = particleDensity ?? 100;
  const effectiveDensity = reducedMotion
    ? Math.min(28, baseDensity)
    : isMobile
      ? Math.round(baseDensity * 0.55)
      : baseDensity;

  const options = useMemo<ISourceOptions>(
    () => ({
      background: {
        color: {
          value: background || 'transparent',
        },
      },
      fullScreen: {
        enable: false,
        zIndex: 1,
      },
      fpsLimit: isMobile ? 45 : 60,
      interactivity: {
        events: {
          onClick: {
            enable: !reducedMotion,
            mode: 'push',
          },
          onHover: {
            enable: false,
            mode: 'repulse',
          },
          resize: {
            enable: true,
          },
        },
        modes: {
          push: {
            quantity: 3,
          },
          repulse: {
            distance: 180,
            duration: 0.4,
          },
        },
      },
      particles: {
        bounce: {
          horizontal: { value: 1 },
          vertical: { value: 1 },
        },
        collisions: {
          enable: false,
        },
        color: {
          value: particleColor || '#F0D7A1',
        },
        move: {
          angle: { offset: 0, value: 90 },
          direction: 'none',
          enable: !reducedMotion,
          outModes: {
            default: 'out',
          },
          random: false,
          speed: {
            min: 0.1,
            max: speed ? Math.min(1.5, speed * 0.25) : 0.8,
          },
          straight: false,
        },
        number: {
          density: {
            enable: true,
            width: 400,
            height: 400,
          },
          value: effectiveDensity,
        },
        opacity: {
          value: {
            min: 0.15,
            max: 0.95,
          },
          animation: {
            enable: !reducedMotion,
            speed: speed || 2.5,
            sync: false,
            mode: 'auto',
            startValue: 'random',
          },
        },
        shape: {
          type: 'circle',
        },
        size: {
          value: {
            min: minSize || 0.8,
            max: maxSize || 2.4,
          },
        },
      },
      detectRetina: !isMobile,
    }),
    [background, effectiveDensity, isMobile, maxSize, minSize, particleColor, reducedMotion, speed]
  );

  return (
    <motion.div
      animate={controls}
      initial={{ opacity: reducedMotion ? 1 : 0 }}
      className={className}
    >
      <ParticlesProvider init={initSlimParticles}>
        <Particles
          id={id || `sparkles_${generatedId}`}
          className="h-full w-full"
          particlesLoaded={particlesLoaded}
          options={options}
        />
      </ParticlesProvider>
    </motion.div>
  );
};

export default SparklesCore;
