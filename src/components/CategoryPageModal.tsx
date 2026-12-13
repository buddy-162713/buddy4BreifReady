import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, FileText, Layers, Send, X } from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '../shared/scoringEngine';
import type { CategoryId } from '../shared/types';
import { useBriefSession } from '../context/BriefSessionContext';

interface CategoryPageModalProps {
  categoryId: CategoryId | null;
  onClose: () => void;
}

const CATEGORY_QUICK_DECISIONS: Record<CategoryId, string[]> = {
  goal: [
    'Attract high-value clients and showcase portfolio',
    'Automate lead capture and online bookings',
    'Launch MVP to validate product-market fit',
  ],
  audience: [
    'Startups and growing SMB founders',
    'Enterprise operations & product teams',
    'Direct-to-consumer mobile-first buyers',
  ],
  scope: [
    'Landing showcase, service pages, and lead form',
    'User auth, interactive dashboard, and analytics',
    'Catalog, checkout flow, and order management',
  ],
  deliverables: [
    'Responsive React web app + CMS + deployment',
    'UI/UX design system + full-stack production code',
    'Production web platform + REST API + documentation',
  ],
  constraints: [
    'Mobile-first performance, WCAG AA accessibility',
    'TypeScript + Tailwind CSS, fast SEO load times',
    'Strict data privacy and role-based access control',
  ],
  budget: [
    '$3,000–$5,000 fixed project budget',
    '$8,000–$15,000 phased milestone budget',
    'Lean MVP budget under $2,000',
  ],
  timeline: [
    '4–6 weeks to production launch',
    '2-week rapid MVP sprint + iterative polish',
    '8–10 weeks across discovery, build, and QA',
  ],
  success_metrics: [
    '25%+ qualified lead conversion within 60 days',
    'Sub-1.5s load time and 90+ Lighthouse score',
    '500+ active users in first 90 days post-launch',
  ],
};

