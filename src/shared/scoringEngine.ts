import type {
  BriefSession,
  CategoryId,
  CategorySlot,
  ProjectBrief,
  SlotStatus,
  SlotUpdateOperation,
} from './types.ts';

export interface CategoryDefinition {
  id: CategoryId;
  label: string;
  weight: number;
  answerability: number;
  defaultMissingDetail: string;
}

export const CATEGORY_DEFINITIONS: CategoryDefinition[] = [
  {
    id: 'goal',
    label: 'Goal',
    weight: 0.20,
    answerability: 0.95,
    defaultMissingDetail: 'Primary business objective and core problem being solved',
  },
  {
    id: 'audience',
    label: 'Audience',
    weight: 0.15,
    answerability: 0.90,
    defaultMissingDetail: 'Target customers, end users, or stakeholder segments',
  },
  {
    id: 'scope',
    label: 'Scope',
    weight: 0.20,
    answerability: 0.92,
    defaultMissingDetail: 'Included features, pages, workflows, and boundaries',
  },
  {
    id: 'deliverables',
    label: 'Deliverables',
    weight: 0.15,
    answerability: 0.88,
    defaultMissingDetail: 'Concrete outputs, artifacts, or systems to be handed over',
  },
  {
    id: 'constraints',
    label: 'Constraints',
    weight: 0.10,
    answerability: 0.80,
    defaultMissingDetail: 'Technical stack, compliance, brand, or operational limits',
  },
  {
    id: 'budget',
    label: 'Budget',
    weight: 0.08,
    answerability: 0.78,
    defaultMissingDetail: 'Allocated budget range or resourcing envelope',
  },
  {
    id: 'timeline',
    label: 'Timeline',
    weight: 0.07,
    answerability: 0.82,
    defaultMissingDetail: 'Target launch window, phases, or hard milestones',
  },
  {
    id: 'success_metrics',
    label: 'Success metrics',
    weight: 0.05,
    answerability: 0.75,
    defaultMissingDetail: 'Measurable KPIs or acceptance criteria for launch success',
  },
];

export const CORE_CATEGORY_IDS: CategoryId[] = ['goal', 'scope', 'deliverables'];
export const STOP_COMPLETENESS_THRESHOLD = 0.85;
export const STOP_CORE_MIN_THRESHOLD = 0.60;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function createInitialSlots(): Record<CategoryId, CategorySlot> {
  const slots = {} as Record<CategoryId, CategorySlot>;
  for (const def of CATEGORY_DEFINITIONS) {
    slots[def.id] = {
      id: def.id,
      label: def.label,
      weight: def.weight,
      value: '',
      items: [],
      status: 'Missing',
      selfRating: 0,
      specificity: 0,
      consistency: 0,
      confidence: 0,
      answerability: def.answerability,
      priority: round4(def.weight * 1 * def.answerability),
      supportingEvidence: [],
      sourceMessage: '',
      missingDetails: [def.defaultMissingDetail],
      clarificationRequirement: `Clarify ${def.label.toLowerCase()} details`,
      hasContradiction: false,
      contradictionNote: '',
    };
  }
  return slots;
}

/**
 * Deterministic confidence formula:
 * c_i = 0.5 * self_rating + 0.3 * specificity + 0.2 * consistency
 */
export function calculateConfidenceFormula(
  selfRating: number,
  specificity: number,
  consistency: number
): number {
  const sr = clamp01(selfRating);
  const sp = clamp01(specificity);
  const co = clamp01(consistency);
  return round4(clamp01(0.5 * sr + 0.3 * sp + 0.2 * co));
}

/**
 * Derives deterministic sub-metrics from slot content, evidence, and status.
 * Ensures Missing slots stay at 0 and Unclear assumptions never exceed Confirmed.
 */
