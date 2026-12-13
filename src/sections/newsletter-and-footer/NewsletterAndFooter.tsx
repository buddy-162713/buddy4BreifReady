import React, { useState } from 'react';
import { Activity, ArrowRight, RotateCcw, X } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { useBriefSession } from '../../context/BriefSessionContext';
import './style.css';

interface NewsletterAndFooterProps {
  onReplayIntro: () => void;
}

export function NewsletterAndFooter({ onReplayIntro }: NewsletterAndFooterProps) {
  const { health, refreshHealth, analyzeMessage, scrollToSection } = useBriefSession();
  const [quickPrompt, setQuickPrompt] = useState('');
  const [diagOpen, setDiagOpen] = useState(false);

  const handleQuickLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    await analyzeMessage(quickPrompt);
    setQuickPrompt('');
    scrollToSection('workspace');
  };

  const openDiagnostics = async () => {
    setDiagOpen(true);
    await refreshHealth(true);
  };

  return (
    <div className="newsletter-and-footer-root" id="footer-team">
      <footer className="b4br-footer-wrap" aria-label="buddy4BriefReady and ZES MERAKI footer">
        <div className="footer-card">
          {/* Top Row: Brand + Quick Brief Launcher */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-white/10">
            <div className="lg:col-span-5 flex flex-col justify-between">
              <div>
                <BrandLogo variant="full" size="md" />
                <p className="mt-4 text-sm text-[#A5A9B8] max-w-sm leading-relaxed">
                  From vague requests to crystal-clear project briefs. Built with genuine
                  conversational AI and deterministic eight-category verification.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F0D7A1] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Replay Cosmic Intro</span>
                </button>
                <span aria-hidden="true" className="text-[#A5A9B8]">·</span>
                <button
                  type="button"
                  onClick={openDiagnostics}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A5A9B8] hover:text-[#F5F5FF] cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Service Diagnostics</span>
                </button>
              </div>
            </div>

            <form
              onSubmit={handleQuickLaunch}
              className="lg:col-span-7 rounded-2xl bg-[#05060B] border border-white/10 p-6 flex flex-col justify-between gap-4"
            >
              <label htmlFor="footer-brief-input" className="text-xs font-mono uppercase tracking-wider text-[#D5A94D]">
                Start Another Project Brief
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="footer-brief-input"
                  type="text"
                  value={quickPrompt}
                  onChange={(e) => setQuickPrompt(e.target.value)}
                  placeholder="Describe your next project idea..."
                  className="flex-1 min-w-0 bg-transparent border-b border-white/20 pb-2 text-lg sm:text-xl text-[#F5F5FF] placeholder:text-[#A5A9B8]/60 focus:outline-none focus:border-[#D5A94D]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#D5A94D] text-[#05060B] hover:brightness-105 shrink-0 cursor-pointer"
                >
                  <span>Analyze</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>

          {/* Middle Columns: Platform + Official ZES MERAKI Team */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 py-10">
            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#A5A9B8] mb-4">
                Platform
              </h3>
              <ul className="space-y-2.5 text-sm text-[#F5F5FF]/90">
                <li>
                  <button type="button" onClick={() => scrollToSection('hero-stage')} className="hover:text-[#F0D7A1] cursor-pointer">
                    Cosmic 3D Hero
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollToSection('eight-slots')} className="hover:text-[#F0D7A1] cursor-pointer">
                    Eight-Slot Intelligence
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollToSection('workspace')} className="hover:text-[#F0D7A1] cursor-pointer">
                    Conversational Workspace
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollToSection('brief-studio')} className="hover:text-[#F0D7A1] cursor-pointer">
                    16-Section Brief Studio
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#A5A9B8] mb-4">
                Scoring Architecture
              </h3>
              <ul className="space-y-2.5 text-sm text-[#A5A9B8]">
                <li>Goal (0.20) · Scope (0.20)</li>
                <li>Audience (0.15) · Deliverables (0.15)</li>
                <li>Constraints (0.10) · Budget (0.08)</li>
                <li>Timeline (0.07) · Metrics (0.05)</li>
              </ul>
            </div>

            <div className="sm:col-span-2 rounded-2xl bg-[#05060B]/85 border border-[#D5A94D]/25 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display font-semibold text-base text-[#F0D7A1]">
                  Official Team — ZES MERAKI
                </h3>
                <span className="text-xs font-mono-tabular text-[#A5A9B8]">2 Members</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl bg-[#0B1020] border border-white/10 p-3.5">
                  <p className="font-semibold text-[#F5F5FF]">1. L Layana</p>
                  <p className="text-xs text-[#D5A94D] mt-0.5">Team Lead</p>
                </div>
                <div className="rounded-xl bg-[#0B1020] border border-white/10 p-3.5">
                  <p className="font-semibold text-[#F5F5FF]">2. Bharath Kumar S M</p>
                  <p className="text-xs text-[#4D8CFF] mt-0.5">Team Member</p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Legal */}
          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A5A9B8]">
            <span>© {new Date().getFullYear()} buddy4BriefReady · ZES MERAKI</span>
            <span>From vague requests to crystal-clear project briefs.</span>
          </div>
        </div>
      </footer>

      {/* Safe /api/health Diagnostics Dialog */}
      {diagOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="health-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0B1020] border border-[#D5A94D]/35 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 id="health-dialog-title" className="font-display font-semibold text-lg text-[#F5F5FF]">
                Service Health Diagnostics
              </h3>
              <button
                type="button"
                aria-label="Close diagnostics"
                onClick={() => setDiagOpen(false)}
                className="p-1.5 rounded-lg text-[#A5A9B8] hover:text-[#F5F5FF] hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {health ? (
              <dl className="space-y-2.5 text-sm font-mono-tabular">
                <div className="flex justify-between">
                  <dt className="text-[#A5A9B8]">Backend</dt>
                  <dd className="text-[#F0D7A1]">{health.status}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#A5A9B8]">AI Configured</dt>
                  <dd className="text-[#F5F5FF]">{health.aiConfigured ? 'Yes' : 'No'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#A5A9B8]">Provider Availability</dt>
                  <dd className="text-[#F5F5FF]">{health.providerAvailable ? 'Available' : 'Unavailable'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#A5A9B8]">Provider Status</dt>
                  <dd className="text-[#A5A9B8]">{health.providerStatus}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#A5A9B8]">Model</dt>
                  <dd className="text-[#F5F5FF]">{health.model}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#A5A9B8]">Version</dt>
                  <dd className="text-[#F5F5FF]">{health.version}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#A5A9B8]">Persisted Sessions</dt>
                  <dd className="text-[#F5F5FF]">{health.activeSessions}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-[#A5A9B8]">Checking /api/health...</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NewsletterAndFooter;
