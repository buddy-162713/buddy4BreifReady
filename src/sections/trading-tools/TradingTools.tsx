import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '../../shared/scoringEngine';
import { useBriefSession } from '../../context/BriefSessionContext';
import './style.css';

export function TradingTools() {
  const { session, scrollToSection } = useBriefSession();
  const [viewMode, setViewMode] = useState<'carousel' | 'matrix'>('carousel');
  const [slideIndex, setSlideIndex] = useState(0);
  const [visibleCols, setVisibleCols] = useState(3);

  useEffect(() => {
    const syncCols = () => {
      const w = window.innerWidth;
      const next = w <= 767 ? 1 : w <= 1120 ? 2 : 3;
      setVisibleCols(next);
    };
    syncCols();
    window.addEventListener('resize', syncCols);
    return () => window.removeEventListener('resize', syncCols);
  }, []);

  const orderedSlots = useMemo(
    () => CATEGORY_DEFINITIONS.map((def) => session.slots[def.id]),
    [session.slots]
  );

  const maxSlide = Math.max(0, orderedSlots.length - visibleCols);

  useEffect(() => {
    setSlideIndex((prev) => Math.min(prev, maxSlide));
  }, [maxSlide]);

  const statusTone = (status: string) => {
    if (status === 'Confirmed') {
      return 'text-[#F0D7A1] border-[#D5A94D]/40 bg-[#D5A94D]/10';
    }
    if (status === 'Unclear') {
      return 'text-[#93C5FD] border-[#4D8CFF]/40 bg-[#4D8CFF]/10';
    }
    return 'text-[#FDA4AF] border-[#C73542]/40 bg-[#701D35]/20';
  };

  return (
    <div className="trading-tools-root" id="eight-slots">
      <section className="tools-section" aria-label="Eight-category intelligence dashboard">
        <div className="intro">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#D5A94D] mb-3">
            Deterministic Eight-Category Engine
          </p>
          <h2 className="font-display font-semibold text-3xl sm:text-5xl text-[#F5F5FF] tracking-tight text-balance">
            Eight weighted slots, scored in real time
          </h2>
          <p className="mt-4 text-base text-[#A5A9B8] max-w-2xl mx-auto">
            Every message updates slot confidence via{' '}
            <span className="font-mono-tabular text-[#F0D7A1]">
              c_i = 0.5·self + 0.3·specificity + 0.2·consistency
            </span>{' '}
            and stops only when overall completeness{' '}
            <span className="font-mono-tabular text-[#F0D7A1]">C ≥ 85%</span> and core slots reach{' '}
            <span className="font-mono-tabular text-[#F0D7A1]">≥ 60%</span>.
          </p>
        </div>

        <div className="carousel-shell">
          {/* Summary Strip + Controls */}
          <div className="toolbar">
            <div className="flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#09102A]/80 border border-white/15">
                <Layers className="w-4 h-4 text-[#D5A94D]" aria-hidden="true" />
                <span className="text-sm font-medium text-[#F5F5FF]">
                  Overall Completeness:
                </span>
                <span className="text-base font-semibold font-mono-tabular text-[#F0D7A1]">
                  {Math.round(session.completeness * 100)}%
                </span>
              </div>

              <div className="text-xs sm:text-sm text-[#A5A9B8] font-mono-tabular">
                Min Core (Goal / Scope / Deliverables):{' '}
                <span className="text-[#F5F5FF] font-semibold">
                  {Math.round(session.minCoreConfidence * 100)}%
                </span>
                <span aria-hidden="true" className="mx-2">·</span>
                <span>
                  {session.isReadyForBrief ? 'Stop condition met' : 'Gathering evidence'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* View Switcher */}
              <div className="flex items-center p-1 rounded-xl bg-[#09102A]/80 border border-white/15">
                <button
                  type="button"
                  onClick={() => setViewMode('carousel')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    viewMode === 'carousel'
                      ? 'bg-[#D5A94D] text-[#05060B]'
                      : 'text-[#A5A9B8] hover:text-[#F5F5FF]'
                  }`}
                >
                  Carousel
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('matrix')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    viewMode === 'matrix'
                      ? 'bg-[#D5A94D] text-[#05060B]'
                      : 'text-[#A5A9B8] hover:text-[#F5F5FF]'
                  }`}
                >
                  All 8 Grid
                </button>
              </div>

              {viewMode === 'carousel' && (
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#09102A]/80 border border-white/15">
                  <button
                    type="button"
                    aria-label="Previous category slide"
                    disabled={slideIndex === 0}
                    onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                    className="w-8 h-8 rounded-lg grid place-items-center text-[#F5F5FF] hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next category slide"
                    disabled={slideIndex >= maxSlide}
                    onClick={() => setSlideIndex((i) => Math.min(maxSlide, i + 1))}
                    className="w-8 h-8 rounded-lg grid place-items-center text-[#F5F5FF] hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Cards Carousel or Full 8 Matrix */}
          {viewMode === 'carousel' ? (
            <div className="track-window">
              <ul
                className="track-list"
                style={{
                  transform: `translateX(calc(-${slideIndex} * ((100% + 24px) / ${visibleCols})))`,
                }}
              >
                {orderedSlots.map((slot, idx) => (
                  <li key={slot.id} className="slot-slide">
                    <div className="h-full rounded-2xl bg-[#09102A]/75 border border-white/15 p-6 flex flex-col justify-between min-h-[340px]">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#A5A9B8] font-mono-tabular">
                          <span>
                            0{idx + 1} · Weight {Math.round(slot.weight * 100)}%
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-md border font-sans font-medium ${statusTone(slot.status)}`}>
                            {slot.status}
                          </span>
                        </div>

                        <h3 className="mt-3 font-display font-semibold text-2xl text-[#F5F5FF]">
                          {slot.label}
                        </h3>

                        <div className="mt-3 text-sm text-[#F5F5FF]/90 leading-relaxed min-h-[64px]">
                          {slot.items.length > 0 ? (
                            <ul className="space-y-1">
                              {slot.items.map((item) => (
                                <li key={item} className="flex items-start gap-2">
                                  <span className="text-[#D5A94D] mt-1">•</span>
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          ) : slot.value ? (
                            <p>{slot.value}</p>
                          ) : (
                            <p className="text-[#A5A9B8]">
                              Missing — {slot.missingDetails[0] || 'Awaiting user input'}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-6 pt-4 border-t border-white/10">
                        <div className="flex items-center justify-between text-xs font-mono-tabular text-[#A5A9B8] mb-2">
                          <span>Confidence c_i</span>
                          <span className="text-[#F0D7A1] font-semibold">
                            {Math.round(slot.confidence * 100)}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.round(slot.confidence * 100)}%`,
                              background:
                                slot.status === 'Confirmed'
                                  ? '#D5A94D'
                                  : slot.status === 'Unclear'
                                    ? '#4D8CFF'
                                    : '#701D35',
                            }}
                          />
                        </div>

                        {slot.supportingEvidence[0] && (
                          <p className="mt-3 text-xs text-[#A5A9B8] line-clamp-2 italic">
                            Evidence: “{slot.supportingEvidence[slot.supportingEvidence.length - 1].quote}”
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {orderedSlots.map((slot, idx) => (
                <div
                  key={slot.id}
                  className="rounded-2xl bg-[#09102A]/75 border border-white/15 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono-tabular text-[#A5A9B8]">
                      <span>0{idx + 1} · {slot.weight.toFixed(2)}</span>
                      <span className={`px-2 py-0.5 rounded border font-sans font-medium ${statusTone(slot.status)}`}>
                        {slot.status}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display font-semibold text-lg text-[#F5F5FF]">
                      {slot.label}
                    </h3>
                    <p className="mt-2 text-xs text-[#A5A9B8] leading-relaxed">
                      {slot.value || slot.missingDetails[0] || 'To be confirmed'}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono-tabular">
                    <span className="text-[#A5A9B8]">Priority: {slot.priority.toFixed(3)}</span>
                    <span className="text-[#F0D7A1] font-semibold">
                      {Math.round(slot.confidence * 100)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => scrollToSection('workspace')}
              className="px-5 py-2.5 rounded-full text-sm font-medium bg-[#05060B] border border-[#D5A94D]/40 text-[#F0D7A1] hover:bg-[#D5A94D] hover:text-[#05060B] transition-colors cursor-pointer"
            >
              Clarify Missing Categories in Workspace
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export default TradingTools;