export function evaluateSlotMetrics(slot: CategorySlot): CategorySlot {
  const hasContent = slot.value.trim().length > 0 || slot.items.length > 0;
  const normalizedStatus: SlotStatus = !hasContent ? 'Missing' : slot.status;

  if (normalizedStatus === 'Missing') {
    return {
      ...slot,
      status: 'Missing',
      selfRating: 0,
      specificity: 0,
      consistency: 0,
      confidence: 0,
      priority: round4(slot.weight * 1 * slot.answerability),
    };
  }

  const combinedText = [slot.value, ...slot.items].join(' ').trim();
  const itemCount = slot.items.length;
  const wordCount = combinedText ? combinedText.split(/\s+/).length : 0;
  const hasNumericOrUnit = /\d|[$£€₹%]|week|month|day|hour|phase|mvp|kpi/i.test(combinedText);
  const hasEvidence = slot.supportingEvidence.length > 0;

  let selfRating = 0;
  let specificity = 0;
  const consistency = slot.hasContradiction ? 0.45 : 1.0;

  if (normalizedStatus === 'Unclear') {
    selfRating = hasEvidence ? 0.48 : 0.38;
    specificity = Math.min(
      0.62,
      0.22 + itemCount * 0.1 + Math.min(0.2, wordCount * 0.02) + (hasNumericOrUnit ? 0.08 : 0)
    );
  } else {
    // Confirmed: must have supporting user evidence
    selfRating = hasEvidence
      ? itemCount >= 2 || wordCount >= 5
        ? 0.96
        : 0.9
      : 0.82;
    specificity = Math.min(
      1.0,
      0.56 +
        Math.min(0.24, itemCount * 0.1) +
        Math.min(0.14, wordCount * 0.015) +
        (hasNumericOrUnit ? 0.08 : 0)
    );
  }

  let confidence = calculateConfidenceFormula(selfRating, specificity, consistency);

  // Guardrail: Unclear slots must never masquerade as high-confidence confirmed slots
  if (normalizedStatus === 'Unclear') {
    confidence = Math.min(confidence, 0.65);
  }

  const priority = round4(slot.weight * (1 - confidence) * slot.answerability);

  return {
    ...slot,
    status: normalizedStatus,
    selfRating: round4(selfRating),
    specificity: round4(specificity),
    consistency: round4(consistency),
    confidence,
    priority,
  };
}

/**
 * Weighted completeness:
 * C = sum(w_i * c_i) / sum(w_i)
 */
export function calculateWeightedCompleteness(
  slots: Record<CategoryId, CategorySlot>
): number {
  let weightedSum = 0;
  let weightTotal = 0;
  for (const def of CATEGORY_DEFINITIONS) {
    const slot = slots[def.id];
    const w = def.weight;
    weightedSum += w * clamp01(slot?.confidence ?? 0);
    weightTotal += w;
  }
  if (weightTotal <= 0) return 0;
  return round4(clamp01(weightedSum / weightTotal));
}

/**
 * Stop condition:
 * C >= 0.85 AND min confidence across Goal, Scope, Deliverables >= 0.60
 */
export function checkStopCondition(
  slots: Record<CategoryId, CategorySlot>
): {
  completeness: number;
  minCoreConfidence: number;
  isReady: boolean;
} {
  const completeness = calculateWeightedCompleteness(slots);
  const coreConfidences = CORE_CATEGORY_IDS.map((id) => slots[id]?.confidence ?? 0);
  const minCoreConfidence = round4(Math.min(...coreConfidences));
  const isReady =
    completeness >= STOP_COMPLETENESS_THRESHOLD &&
    minCoreConfidence >= STOP_CORE_MIN_THRESHOLD;

  return { completeness, minCoreConfidence, isReady };
}

/**
 * Ranks incomplete slots by:
 * priority_i = w_i * (1 - c_i) * answerability_i
 */
export function rankQuestionPriorities(
  slots: Record<CategoryId, CategorySlot>
): CategorySlot[] {
  return CATEGORY_DEFINITIONS.map((def) => slots[def.id])
    .filter((slot) => slot.status !== 'Confirmed' || slot.hasContradiction)
    .sort((a, b) => b.priority - a.priority);
}

