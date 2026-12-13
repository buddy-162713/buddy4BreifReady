import type { CategoryId } from '../shared/types';

export interface Section3DTransform {
  rotateXDeg: number;
  translateYpx: number;
  translateZpx: number;
  scale: number;
  opacity: number;
  visibilityRatio: number;
}

export interface HologramPageTarget {
  id: string;
  label: string;
  shortLabel: string;
  kind: 'page' | 'category';
  sectionId: string;
  categoryId?: CategoryId;
  description: string;
  accentHex: string;
}

export const HOLOGRAM_PAGE_TARGETS: HologramPageTarget[] = [
  {
    id: 'page-workspace',
    label: 'Live AI Workspace',
    shortLabel: 'Workspace',
    kind: 'page',
    sectionId: 'workspace',
    description: 'Conversational requirements analyst & real-time slot memory.',
    accentHex: '#4D8CFF',
  },
  {
    id: 'page-eight-slots',
    label: '8-Slot Matrix',
    shortLabel: '8 Slots',
    kind: 'page',
    sectionId: 'eight-slots',
    description: 'Weighted scoring engine across all eight project categories.',
    accentHex: '#D5A94D',
  },
  {
    id: 'page-workflow',
    label: '3-Stage Pipeline',
    shortLabel: 'Pipeline',
    kind: 'page',
    sectionId: 'workflow-pipeline',
    description: 'Intake, targeted clarification, and crystal-clear 16-section output.',
    accentHex: '#22D3EE',
  },
  {
    id: 'page-security',
    label: 'Trust & Audit',
    shortLabel: 'Security',
    kind: 'page',
    sectionId: 'security-integrity',
    description: 'Verbatim evidence grounding and deterministic math guardrails.',
    accentHex: '#7453C6',
  },
  {
    id: 'page-brief-studio',
    label: '16-Section Brief Studio',
    shortLabel: 'Brief Studio',
    kind: 'page',
    sectionId: 'brief-studio',
    description: 'Executive inline-editable project brief with Markdown/JSON export.',
    accentHex: '#F0D7A1',
  },
  {
    id: 'page-team',
    label: 'Team ZES MERAKI',
    shortLabel: 'ZES MERAKI',
    kind: 'page',
    sectionId: 'footer-team',
    description: 'Official team credits, architecture weights & service diagnostics.',
    accentHex: '#C73542',
  },
];

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes smooth 3D perspective transforms for a scrolled section.
 * Sections inside the active viewport middle plateau cleanly to neutral
 * (0deg tilt, 1.0 scale, 1.0 opacity) so reading & form interaction stay crisp,
 * while sections entering from below or receding upward tilt cleanly in 3D depth.
 */
export function computeSection3DTransform(
  rectTop: number,
  rectHeight: number,
  viewportHeight: number,
  reducedMotion = false
): Section3DTransform {
  const safeVh = Math.max(320, viewportHeight || 900);
  const safeH = Math.max(120, rectHeight || 400);

  // Normalized center offset: 0 when section center aligns with viewport center,
  // +1 when section is 1 full viewport below center, -1 when 1 viewport above.
  const sectionCenter = rectTop + safeH * 0.5;
  const viewportCenter = safeVh * 0.5;
  const normalizedOffset = clamp((sectionCenter - viewportCenter) / (safeVh * 0.85 + safeH * 0.35), -1.4, 1.4);

  // Intersection visibility ratio
  const visibleTop = Math.max(0, rectTop);
  const visibleBottom = Math.min(safeVh, rectTop + safeH);
  const visiblePx = Math.max(0, visibleBottom - visibleTop);
  const visibilityRatio = clamp(visiblePx / Math.min(safeVh, safeH), 0, 1);

  if (reducedMotion) {
    return {
      rotateXDeg: 0,
      translateYpx: 0,
      translateZpx: 0,
      scale: 1,
      opacity: 1,
      visibilityRatio,
    };
  }

  // Plateau zone near center (-0.28 .. +0.28) stays completely flat for effortless reading
  const absOff = Math.abs(normalizedOffset);
  const edgeFactor = absOff <= 0.28 ? 0 : clamp((absOff - 0.28) / 0.92, 0, 1);
  const easedEdge = edgeFactor * edgeFactor * (3 - 2 * edgeFactor);
  const sign = normalizedOffset >= 0 ? 1 : -1;

  // Entering from below tilts slightly backward (+rotateX), exiting upward tilts forward (-rotateX)
  const rotateXDeg = Number((-sign * easedEdge * 9.5).toFixed(2));
  const translateYpx = Number((sign * easedEdge * 28).toFixed(1));
  const translateZpx = Number((-easedEdge * 72).toFixed(1));
  const scale = Number((1 - easedEdge * 0.045).toFixed(4));
  const opacity = Number(clamp(1 - easedEdge * 0.24, 0.72, 1).toFixed(3));

  return {
    rotateXDeg,
    translateYpx,
    translateZpx,
    scale,
    opacity,
    visibilityRatio,
  };
}

export function computeScrollChapterState(
  scrollY: number,
  docHeight: number,
  viewportHeight: number,
  totalChapters: number
): { progress: number; chapterIndex: number } {
  const maxScroll = Math.max(1, docHeight - Math.max(1, viewportHeight));
  const progress = clamp(scrollY / maxScroll, 0, 1);
  const safeChapters = Math.max(1, totalChapters);
  const chapterIndex = Math.min(
    safeChapters - 1,
    Math.floor(progress * safeChapters * 0.9999)
  );
  return {
    progress: Number(progress.toFixed(4)),
    chapterIndex,
  };
}
