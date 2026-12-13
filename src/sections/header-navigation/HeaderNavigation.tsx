import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { useBriefSession } from '../../context/BriefSessionContext';
import './style.css';

interface NavEntry {
  label: string;
  sectionId: string;
}

const MENUS: Record<string, NavEntry[]> = {
  Intelligence: [
    { label: '8-Slot Scoring Matrix', sectionId: 'eight-slots' },
    { label: 'Live Confidence & Weights', sectionId: 'eight-slots' },
    { label: 'Deterministic Stop Engine', sectionId: 'security-integrity' },
  ],
  Workflow: [
    { label: '3-Stage Brief Pipeline', sectionId: 'workflow-pipeline' },
    { label: 'Evidence & Guardrails', sectionId: 'security-integrity' },
    { label: 'Conversational Analyst', sectionId: 'workspace' },
  ],
  'Brief Studio': [
    { label: '16-Section Editable Brief', sectionId: 'brief-studio' },
    { label: 'Export Markdown & JSON', sectionId: 'brief-studio' },
  ],
};

const TOP_ITEMS: Array<{ label: string; sectionId: string; hasMenu?: boolean }> = [
  { label: 'Intelligence', sectionId: 'eight-slots', hasMenu: true },
  { label: 'Workflow', sectionId: 'workflow-pipeline', hasMenu: true },
  { label: 'Security', sectionId: 'security-integrity' },
  { label: 'Brief Studio', sectionId: 'brief-studio', hasMenu: true },
  { label: 'ZES MERAKI', sectionId: 'footer-team' },
];

export function HeaderNavigation() {
  const { scrollToSection } = useBriefSession();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [hoverItem, setHoverItem] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, opacity: 0 });
  const navRef = useRef<HTMLUListElement | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const activeName = hoverItem ?? openMenu;
    const idx = TOP_ITEMS.findIndex((i) => i.label === activeName);
    const el = idx >= 0 ? (navRef.current?.querySelectorAll(':scope > li')[idx] as HTMLElement | undefined) : undefined;
    if (el) {
      setIndicator({ left: el.offsetLeft, width: el.offsetWidth, opacity: 1 });
    } else {
      setIndicator((v) => ({ ...v, opacity: 0 }));
    }
  }, [hoverItem, openMenu]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setHoverItem(null);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleEnter = (label: string, hasMenu?: boolean) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setHoverItem(label);
    setOpenMenu(hasMenu ? label : null);
  };

  const handleLeave = () => {
    setHoverItem(null);
    timerRef.current = window.setTimeout(() => setOpenMenu(null), 180);
  };

  const navigate = (sectionId: string) => {
    setOpenMenu(null);
    setHoverItem(null);
    setMobileOpen(false);
    scrollToSection(sectionId);
  };

  return (
    <div className="header-navigation-root">
      <section className="b4br-header-section" aria-label="Header navigation">
        <header>
          {/* Desktop 3-Zone Top Bar */}
          <div className="desktop-bar">
            <a
              href="#hero-stage"
              onClick={(e) => {
                e.preventDefault();
                navigate('hero-stage');
              }}
              className="brand"
              aria-label="buddy4BriefReady home"
            >
              <BrandLogo variant="full" size="sm" />
            </a>

            <nav className="desktop-nav" aria-label="Main navigation">
              <ul ref={navRef} className="nav-items" onMouseLeave={handleLeave}>
                <div className="nav-indicator" style={indicator} />
                {TOP_ITEMS.map((item) => (
                  <li
                    key={item.label}
                    onMouseEnter={() => handleEnter(item.label, item.hasMenu)}
                    onMouseLeave={() => setHoverItem(null)}
                  >
                    {item.hasMenu ? (
                      <button
                        type="button"
                        className="nav-control"
                        aria-expanded={openMenu === item.label}
                        onClick={() =>
                          setOpenMenu((prev) => (prev === item.label ? null : item.label))
                        }
                      >
                        <span>{item.label}</span>
                        <ChevronDown
                          className={`chevron ${openMenu === item.label ? 'rotated' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <a
                        href={`#${item.sectionId}`}
                        className="nav-control"
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(item.sectionId);
                        }}
                      >
                        {item.label}
                      </a>
                    )}

                    {item.hasMenu && MENUS[item.label] && (
                      <div
                        className={`dropdown-bridge ${openMenu === item.label ? 'is-open' : ''}`}
                        onMouseEnter={() => {
                          if (timerRef.current) window.clearTimeout(timerRef.current);
                          setOpenMenu(item.label);
                        }}
                      >
                        <div className="dropdown">
                          <ul>
                            {MENUS[item.label].map((sub) => (
                              <li key={sub.label}>
                                <button
                                  type="button"
                                  onClick={() => navigate(sub.sectionId)}
                                >
                                  {sub.label}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </nav>

            <div className="actions">
              <a
                href="#workspace"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('workspace');
                }}
                className="cta-primary"
              >
                Open Workspace
              </a>
            </div>
          </div>

          {/* Mobile Bar */}
          <div className="mobile-bar">
            <a
              href="#hero-stage"
              onClick={(e) => {
                e.preventDefault();
                navigate('hero-stage');
              }}
              className="brand"
              aria-label="buddy4BriefReady home"
            >
              <BrandLogo variant="full" size="sm" />
            </a>

            <div className="actions">
              <button
                type="button"
                className="menu-toggle"
                aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((v) => !v)}
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>

            {mobileOpen && (
              <nav className="mobile-nav" aria-label="Mobile navigation">
                <ul className="space-y-1">
                  {TOP_ITEMS.map((item) => (
                    <li key={item.label}>
                      <button
                        type="button"
                        onClick={() => navigate(item.sectionId)}
                        className="w-full text-left px-3 py-3 rounded-xl text-base font-medium text-[#F5F5FF] hover:bg-white/5"
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                  <li className="pt-2">
                    <button
                      type="button"
                      onClick={() => navigate('workspace')}
                      className="w-full py-3 rounded-xl text-sm font-semibold bg-[#D5A94D] text-[#05060B]"
                    >
                      Open Workspace
                    </button>
                  </li>
                </ul>
              </nav>
            )}
          </div>
        </header>
      </section>
    </div>
  );
}

export default HeaderNavigation;