function sanitizeSlotText(text: string): string {
  return text.replace(/\s*\[Evidence:[^\]]*\]/gi, '').trim();
}

function deduplicateItems(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const cleaned = sanitizeSlotText(raw);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result;
}

function splitCompoundListItem(text: string): string[] {
  const cleaned = sanitizeSlotText(text).replace(
    /^(services\s+showcased|target\s+audience|deliverables|features|goals)\s*:\s*/i,
    ''
  );
  return cleaned
    .split(/[,;]|\band\b/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

function matchesRemovalTarget(existingItem: string, removeTarget: string): boolean {
  const a = sanitizeSlotText(existingItem).toLowerCase();
  const b = sanitizeSlotText(removeTarget).toLowerCase();
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const aTokens = a.split(/\s+/).filter((t) => t.length > 2);
  const bTokens = b.split(/\s+/).filter((t) => t.length > 2);
  if (bTokens.length === 0) return false;
  return bTokens.every((bt) => aTokens.some((at) => at.includes(bt) || bt.includes(at)));
}

export function applySlotUpdates(
  currentSlots: Record<CategoryId, CategorySlot>,
  updates: SlotUpdateOperation[],
  messageIndex: number,
  userMessageText: string,
  timestamp: string
): {
  slots: Record<CategoryId, CategorySlot>;
  corrections: BriefSession['corrections'];
} {
  const nextSlots: Record<CategoryId, CategorySlot> = { ...currentSlots };
  const newCorrections: BriefSession['corrections'] = [];

  for (const update of updates) {
    const existing = nextSlots[update.slotId];
    if (!existing) continue;

    let updatedItems = [...existing.items];
    let updatedValue = sanitizeSlotText(existing.value);
    let updatedStatus: SlotStatus = existing.status;
    let hasContradiction = existing.hasContradiction;
    let contradictionNote = existing.contradictionNote;
    const evidenceList = [...existing.supportingEvidence];

    if (update.evidenceQuote && update.evidenceQuote.trim()) {
      const quote = update.evidenceQuote.trim();
      const alreadyHas = evidenceList.some(
        (ev) => ev.quote.toLowerCase() === quote.toLowerCase()
      );
      if (!alreadyHas) {
        evidenceList.push({ quote, messageIndex, timestamp });
      }
    }

    if (update.operation === 'remove') {
      const explicitTargets = [
        ...(update.removeItems ?? []),
        ...(update.items ?? []),
      ].filter(Boolean);
      const toRemove =
        explicitTargets.length > 0
          ? explicitTargets
          : update.value
            ? [update.value]
            : [];

      if (toRemove.length > 0) {
        const beforeSignature = updatedItems.join('|').toLowerCase();
        // Expand any compound item that contains a removal target so only the target is dropped
        const expandedItems = updatedItems.flatMap((item) => {
          const isCompound = /[,;]|\band\b/i.test(item);
          if (isCompound && toRemove.some((rem) => matchesRemovalTarget(item, rem))) {
            return splitCompoundListItem(item);
          }
          return [sanitizeSlotText(item)];
        });

        updatedItems = deduplicateItems(
          expandedItems.filter(
            (item) => !toRemove.some((rem) => matchesRemovalTarget(item, rem))
          )
        );

        if (updatedItems.length > 0) {
          updatedValue = updatedItems.join(', ');
        } else if (existing.value) {
          const splitParts = splitCompoundListItem(existing.value).filter(
            (part) => !toRemove.some((rem) => matchesRemovalTarget(part, rem))
          );
          updatedItems = deduplicateItems(splitParts);
          updatedValue = updatedItems.join(', ');
        } else {
          updatedValue = '';
        }

        const afterSignature = updatedItems.join('|').toLowerCase();
        if (beforeSignature !== afterSignature || toRemove.length > 0) {
          newCorrections.push({
            id: `corr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            slotId: update.slotId,
            type: 'removal',
            description: `Removed "${toRemove.join(', ')}" from ${existing.label}`,
            timestamp,
          });
        }
      }

      if (!updatedValue.trim() && updatedItems.length === 0) {
        updatedStatus = 'Missing';
      } else {
        updatedStatus = update.status ?? (evidenceList.length > 0 ? 'Confirmed' : 'Unclear');
      }
      hasContradiction = false;
      contradictionNote = '';
    } else if (update.operation === 'append') {
      const incomingItems = update.items?.length
        ? update.items
        : update.value
          ? [update.value]
          : [];
      updatedItems = deduplicateItems([...updatedItems, ...incomingItems]);
      updatedValue =
        update.value && updatedItems.length <= 1
          ? sanitizeSlotText(update.value)
          : updatedItems.join(', ');
      updatedStatus =
        update.status && !(update.status === 'Confirmed' && evidenceList.length === 0)
          ? update.status
          : evidenceList.length > 0
            ? 'Confirmed'
            : 'Unclear';
      hasContradiction = false;
      contradictionNote = '';
    } else if (update.operation === 'mark_unclear') {
      if (update.value?.trim()) updatedValue = sanitizeSlotText(update.value);
      if (update.items?.length) updatedItems = deduplicateItems(update.items);
      updatedStatus = 'Unclear';
      if (update.contradictionNote?.trim()) {
        hasContradiction = true;
        contradictionNote = update.contradictionNote.trim();
        newCorrections.push({
          id: `corr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          slotId: update.slotId,
          type: 'contradiction',
          description: contradictionNote,
          timestamp,
        });
      }
    } else {
      // 'set'
      const cleanVal = update.value ? sanitizeSlotText(update.value) : '';
      const nextItems = update.items?.length
        ? deduplicateItems(update.items)
        : cleanVal
          ? deduplicateItems([cleanVal])
          : [];
      if (
        existing.value &&
        cleanVal &&
        existing.value.toLowerCase() !== cleanVal.toLowerCase()
      ) {
        newCorrections.push({
          id: `corr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          slotId: update.slotId,
          type: 'override',
          description: `Updated ${existing.label} from "${existing.value}" to "${cleanVal}"`,
          timestamp,
        });
      }
      updatedItems = nextItems;
      updatedValue = (cleanVal || nextItems.join(', ')).trim();
      // Never mark an assumption as Confirmed without user evidence
      if (update.status === 'Confirmed' && evidenceList.length === 0) {
        updatedStatus = 'Unclear';
      } else {
        updatedStatus = update.status ?? (updatedValue ? 'Confirmed' : 'Missing');
      }
      hasContradiction = false;
      contradictionNote = '';
    }

    const def = CATEGORY_DEFINITIONS.find((d) => d.id === update.slotId)!;
    const rawSlot: CategorySlot = {
      ...existing,
      value: updatedValue,
      items: updatedItems,
      status: updatedStatus,
      supportingEvidence: evidenceList,
      sourceMessage: userMessageText,
      missingDetails:
        updatedStatus === 'Confirmed'
          ? []
          : update.missingDetails?.length
            ? update.missingDetails
            : [def.defaultMissingDetail],
      clarificationRequirement:
        updatedStatus === 'Confirmed'
          ? 'Confirmed with user evidence'
          : update.clarificationRequirement?.trim() ||
            `Clarify ${def.label.toLowerCase()} requirements`,
      hasContradiction,
      contradictionNote,
    };

    nextSlots[update.slotId] = evaluateSlotMetrics(rawSlot);
  }

  return { slots: nextSlots, corrections: newCorrections };
}

export function createInitialSession(id: string): BriefSession {
  const now = new Date().toISOString();
  const slots = createInitialSlots();
  const status = checkStopCondition(slots);
  const ranked = rankQuestionPriorities(slots);

  return {
    id,
    createdAt: now,
    updatedAt: now,
    originalRequest: '',
    conversationSummary: '',
    messages: [],
    slots,
    completeness: status.completeness,
    minCoreConfidence: status.minCoreConfidence,
    isReadyForBrief: status.isReady,
    needsHumanReview: false,
    highestPrioritySlot: ranked[0]?.id ?? null,
    lastQuestion: null,
    askedSlotsHistory: [],
    corrections: [],
    brief: null,
  };
}

export function buildFallbackBriefFromSlots(
  session: BriefSession,
  overrides?: Partial<ProjectBrief>
): ProjectBrief {
  const s = session.slots;
  const tbc = (slot: CategorySlot, prefix = '') =>
    slot.value.trim()
      ? `${prefix}${slot.value.trim()}${slot.status === 'Unclear' ? ' (To be confirmed)' : ''}`
      : 'To be confirmed';

  const confirmedList = CATEGORY_DEFINITIONS.map((d) => s[d.id])
    .filter((slot) => slot.status === 'Confirmed' && slot.value)
    .map((slot) => `- ${slot.label}: ${slot.value}`)
    .join('\n');

  const unresolvedList = CATEGORY_DEFINITIONS.map((d) => s[d.id])
    .filter((slot) => slot.status !== 'Confirmed')
    .map(
      (slot) =>
        `- ${slot.label} (${slot.status}): ${slot.missingDetails.join('; ') || 'To be confirmed'}`
    )
    .join('\n');

  const reviewItems = [
    ...CATEGORY_DEFINITIONS.map((d) => s[d.id])
      .filter((slot) => slot.status !== 'Confirmed')
      .map((slot) => `[ ] Confirm ${slot.label}: ${slot.clarificationRequirement}`),
    ...(session.corrections.length > 0
      ? session.corrections.map((c) => `[ ] Verify revision: ${c.description}`)
      : []),
    '[ ] Stakeholder sign-off on final scope, budget, and timeline',
  ].join('\n');

  return {
    projectTitle:
      overrides?.projectTitle?.trim() ||
      (s.goal.value ? `${s.goal.value.slice(0, 72)}` : 'Untitled Project Brief'),
    executiveSummary:
      overrides?.executiveSummary?.trim() ||
      session.conversationSummary ||
      session.originalRequest ||
      'To be confirmed',
    mainObjective: overrides?.mainObjective?.trim() || tbc(s.goal),
    targetAudience: overrides?.targetAudience?.trim() || tbc(s.audience),
    scope: overrides?.scope?.trim() || tbc(s.scope),
    deliverables: overrides?.deliverables?.trim() || tbc(s.deliverables),
    functionalRequirements:
      overrides?.functionalRequirements?.trim() ||
      (s.scope.items.length > 0
        ? s.scope.items.map((item) => `- ${item}`).join('\n')
        : tbc(s.scope)),
    nonFunctionalRequirements:
      overrides?.nonFunctionalRequirements?.trim() ||
      'Performance, accessibility, security, and responsive reliability aligned with project constraints (To be confirmed).',
    constraints: overrides?.constraints?.trim() || tbc(s.constraints),
    budget: overrides?.budget?.trim() || tbc(s.budget),
    timeline: overrides?.timeline?.trim() || tbc(s.timeline),
    successCriteria: overrides?.successCriteria?.trim() || tbc(s.success_metrics),
    confirmedDecisions:
      overrides?.confirmedDecisions?.trim() ||
      confirmedList ||
      'No categories have been formally confirmed yet.',
    unresolvedQuestions:
      overrides?.unresolvedQuestions?.trim() ||
      unresolvedList ||
      'All eight information categories are confirmed.',
    risks:
      overrides?.risks?.trim() ||
      (s.budget.status !== 'Confirmed' || s.timeline.status !== 'Confirmed'
        ? '- Unconfirmed budget or timeline expectations may affect delivery sequencing.\n- Scope ambiguity should be signed off prior to build kickoff.'
        : '- Standard delivery dependencies and third-party integration lead times.'),
    humanReviewChecklist: overrides?.humanReviewChecklist?.trim() || reviewItems,
    generatedAt: new Date().toISOString(),
    completenessAtGeneration: session.completeness,
    savedVersions: session.brief?.savedVersions ?? [],
  };
}
