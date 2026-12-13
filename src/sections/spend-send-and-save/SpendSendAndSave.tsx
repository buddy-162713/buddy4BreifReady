import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useBriefSession } from '../../context/BriefSessionContext';
import './style.css';

const WORKFLOW_STAGES = [
  {
    step: '01',
    title: 'Natural Request Intake',
    description:
      'Start with messy notes, informal English, or a single sentence like "Build a modern website for our freelancing business."',
    detail: 'Zero rigid forms required — the AI parses intent, explicit facts, and implicit gaps immediately.',
    image: '/src/assets/images/cosmic_nebula_backdrop_1797176689465.jpg',
    targetSection: 'workspace',
    cta: 'Enter Request',
  },
  {
    step: '02',
    title: 'Contextual Clarification',
    description:
      'Answers one focused question at a time, preserves multi-item lists, and honors removals like "Actually remove video editing."',
    detail: 'Each turn ranks unresolved categories by weight × missing confidence × answerability.',
    image: '/src/assets/images/hologram_core_preview_1797176691912.jpg',
    targetSection: 'eight-slots',
    cta: 'Inspect 8 Slots',
  },
  {
    step: '03',
    title: 'Crystal-Clear 16-Section Brief',
    description:
      'Generates an executive, inline-editable project brief with verified decisions, risks, and "To be confirmed" transparency.',
    detail: 'Copy Markdown, save version snapshots, or export structured JSON for immediate execution.',
    image: '/src/assets/images/brief_blueprint_showcase_1797176691865.jpg',
    targetSection: 'brief-studio',
    cta: 'View Brief Studio',
  },
];

export function SpendSendAndSave() {
  const { scrollToSection } = useBriefSession();

  return (
    <div className="spend-send-and-save-root" id="workflow-pipeline">
      <section className="workflow-section" aria-label="Request to clarification to brief workflow">
        <div className="workflow-inner">
          <div className="text-center max-w-3xl mx-auto">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#4D8CFF] mb-3">
              Three-Stage Pipeline
            </p>
            <h2 className="font-display font-semibold text-3xl sm:text-5xl text-[#F5F5FF] tracking-tight text-balance">
              Describe. Clarify. BriefReady.
            </h2>
            <p className="mt-4 text-base text-[#A5A9B8]">
              From an unstructured idea to a stakeholder-ready project specification without losing
              context or inventing unconfirmed scope.
            </p>
          </div>

          <div className="cards-grid">
            {WORKFLOW_STAGES.map((stage) => (
              <article key={stage.step} className="workflow-card">
                <div className="relative h-48 overflow-hidden bg-[#05060B]">
                  <img
                    src={stage.image}
                    alt={stage.title}
                    className="w-full h-full object-cover opacity-80"
                    referrerPolicy="no-referrer"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#0B1020] via-[#0B1020]/30 to-transparent"
                    aria-hidden="true"
                  />
                  <span className="absolute top-4 left-4 text-xs font-mono-tabular text-[#F0D7A1] bg-[#05060B]/85 px-2.5 py-1 rounded-md border border-[#D5A94D]/30">
                    Stage {stage.step}
                  </span>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display font-semibold text-xl text-[#F5F5FF]">
                      {stage.title}
                    </h3>
                    <p className="mt-2.5 text-sm text-[#F5F5FF]/85 leading-relaxed">
                      {stage.description}
                    </p>
                    <p className="mt-3 text-xs text-[#A5A9B8] leading-relaxed">
                      {stage.detail}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => scrollToSection(stage.targetSection)}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#F0D7A1] hover:text-[#D5A94D] cursor-pointer"
                    >
                      <span>{stage.cta}</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default SpendSendAndSave;
