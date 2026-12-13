import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '../../shared/scoringEngine';
import { useBriefSession } from '../../context/BriefSessionContext';
import './style.css';

const STARTER_BLUEPRINTS = [
  'Build a modern website for our freelancing business',
  'Create a B2B SaaS analytics dashboard for teams',
  'Launch an e-commerce store for custom apparel',
];

const QUICK_FOLLOWUPS = [
  'We provide graphic design, video editing and social media management. Our target customers are startups and small businesses.',
  'Actually remove video editing.',
  'Deliverables: responsive marketing site, service portfolio pages, and a lead capture contact form. Budget is $4,000 and launch timeline is 5 weeks.',
];

export function DownloadPhantom() {
  const {
    session,
    health,
    isAnalyzing,
    isGeneratingBrief,
    error,
    pendingMessage,
    analyzeMessage,
    retryLastMessage,
    generateBriefNow,
    resetSession,
    scrollToSection,
  } = useBriefSession();

  const [draft, setDraft] = useState('');
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (error && pendingMessage && !draft) {
      setDraft(pendingMessage);
    }
  }, [error, pendingMessage, draft]);

  useEffect(() => {
    if (session.messages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [session.messages.length]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = draft.trim();
    if (!text || isAnalyzing) return;
    const ok = await analyzeMessage(text);
    if (ok) {
      setDraft('');
    }
  };

  const handleQuickDecision = async (choiceText: string) => {
    if (!choiceText.trim() || isAnalyzing) return;
    const ok = await analyzeMessage(choiceText);
    if (ok) {
      setDraft('');
    }
  };

  const handleGenerateBrief = async () => {
    const ok = await generateBriefNow();
    if (ok) {
      scrollToSection('brief-studio');
    }
  };

  const completenessPct = Math.round(session.completeness * 100);
  const minCorePct = Math.round(session.minCoreConfidence * 100);

  return (
    <div className="download-phantom-root" id="workspace">
      <section className="workspace-section" aria-label="Conversational AI brief workspace">
        <div className="workspace-shell">
          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#4D8CFF] mb-2">
                Conversational Requirements Analyst
              </p>
              <h2 className="font-display font-semibold text-3xl sm:text-5xl text-[#F5F5FF] tracking-tight">
                Live AI Brief Workspace
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#A5A9B8] max-w-2xl">
                Chat naturally with the analyst. Supply multiple requirements at once, refine or
                remove earlier items, and watch all eight weighted categories update in real time.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleGenerateBrief}
                disabled={isGeneratingBrief || session.messages.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#F0D7A1] to-[#D5A94D] text-[#05060B] hover:brightness-105 disabled:opacity-45 cursor-pointer"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isGeneratingBrief
                    ? 'Composing Brief...'
                    : session.brief
                      ? 'Refresh 16-Section Brief'
                      : 'Generate Brief Now'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => resetSession()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#0B1020] text-[#F5F5FF] border border-white/15 hover:border-[#D5A94D]/40 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>New Session</span>
              </button>
            </div>
          </div>

          {/* Main 2-Column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: ChatGPT-like Conversational Analyst Thread */}
            <div className="lg:col-span-7 rounded-2xl bg-[#0A112D]/74 border border-white/15 overflow-hidden flex flex-col min-h-[600px]">
              {/* Original Request & Context Header */}
              <div className="px-5 py-4 border-b border-white/10 bg-[#070C22]/75 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#A5A9B8]">Original Request</p>
                  <p className="text-sm font-medium text-[#F5F5FF] truncate max-w-md">
                    {session.originalRequest || 'Waiting for your initial project request...'}
                  </p>
                </div>

                {health && !health.aiConfigured && (
                  <span className="text-xs font-medium text-[#FDA4AF]">
                    AI key missing on server
                  </span>
                )}
              </div>

              {/* Conversation Thread */}
              <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[440px]">
                {session.messages.length === 0 && !isAnalyzing ? (
                  <div className="rounded-xl bg-[#05060B]/70 border border-white/10 p-6 space-y-4">
                    <div className="flex items-center gap-2.5 text-[#F0D7A1] font-medium text-sm">
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>Start with a natural project description or 1-click starter</span>
                    </div>
                    <p className="text-sm text-[#A5A9B8] leading-relaxed">
                      Tell me what you want to build, even if it’s rough or incomplete. I’ll extract
                      what’s clear across all eight categories and suggest quick 1-click decisions
                      to lock down your brief fast.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {STARTER_BLUEPRINTS.map((starter) => (
                        <button
                          key={starter}
                          type="button"
                          onClick={() => handleQuickDecision(starter)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#4D8CFF]/15 hover:bg-[#4D8CFF]/28 border border-[#4D8CFF]/35 text-[#F5F5FF] transition-colors cursor-pointer text-left"
                        >
                          {starter}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  session.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-[#D5A94D]/15 border border-[#D5A94D]/35 text-[#F5F5FF]'
                            : 'bg-[#05060B]/90 border border-white/10 text-[#F5F5FF]'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[#A5A9B8] mb-1.5">
                          <span>{msg.role === 'user' ? 'You' : 'buddy4BriefReady Analyst'}</span>
                          {msg.targetSlot && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#4D8CFF]">
                                Target: {session.slots[msg.targetSlot]?.label || msg.targetSlot}
                              </span>
                            </>
                          )}
                        </div>

                        <p className="whitespace-pre-wrap">{msg.content}</p>

                        {msg.analysisSnapshot &&
                          msg.analysisSnapshot.extractedRequirements.length > 0 && (
                            <div className="mt-3 pt-2.5 border-t border-white/10 text-xs text-[#A5A9B8]">
                              <span className="text-[#F0D7A1] font-medium">
                                Extracted:{' '}
                              </span>
                              <span>
                                {msg.analysisSnapshot.extractedRequirements.join(' · ')}
                              </span>
                            </div>
                          )}
                      </div>
                    </div>
                  ))
                )}

                {isAnalyzing && pendingMessage && (
                  <div className="flex flex-col items-end">
                    <div className="max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed bg-[#D5A94D]/15 border border-[#D5A94D]/35 text-[#F5F5FF]">
                      <div className="text-[11px] font-mono-tabular text-[#A5A9B8] mb-1">You</div>
                      <p className="whitespace-pre-wrap">{pendingMessage}</p>
                    </div>
                  </div>
                )}

                {isAnalyzing && (
                  <div className="rounded-xl bg-[#05060B]/80 border border-[#4D8CFF]/30 px-4 py-3 text-sm text-[#93C5FD]">
                    Fast-analyzing context, updating memory, and preparing next quick decision...
                  </div>
                )}

                <div ref={threadEndRef} />
              </div>

              {/* Explicit Error + Retry Banner (Preserves Original User Message) */}
              {error && (
                <div
                  role="alert"
                  className="mx-5 mb-3 rounded-xl bg-[#701D35]/45 border border-[#C73542] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 text-sm text-[#F5F5FF]">
                    <AlertTriangle className="w-4 h-4 text-[#FDA4AF] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-medium">{error.message}</p>
                      <p className="text-xs text-[#A5A9B8] font-mono-tabular mt-0.5">
                        Code: {error.code}
                      </p>
                    </div>
                  </div>
                  {error.retryable && (
                    <button
                      type="button"
                      onClick={() => retryLastMessage()}
                      disabled={isAnalyzing}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#C73542] text-white hover:brightness-110 shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Retry Analysis</span>
                    </button>
                  )}
                </div>
              )}

              {/* 1-Click Quick Decisions Bar (AI-suggested instant answers) */}
              {!isAnalyzing &&
                !session.isReadyForBrief &&
                session.lastQuestion?.quickChoices &&
                session.lastQuestion.quickChoices.length > 0 && (
                  <div
                    data-testid="ai-quick-decisions"
                    className="px-4 py-2.5 border-t border-[#4D8CFF]/20 bg-[#07102B]/85 flex flex-wrap items-center gap-2"
                  >
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#93C5FD]">
                      Quick Decide:
                    </span>
                    {session.lastQuestion.quickChoices.map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => handleQuickDecision(choice)}
                        className="px-3 py-1 rounded-lg text-xs font-medium bg-[#D5A94D]/14 hover:bg-[#D5A94D]/28 border border-[#D5A94D]/40 text-[#F0D7A1] transition-colors cursor-pointer text-left"
                      >
                        {choice}
                      </button>
                    ))}
                  </div>
                )}

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="p-4 border-t border-white/10 bg-[#05060B]/80 space-y-3"
              >
                <label htmlFor="workspace-message-input" className="sr-only">
                  Your project description or answer
                </label>
                <div className="flex gap-2.5 items-end">
                  <textarea
                    id="workspace-message-input"
                    rows={2}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={
                      session.lastQuestion?.text
                        ? `Answer: ${session.lastQuestion.text}`
                        : 'Describe your project request or paste requirements...'
                    }
                    className="flex-1 min-w-0 resize-none rounded-xl bg-[#0B1020] border border-white/15 px-4 py-3 text-sm text-[#F5F5FF] placeholder:text-[#A5A9B8]/70 focus:outline-none focus:border-[#D5A94D]"
                  />
                  <button
                    type="submit"
                    disabled={isAnalyzing || !draft.trim()}
                    aria-label="Send message to AI analyst"
                    className="h-11 px-5 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold bg-gradient-to-r from-[#F0D7A1] to-[#D5A94D] text-[#05060B] hover:brightness-105 disabled:opacity-45 shrink-0 cursor-pointer"
                  >
                    <span>Send</span>
                    <Send className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Quick conversational test chips */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#A5A9B8]">Quick inserts:</span>
                  {QUICK_FOLLOWUPS.map((txt, idx) => (
                    <button
                      key={txt}
                      type="button"
                      onClick={() => setDraft(txt)}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[#A5A9B8] hover:text-[#F0D7A1] transition-colors cursor-pointer"
                    >
                      {idx === 0
                        ? 'Add 3 services + 2 audiences'
                        : idx === 1
                          ? 'Remove video editing'
                          : 'Supply deliverables, $4k & 5 wks'}
                    </button>
                  ))}
                </div>
              </form>
            </div>

            {/* Right: Deterministic Readiness & Conversational Memory Panel */}
            <div className="lg:col-span-5 space-y-5">
              {/* Stop Condition & Readiness Card */}
              <div className="rounded-2xl bg-[#0A112D]/74 border border-white/10 p-5">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <h3 className="font-display font-semibold text-lg text-[#F5F5FF]">
                      Brief Readiness Gate
                    </h3>
                    <p className="text-xs text-[#A5A9B8]">
                      Stop triggers at C ≥ 85% and core min ≥ 60%
                    </p>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <div className="text-2xl font-bold text-[#F0D7A1]">{completenessPct}%</div>
                    <div className="text-[11px] text-[#A5A9B8]">Weighted C</div>
                  </div>
                </div>

                <div className="h-2 rounded-full bg-white/10 overflow-hidden mb-4">
                  <div
                    className="h-full bg-gradient-to-r from-[#C73542] via-[#4D8CFF] to-[#D5A94D] transition-all duration-500"
                    style={{ width: `${completenessPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs font-mono-tabular">
                  <div className="rounded-xl bg-[#05060B]/80 border border-white/10 p-3">
                    <div className="text-[#A5A9B8]">Core Min (G/S/D)</div>
                    <div className="mt-1 text-base font-semibold text-[#F5F5FF]">
                      {minCorePct}% / 60%
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#05060B]/80 border border-white/10 p-3">
                    <div className="text-[#A5A9B8]">Status</div>
                    <div className="mt-1 text-sm font-semibold flex items-center gap-1.5">
                      {session.isReadyForBrief ? (
                        <span className="text-[#F0D7A1] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Brief Ready
                        </span>
                      ) : (
                        <span className="text-[#93C5FD]">Clarifying</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Compact 8-Slot Live Breakdown */}
              <div className="rounded-2xl bg-[#0A112D]/74 border border-white/10 p-5">
                <h3 className="font-display font-semibold text-base text-[#F5F5FF] mb-3">
                  Eight-Category Memory State
                </h3>
                <div className="space-y-2.5">
                  {CATEGORY_DEFINITIONS.map((def) => {
                    const slot = session.slots[def.id];
                    const pct = Math.round(slot.confidence * 100);
                    return (
                      <div
                        key={def.id}
                        className="rounded-xl bg-[#05060B]/80 border border-white/10 px-3.5 py-2.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#F5F5FF]">
                            {slot.label}{' '}
                            <span className="text-[#A5A9B8] font-mono-tabular">
                              ({slot.weight.toFixed(2)})
                            </span>
                          </span>
                          <span className="font-mono-tabular text-[#F0D7A1]">
                            {slot.status} · {pct}%
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#A5A9B8] truncate">
                          {slot.value || slot.missingDetails[0] || 'To be confirmed'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Corrections & Memory Revisions */}
              {session.corrections.length > 0 && (
                <div className="rounded-2xl bg-[#0A112D]/74 border border-[#D5A94D]/30 p-4">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-[#F0D7A1] mb-2">
                    Conversational Memory Revisions
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#F5F5FF]/90">
                    {session.corrections.slice(-4).map((corr) => (
                      <li key={corr.id}>• {corr.description}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default DownloadPhantom;
