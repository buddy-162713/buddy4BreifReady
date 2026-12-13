import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { CosmicIntro } from './components/CosmicIntro';
import { CosmicBackdrop } from './components/CosmicBackdrop';
import { Scroll3DSection } from './components/Scroll3DSection';
import { BriefSessionProvider } from './context/BriefSessionContext';
import HeaderNavigation from './sections/header-navigation/HeaderNavigation';
import TradingHero from './sections/trading-hero/TradingHero';
import TradingTools from './sections/trading-tools/TradingTools';
import SpendSendAndSave from './sections/spend-send-and-save/SpendSendAndSave';
import SecurityAndSelfCustody from './sections/security-and-self-custody/SecurityAndSelfCustody';
import DownloadPhantom from './sections/download-phantom/DownloadPhantom';
import CardAndFinancial from './sections/card-and-financial/CardAndFinancial';
import NewsletterAndFooter from './sections/newsletter-and-footer/NewsletterAndFooter';
import { hindiBgm, type HindiBgmStatus } from './utils/hindiBgm';

const CHAPTER_NAV_ITEMS = [
  { id: 'hero-stage', label: 'Hero' },
  { id: 'eight-slots', label: '8 Slots' },
  { id: 'workflow-pipeline', label: 'Pipeline' },
  { id: 'security-integrity', label: 'Security' },
  { id: 'workspace', label: 'Workspace' },
  { id: 'brief-studio', label: 'Brief Studio' },
  { id: 'footer-team', label: 'Team' },
];

function shouldShowIntroInitially(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  // Always start Cosmic Intro on every page refresh!
  return true;
}

export default function App() {
  const [showIntro, setShowIntro] = useState<boolean>(shouldShowIntroInitially);
  const [introRunKey, setIntroRunKey] = useState(0);
  const [activeChapter, setActiveChapter] = useState(0);
  const [bgmStatus, setBgmStatus] = useState<HindiBgmStatus>(() => hindiBgm.getStatus());

  const handleCompleteIntro = () => {
    setShowIntro(false);
  };

  const handleReplayIntro = () => {
    setIntroRunKey((k) => k + 1);
    setShowIntro(true);
  };

  useEffect(() => {
    document.body.dataset.intro = showIntro ? 'playing' : 'ready';
  }, [showIntro]);

  useEffect(() => {
    const unsub = hindiBgm.subscribe(setBgmStatus);
    const syncChapter = () => {
      const ch = Number(document.body.dataset.scrollChapter || '0');
      setActiveChapter(Number.isFinite(ch) ? ch : 0);
    };
    window.addEventListener('scroll', syncChapter, { passive: true });
    return () => {
      unsub();
      window.removeEventListener('scroll', syncChapter);
    };
  }, []);

  const jumpToChapter = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <BriefSessionProvider>
      <div className="relative min-h-screen bg-transparent text-[#F5F5FF]">
        {/* Persistent Interactive 3D Starfield, Shimmering Auroras & Scroll Corridor */}
        <CosmicBackdrop />

        {showIntro && (
          <CosmicIntro key={introRunKey} onComplete={handleCompleteIntro} />
        )}

        <div className="relative z-10">
          <HeaderNavigation />
          <main>
            <Scroll3DSection>
              <TradingHero onReplayIntro={handleReplayIntro} />
            </Scroll3DSection>
            <Scroll3DSection>
              <TradingTools />
            </Scroll3DSection>
            <Scroll3DSection>
              <SpendSendAndSave />
            </Scroll3DSection>
            <Scroll3DSection>
              <SecurityAndSelfCustody />
            </Scroll3DSection>
            <Scroll3DSection>
              <DownloadPhantom />
            </Scroll3DSection>
            <Scroll3DSection>
              <CardAndFinancial />
            </Scroll3DSection>
          </main>
          <Scroll3DSection>
            <NewsletterAndFooter onReplayIntro={handleReplayIntro} />
          </Scroll3DSection>
        </div>

        {/* Non-overlapping Bottom-Left 3D Cosmic Chapter Dock (Desktop lg+) */}
        {!showIntro && (
          <nav
            aria-label="3D Cosmic Chapter Navigation"
            className="hidden lg:flex fixed bottom-4 left-4 z-30 items-center gap-1 p-1.5 rounded-xl bg-[#070C20]/90 border border-[#F0D7A1]/22 shadow-lg"
          >
            {CHAPTER_NAV_ITEMS.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => jumpToChapter(ch.id)}
                aria-label={`Jump to ${ch.label}`}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeChapter === idx
                    ? 'bg-[#D5A94D] text-[#05060B] font-semibold'
                    : 'text-[#A5A9B8] hover:text-[#F0D7A1] hover:bg-white/5'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </nav>
        )}

        {/* Compact Floating Hindi BGM Control when on main site */}
        {!showIntro && (
          <button
            type="button"
            onClick={() => hindiBgm.toggleMute()}
            aria-label={bgmStatus.isMuted ? 'Play Hindi Raag BGM' : 'Mute Hindi Raag BGM'}
            className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[#080E26]/92 border border-[#D5A94D]/40 text-[#F0D7A1] hover:border-[#F0D7A1] shadow-lg transition-colors cursor-pointer"
          >
            {bgmStatus.isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#A5A9B8]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#D5A94D]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {bgmStatus.isMuted ? 'BGM Muted' : 'Raag Yaman BGM'}
            </span>
          </button>
        )}
      </div>
    </BriefSessionProvider>
  );
}