export function CategoryPageModal({ categoryId, onClose }: CategoryPageModalProps) {
  const { session, isAnalyzing, analyzeMessage, scrollToSection } = useBriefSession();
  const [quickAnswer, setQuickAnswer] = useState('');

  if (!categoryId) return null;

  const slot = session.slots[categoryId];
  const def = CATEGORY_DEFINITIONS.find((d) => d.id === categoryId);
  if (!slot) return null;

  const confidencePct = Math.round(slot.confidence * 100);
  const statusStyles =
    slot.status === 'Confirmed'
      ? 'text-[#F0D7A1] border-[#D5A94D]/45 bg-[#D5A94D]/15'
      : slot.status === 'Unclear'
        ? 'text-[#93C5FD] border-[#4D8CFF]/45 bg-[#4D8CFF]/15'
        : 'text-[#FDA4AF] border-[#C73542]/45 bg-[#701D35]/25';

  const handleAnswerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAnswer.trim() || isAnalyzing) return;
    const prefix = `${slot.label}: ${quickAnswer.trim()}`;
    const ok = await analyzeMessage(prefix);
    if (ok) {
      setQuickAnswer('');
    }
  };

  const handleQuickPreset = async (preset: string) => {
    if (isAnalyzing) return;
    await analyzeMessage(`${slot.label}: ${preset}`);
  };

  const handleOpenSection = (sectionId: string) => {
    onClose();
    scrollToSection(sectionId);
  };

  return (
    <div
      data-testid="hologram-category-page"
      className="fixed inset-0 z-50 bg-[#050816]/80 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-page-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#0B1228] border border-[#D5A94D]/45 shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/10 flex items-start justify-between gap-4 bg-[#070C20]">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-tabular text-[#A5A9B8]">
              <span>Hologram Element Page</span>
              <span aria-hidden="true">·</span>
              <span>Weight {Math.round(slot.weight * 100)}%</span>
              <span aria-hidden="true">·</span>
              <span className={`px-2 py-0.5 rounded border font-sans font-medium ${statusStyles}`}>
                {slot.status}
              </span>
            </div>
            <h2
              id="category-page-title"
              className="mt-2 font-display font-semibold text-2xl sm:text-3xl text-[#F5F5FF]"
            >
              {slot.label}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#A5A9B8]">
              {def?.defaultMissingDetail}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${slot.label} detail page`}
            className="p-2 rounded-lg text-[#A5A9B8] hover:text-[#F5F5FF] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Deterministic Metrics Strip */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-tabular">
            <div className="rounded-xl bg-[#060B1A] border border-white/10 p-3">
              <div className="text-[#A5A9B8]">Confidence c_i</div>
              <div className="mt-1 text-lg font-bold text-[#F0D7A1]">{confidencePct}%</div>
            </div>
            <div className="rounded-xl bg-[#060B1A] border border-white/10 p-3">
              <div className="text-[#A5A9B8]">Self Rating (0.5)</div>
              <div className="mt-1 text-lg font-semibold text-[#F5F5FF]">
                {Math.round(slot.selfRating * 100)}%
              </div>
            </div>
            <div className="rounded-xl bg-[#060B1A] border border-white/10 p-3">
              <div className="text-[#A5A9B8]">Specificity (0.3)</div>
              <div className="mt-1 text-lg font-semibold text-[#F5F5FF]">
                {Math.round(slot.specificity * 100)}%
              </div>
            </div>
            <div className="rounded-xl bg-[#060B1A] border border-white/10 p-3">
              <div className="text-[#A5A9B8]">Consistency (0.2)</div>
              <div className="mt-1 text-lg font-semibold text-[#F5F5FF]">
                {Math.round(slot.consistency * 100)}%
              </div>
            </div>
          </div>

          {/* Extracted Value & Items */}
          <div className="rounded-xl bg-[#060B1A] border border-white/10 p-4 space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#D5A94D]">
              Captured Specification
            </h3>
            {slot.items.length > 0 ? (
              <ul className="space-y-1.5 text-sm text-[#F5F5FF]">
                {slot.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#D5A94D] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : slot.value ? (
              <p className="text-sm text-[#F5F5FF] leading-relaxed">{slot.value}</p>
            ) : (
              <p className="text-sm text-[#A5A9B8]">
                Not captured yet — {slot.missingDetails[0] || 'Clarify below to populate this slot.'}
              </p>
            )}

            {slot.supportingEvidence.length > 0 && (
              <div className="pt-2.5 mt-2.5 border-t border-white/10 space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#A5A9B8]">
                  Verbatim User Evidence
                </p>
                {slot.supportingEvidence.map((ev, idx) => (
                  <p key={`${ev.timestamp}-${idx}`} className="text-xs italic text-[#93C5FD]">
                    “{ev.quote}”
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Direct Inline Update Form + Quick Decisions */}
          <form onSubmit={handleAnswerSubmit} className="space-y-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#93C5FD] mb-1.5">
                1-Click Quick Decisions for {slot.label}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_QUICK_DECISIONS[slot.id].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => handleQuickPreset(preset)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#4D8CFF]/12 hover:bg-[#4D8CFF]/26 border border-[#4D8CFF]/35 text-[#F5F5FF] transition-colors disabled:opacity-45 cursor-pointer text-left"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <label htmlFor="category-page-input" className="block text-xs font-medium text-[#F0D7A1]">
              Or specify custom {slot.label.toLowerCase()} details
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="category-page-input"
                type="text"
                value={quickAnswer}
                onChange={(e) => setQuickAnswer(e.target.value)}
                placeholder={`Specify ${slot.label.toLowerCase()} requirements...`}
                className="flex-1 min-w-0 rounded-xl bg-[#060B1A] border border-white/15 px-4 py-2.5 text-sm text-[#F5F5FF] placeholder:text-[#A5A9B8]/70 focus:outline-none focus:border-[#D5A94D]"
              />
              <button
                type="submit"
                disabled={isAnalyzing || !quickAnswer.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#F0D7A1] to-[#D5A94D] text-[#05060B] hover:brightness-105 disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                <span>{isAnalyzing ? 'Updating...' : 'Update Slot'}</span>
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* Open Linked App Pages */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenSection('eight-slots')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-[#F5F5FF] border border-white/10 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#D5A94D]" aria-hidden="true" />
                <span>Open 8-Slot Matrix</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenSection('workspace')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-[#F5F5FF] border border-white/10 cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5 text-[#4D8CFF]" aria-hidden="true" />
                <span>Open Live AI Workspace</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenSection('brief-studio')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-[#F5F5FF] border border-white/10 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#F0D7A1]" aria-hidden="true" />
                <span>Open Brief Studio</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[#A5A9B8] hover:text-[#F5F5FF] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
