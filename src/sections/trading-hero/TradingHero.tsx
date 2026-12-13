import React, { useEffect, useState } from 'react';
import { ArrowRight, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { HologramStage } from '../../components/HologramStage';
import { CategoryPageModal } from '../../components/CategoryPageModal';
import { SparklesCore } from '../../components/ui/sparkles';
import { useBriefSession } from '../../context/BriefSessionContext';
import type { CategoryId } from '../../shared/types';
import { hindiBgm, type HindiBgmStatus } from '../../utils/hindiBgm';
import './style.css';

interface TradingHeroProps {
  onReplayIntro: () => void;
}

const SAMPLE_PROMPTS = [
  'Build a modern website for our freelancing business.',
  'Create an appointment booking portal for a neighborhood dental clinic.',
  'Launch an internal inventory tracker for our regional warehouse team.',
];

export function TradingHero({ onReplayIntro }: TradingHeroProps) {
  const {
    session,
    isAnalyzing,
    error,
    analyzeMessage,
    retryLastMessage,
    scrollToSection,
  } = useBriefSession();

  const [heroInput, setHeroInput] = useState(
    'Build a modern website for our freelancing business.'
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId | null>(null);
  const [bgmStatus, setBgmStatus] = useState<HindiBgmStatus>(() => hindiBgm.getStatus());

  useEffect(() => {
    return hindiBgm.subscribe(setBgmStatus);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!heroInput.trim()) return;
    const ok = await analyzeMessage(heroInput);
    if (ok) {
      scrollToSection('workspace');
    } else {
      scrollToSection('workspace');
    }
  };

  return (
    <div className="trading-hero-root" id="hero-stage">
      <section className="trading-section" aria-labelledby="hero-title">
        <div className="trading-hero">
          <img
            src="/src/assets/images/cosmic_nebula_backdrop_1797176689465.jpg"
            alt=""
            className="hero-bg-image"
            referrerPolicy="no-referrer"
            aria-hidden="true"
          />
          <div className="hero-shade" aria-hidden="true" />
          <SparklesCore
            id="hero-cosmic-sparkles"
            background="transparent"
            minSize={0.6}
            maxSize={1.9}
            particleDensity={80}
            particleColor="#F0D7A1"
            speed={1.8}
            className="hero-sparkles"
          />

          {/* Left Column: Core Proposition + Live Request Launcher */}
          <div className="hero-copy">
            <p className="text-sm font-medium tracking-wide text-[#F0D7A1] mb-3">
              From vague requests to crystal-clear project briefs.
            </p>

            <h1
              id="hero-title"
              className="font-display font-semibold text-4xl sm:text-5xl xl:text-[56px] leading-[1.08] tracking-tight text-[#F5F5FF] text-balance"
            >
              Turn ambiguous ideas into{' '}
              <span className="bg-gradient-to-r from-[#F0D7A1] via-[#D5A94D] to-[#4D8CFF] bg-clip-text text-transparent">
                actionable project briefs
              </span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-[#A5A9B8] leading-relaxed max-w-xl">
              Describe your project in plain English. buddy4BriefReady analyzes your request across
              eight weighted requirement categories, asks targeted follow-up questions, and produces
              an editable 16-section brief backed by real evidence.
            </p>

            {/* Quick-Launch Prompt Form */}
            <form
              onSubmit={handleSubmit}
              className="mt-7 w-full max-w-xl rounded-2xl bg-[#0B1020]/95 border border-[#F0D7A1]/20 p-3 shadow-xl"
            >
              <label htmlFor="hero-request-input" className="sr-only">
                Describe your project request
              </label>
              <textarea
                id="hero-request-input"
                rows={2}
                value={heroInput}
                onChange={(e) => setHeroInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (!isAnalyzing && heroInput.trim()) {
                      handleSubmit(e as unknown as React.FormEvent);
                    }
                  }
                }}
                placeholder="Describe your project idea naturally..."
                className="w-full resize-none bg-[#05060B]/80 border border-white/10 rounded-xl px-4 py-2.5 text-sm sm:text-base text-[#F5F5FF] leading-snug placeholder:text-[#A5A9B8]/70 focus:outline-none focus:border-[#D5A94D]"
              />

              {/* Sample prompt selectors + Primary CTA */}
              <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#A5A9B8]">
                  <span className="shrink-0">Try:</span>
                  {SAMPLE_PROMPTS.map((sample, idx) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setHeroInput(sample)}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[#F5F5FF]/85 hover:text-[#F0D7A1] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {idx === 0 ? 'Freelance agency site' : idx === 1 ? 'Dental clinic portal' : 'Warehouse inventory'}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#F0D7A1] to-[#D5A94D] text-[#05060B] hover:brightness-105 disabled:opacity-60 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{isAnalyzing ? 'Analyzing...' : 'Analyze Request'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>

            {error && (
              <div
                role="alert"
                className="mt-4 w-full max-w-xl rounded-xl bg-[#701D35]/40 border border-[#C73542]/60 px-4 py-3 flex items-center justify-between gap-4 text-sm text-[#F5F5FF]"
              >
                <span>{error.message}</span>
                {error.retryable && (
                  <button
                    type="button"
                    onClick={() => retryLastMessage()}
                    className="px-3 py-1.5 rounded-lg bg-[#C73542] text-white text-xs font-semibold shrink-0 hover:brightness-110"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-[#A5A9B8]">
              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex items-center gap-1.5 text-[#F0D7A1] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Replay Cosmic Intro</span>
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => hindiBgm.toggleMute()}
                className="inline-flex items-center gap-1.5 text-[#93C5FD] hover:text-[#F0D7A1] cursor-pointer"
              >
                {bgmStatus.isMuted ? (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {bgmStatus.isMuted ? 'Raag BGM Muted' : 'Raag Yaman BGM On'}
                </span>
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                Completeness: {Math.round(session.completeness * 100)}%
              </span>
              <span aria-hidden="true">·</span>
              <span>Team ZES MERAKI</span>
            </div>
          </div>

          {/* Right Column: Interactive All-Elements 3D Hologram Core */}
          <div className="hero-hologram-panel">
            <div className="absolute top-3.5 left-4 z-10 pointer-events-none">
              <p className="text-xs font-medium text-[#F0D7A1]">
                3D Requirements Hologram
              </p>
              <p className="text-[11px] text-[#A5A9B8] font-mono-tabular">
                {session.isReadyForBrief
                  ? 'Core Ready · Click Any Node or Page'
                  : `${Math.round(session.completeness * 100)}% Completeness · Click Any Element`}
              </p>
            </div>
            <HologramStage
              completeness={session.completeness}
              isAnalyzing={isAnalyzing}
              slots={session.slots}
              activeSlotId={selectedCategoryId ?? session.highestPrioritySlot}
              onSelectCategory={(catId) => setSelectedCategoryId(catId)}
              onSelectSection={(secId) => scrollToSection(secId)}
            />
          </div>
        </div>
      </section>

      <CategoryPageModal
        categoryId={selectedCategoryId}
        onClose={() => setSelectedCategoryId(null)}
      />
    </div>
  );
}

export default TradingHero;
