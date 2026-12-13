import React from 'react';
import { Calculator, FileCheck2, Lock, UserCheck } from 'lucide-react';
import './style.css';

const PILLARS = [
  {
    title: 'Evidence-Based Extraction',
    icon: FileCheck2,
    accent: '#D5A94D',
    summary:
      'Every confirmed slot stores a verbatim quote from your conversation. Assumptions and unverified guesses are never marked Confirmed.',
    metric: 'Zero hallucinated specs',
  },
  {
    title: 'Deterministic Math Engine',
    icon: Calculator,
    accent: '#4D8CFF',
    summary:
      'Confidence, weighted completeness, question priority, and stop conditions run strictly in deterministic backend code—never fabricated by an LLM.',
    metric: 'c_i = 0.5·s + 0.3·p + 0.2·c',
  },
  {
    title: 'Server-Side AI Security',
    icon: Lock,
    accent: '#7453C6',
    summary:
      'All Gemini requests run through validated Express API endpoints with bounded retries, timeouts, and zero API credentials exposed to the browser.',
    metric: 'Strict key isolation',
  },
  {
    title: 'Human Oversight & Review',
    icon: UserCheck,
    accent: '#C73542',
    summary:
      'Contradictions, requirement removals, and low-confidence slots trigger automatic review flags and populate an actionable Human Review Checklist.',
    metric: '16-section audit trail',
  },
];

export function SecurityAndSelfCustody() {
  return (
    <div className="security-and-self-custody-root" id="security-integrity">
      <section className="security-section" aria-label="Privacy, evidence, security and human oversight">
        <div className="security-inner">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#D5A94D] mb-3">
                Trust & Deterministic Integrity
              </p>
              <h2 className="font-display font-semibold text-3xl sm:text-5xl text-[#F5F5FF] tracking-tight text-balance max-w-2xl">
                Guided by AI. Grounded in deterministic evidence.
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#A5A9B8] max-w-md">
              We separate natural-language understanding from deterministic scoring so your
              project briefs stay auditable, honest, and safe for stakeholder sign-off.
            </p>
          </div>

          <div className="rail">
            <ul className="rail-track">
              {PILLARS.map((pillar) => {
                const IconComp = pillar.icon;
                return (
                  <li key={pillar.title} className="security-card">
                    <div>
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center mb-5 border border-white/10"
                        style={{ backgroundColor: `${pillar.accent}1A`, color: pillar.accent }}
                      >
                        <IconComp className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <h3 className="font-display font-semibold text-xl text-[#F5F5FF]">
                        {pillar.title}
                      </h3>
                      <p className="mt-3 text-sm text-[#A5A9B8] leading-relaxed">
                        {pillar.summary}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-white/10 text-xs font-mono-tabular text-[#F0D7A1]">
                      {pillar.metric}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

export default SecurityAndSelfCustody;
