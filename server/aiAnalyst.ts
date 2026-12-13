import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  CATEGORY_DEFINITIONS,
  buildFallbackBriefFromSlots,
  rankQuestionPriorities,
} from '../src/shared/scoringEngine.ts';
import type {
  BriefSession,
  CategoryId,
  ProjectBrief,
  SlotUpdateOperation,
  StructuredAiAnalysis,
} from '../src/shared/types.ts';

export const ACTIVE_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 28_000;
const MAX_TRANSIENT_RETRIES = 2;
const DAILY_QUOTA_COOLDOWN_MS = 15 * 60_000;

let primaryQuotaCooldownUntil = 0;

export function getActiveModelIdentifier(): string {
  return Date.now() < primaryQuotaCooldownUntil ? FALLBACK_GEMINI_MODEL : ACTIVE_GEMINI_MODEL;
}

export function resetModelCooldownForTest(): void {
  primaryQuotaCooldownUntil = 0;
}

export class AiServiceError extends Error {
  statusCode: number;
  code: string;
  retryable: boolean;
  userMessage: string;

  constructor(
    message: string,
    options: {
      statusCode: number;
      code: string;
      retryable: boolean;
      userMessage: string;
    }
  ) {
    super(message);
    this.name = 'AiServiceError';
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.retryable = options.retryable;
    this.userMessage = options.userMessage;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiServiceError('GEMINI_API_KEY is missing or placeholder.', {
      statusCode: 503,
      code: 'AI_NOT_CONFIGURED',
      retryable: false,
      userMessage:
        'The AI analysis service is not configured yet. Please add a valid GEMINI_API_KEY in Settings > Secrets and try again.',
    });
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isDailyQuotaExhausted(rawMessage: string): boolean {
  return /requests\s*per\s*day|generateRequestsPerDay|perday|free_tier_requests|exceeded\s+your\s+current\s+quota|quota\s+exceeded/i.test(
    rawMessage
  );
}

function extractRetryHint(rawMessage: string): string {
  const match = rawMessage.match(/Please retry in\s+([0-9hms.]+)/i);
  if (!match?.[1]) return '';
  const raw = match[1];
  const hours = raw.match(/(\d+)h/)?.[1];
  const mins = raw.match(/(\d+)m/)?.[1];
  if (hours) {
    return mins ? `~${hours}h ${mins}m` : `~${hours}h`;
  }
  if (mins) return `~${mins}m`;
  return 'a moment';
}

export function classifyProviderError(err: unknown): AiServiceError {
  if (err instanceof AiServiceError) return err;
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('abort')) {
    return new AiServiceError(rawMessage, {
      statusCode: 504,
      code: 'AI_TIMEOUT',
      retryable: true,
      userMessage:
        'The AI requirements analyst took too long to respond. Your request was preserved—please retry.',
    });
  }
  if (isDailyQuotaExhausted(rawMessage)) {
    const hint = extractRetryHint(rawMessage);
    const resetSuffix = hint ? ` (provider reset in ${hint})` : '';
    return new AiServiceError(rawMessage, {
      statusCode: 429,
      code: 'QUOTA_EXCEEDED',
      retryable: true,
      userMessage: `Gemini API free-tier daily quota was reached${resetSuffix}. Attach a billing-enabled API key in Settings > Secrets to increase your quota, or retry after the quota resets.`,
    });
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('rate')) {
    return new AiServiceError(rawMessage, {
      statusCode: 429,
      code: 'RATE_LIMITED',
      retryable: true,
      userMessage:
        'The AI service is temporarily rate-limited. Wait a few seconds and click Retry.',
    });
  }
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return new AiServiceError(rawMessage, {
      statusCode: 502,
      code: 'PROVIDER_AUTH_FAILED',
      retryable: false,
      userMessage:
        'AI provider authentication failed. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return new AiServiceError(rawMessage, {
      statusCode: 502,
      code: 'MODEL_UNAVAILABLE',
      retryable: false,
      userMessage:
        'Configured AI model could not be reached. Please check the model identifier and retry.',
    });
  }
  if (
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('unavailable') ||
    lower.includes('econnreset') ||
    lower.includes('enotfound') ||
    lower.includes('fetch failed')
  ) {
    return new AiServiceError(rawMessage, {
      statusCode: 503,
      code: 'PROVIDER_TRANSIENT_FAILURE',
      retryable: true,
      userMessage:
        'Temporary network issue contacting the AI analysis service. Your message is preserved—click Retry.',
    });
  }

  return new AiServiceError(rawMessage, {
    statusCode: 502,
    code: 'AI_ANALYSIS_FAILED',
    retryable: true,
    userMessage:
      'Unable to complete AI requirements analysis right now. Your message has been preserved so you can retry.',
  });
}

async function runSingleModelWithRetries<T>(
  model: string,
  operation: (model: string) => Promise<T>,
  backoffBaseMs = 600
): Promise<T> {
  let lastError: AiServiceError | null = null;

  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt++) {
    try {
      const result = await Promise.race([
        operation(model),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('AI request timed out after 28 seconds')),
            REQUEST_TIMEOUT_MS
          )
        ),
      ]);
      return result;
    } catch (err) {
      const classified = classifyProviderError(err);
      lastError = classified;
      // Never waste retries on exhausted daily quota or non-retryable auth/model errors
      if (
        classified.code === 'QUOTA_EXCEEDED' ||
        !classified.retryable ||
        attempt === MAX_TRANSIENT_RETRIES
      ) {
        throw classified;
      }
      const backoffMs = backoffBaseMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  throw (
    lastError ??
    new AiServiceError('Unknown AI error', {
      statusCode: 500,
      code: 'UNKNOWN_AI_ERROR',
      retryable: true,
      userMessage: 'Unexpected error while analyzing your request.',
    })
  );
}

export async function executeWithModelFallback<T>(
  operation: (model: string) => Promise<T>,
  options?: { backoffBaseMs?: number }
): Promise<{ result: T; modelUsed: string }> {
  const backoffBaseMs = options?.backoffBaseMs ?? 600;
  const skipPrimary = Date.now() < primaryQuotaCooldownUntil;

  if (!skipPrimary) {
    try {
      const result = await runSingleModelWithRetries(ACTIVE_GEMINI_MODEL, operation, backoffBaseMs);
      return { result, modelUsed: ACTIVE_GEMINI_MODEL };
    } catch (err) {
      const primaryErr = classifyProviderError(err);
      const canFallback =
        primaryErr.code === 'QUOTA_EXCEEDED' ||
        primaryErr.code === 'RATE_LIMITED' ||
        primaryErr.code === 'MODEL_UNAVAILABLE';

      if (!canFallback) {
        throw primaryErr;
      }
      if (primaryErr.code === 'QUOTA_EXCEEDED') {
        primaryQuotaCooldownUntil = Date.now() + DAILY_QUOTA_COOLDOWN_MS;
      }
    }
  }

  const fallbackResult = await runSingleModelWithRetries(
    FALLBACK_GEMINI_MODEL,
    operation,
    backoffBaseMs
  );
  return { result: fallbackResult, modelUsed: FALLBACK_GEMINI_MODEL };
}

const VALID_SLOT_IDS = new Set<CategoryId>(CATEGORY_DEFINITIONS.map((d) => d.id));

export function buildCompactSlotDigest(slots: BriefSession['slots']): string {
  return CATEGORY_DEFINITIONS.map((def) => {
    const s = slots[def.id];
    const val =
      s.items.length > 0
        ? `[${s.items.join('; ')}]`
        : s.value.trim()
          ? s.value.trim()
          : '-';
    const extra =
      s.status === 'Confirmed'
        ? ''
        : ` | need:${s.missingDetails[0] || def.defaultMissingDetail}`;
    const clash = s.hasContradiction ? ` | CLASH:${s.contradictionNote}` : '';
    return `${def.id}(w=${def.weight},${s.status}): ${val}${extra}${clash}`;
  }).join('\n');
}

export function normalizeAnalysisPayload(
  raw: Record<string, unknown>,
  session: BriefSession
): StructuredAiAnalysis {
  const stringArray = (val: unknown): string[] =>
    Array.isArray(val)
      ? val.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((s) => s.trim())
      : [];

  const rawUpdates = Array.isArray(raw.slot_updates) ? raw.slot_updates : [];
  const slotUpdates: SlotUpdateOperation[] = [];

  for (const item of rawUpdates) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const slotId = typeof obj.slotId === 'string' ? (obj.slotId.trim() as CategoryId) : null;
    if (!slotId || !VALID_SLOT_IDS.has(slotId)) continue;

    const op =
      obj.operation === 'append' ||
      obj.operation === 'remove' ||
      obj.operation === 'mark_unclear' ||
      obj.operation === 'set'
        ? obj.operation
        : 'set';

    const status =
      obj.status === 'Confirmed' || obj.status === 'Unclear' || obj.status === 'Missing'
        ? obj.status
        : undefined;

    slotUpdates.push({
      slotId,
      operation: op,
      status,
      value: typeof obj.value === 'string' ? obj.value.trim() : undefined,
      items: stringArray(obj.items),
      removeItems: stringArray(obj.removeItems),
      evidenceQuote: typeof obj.evidenceQuote === 'string' ? obj.evidenceQuote.trim() : undefined,
      missingDetails: stringArray(obj.missingDetails),
      clarificationRequirement:
        typeof obj.clarificationRequirement === 'string'
          ? obj.clarificationRequirement.trim()
          : undefined,
      contradictionNote:
        typeof obj.contradictionNote === 'string' ? obj.contradictionNote.trim() : undefined,
    });
  }

  const rawEvidence = Array.isArray(raw.evidence) ? raw.evidence : [];
  const evidence = rawEvidence
    .filter((e): e is { slot: CategoryId; quote: string } => {
      if (!e || typeof e !== 'object') return false;
      const obj = e as Record<string, unknown>;
      return (
        typeof obj.slot === 'string' &&
        VALID_SLOT_IDS.has(obj.slot as CategoryId) &&
        typeof obj.quote === 'string' &&
        obj.quote.trim().length > 0
      );
    })
    .map((e) => ({ slot: e.slot, quote: e.quote.trim() }));

  // Backfill evidenceQuote on slot_updates from top-level evidence[] if omitted
  for (const upd of slotUpdates) {
    if (!upd.evidenceQuote) {
      const matched = evidence.find((e) => e.slot === upd.slotId);
      if (matched) {
        upd.evidenceQuote = matched.quote;
      }
    }
  }

  const nextQRaw =
    raw.next_question && typeof raw.next_question === 'object'
      ? (raw.next_question as Record<string, unknown>)
      : {};
  const targetSlotRaw =
    typeof nextQRaw.target_slot === 'string' ? nextQRaw.target_slot.trim() : '';
  const targetSlot: CategoryId | '' = VALID_SLOT_IDS.has(targetSlotRaw as CategoryId)
    ? (targetSlotRaw as CategoryId)
    : rankQuestionPriorities(session.slots)[0]?.id ?? '';

  const quickChoices = stringArray(nextQRaw.quick_choices)
    .map((c) => (c.length > 84 ? `${c.slice(0, 81)}...` : c))
    .slice(0, 3);

  return {
    intent: typeof raw.intent === 'string' && raw.intent.trim() ? raw.intent.trim() : 'project_request',
    understanding:
      typeof raw.understanding === 'string' ? raw.understanding.trim() : '',
    extracted_requirements: stringArray(raw.extracted_requirements),
    confirmed_information: stringArray(raw.confirmed_information),
    unclear_information: stringArray(raw.unclear_information),
    missing_information: stringArray(raw.missing_information),
    evidence,
    next_question: {
      text: typeof nextQRaw.text === 'string' ? nextQRaw.text.trim() : '',
      target_slot: targetSlot,
      quick_choices: quickChoices,
    },
    conversation_summary:
      typeof raw.conversation_summary === 'string' ? raw.conversation_summary.trim() : '',
    needs_human_review: Boolean(raw.needs_human_review),
    slot_updates: slotUpdates,
  };
}

export async function analyzeConversationTurn(
  session: BriefSession,
  userMessage: string
): Promise<StructuredAiAnalysis> {
  const ai = getAiClient();

  const slotDigest = buildCompactSlotDigest(session.slots);
  const conversationHistory = session.messages
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'U' : 'A'}: ${m.content}`)
    .join('\n');

  const systemInstruction = `You are the fast, decisive Principal Requirements Analyst AI for buddy4BriefReady.
Act like an elite product & tech lead: extract maximum signal per turn, stay concise, and help the user lock down their brief rapidly.

RULES:
1. Truth & Evidence: NEVER invent missing facts. Only mark "Confirmed" when explicitly stated by the user, with a short verbatim "evidenceQuote". Never put "[Evidence:...]" inside value/items.
2. Multi-Slot Atomic Extraction: Emit a separate slot_updates entry for EVERY category mentioned in one message (e.g. goal + audience + scope + deliverables + budget + timeline). Keep items clean & atomic.
   - Add to list: operation="append", atomic items.
   - Retract/drop item (e.g. "remove X"): operation="remove", removeItems=["X"] ONLY.
   - Replace scalar (e.g. new budget): operation="set".
   - Contradiction: operation="mark_unclear" with contradictionNote and needs_human_review=true.
3. 8 slotIds: goal(0.20), audience(0.15), scope(0.20), deliverables(0.15), constraints(0.10), budget(0.08), timeline(0.07), success_metrics(0.05).
4. Fast Output & Quick Decisions:
   - Keep understanding <= 28 words and conversation_summary <= 28 words.
   - Ask ONE sharp, high-impact question in next_question.text targeting the highest-value missing/unclear slot (never re-ask Confirmed slots).
   - Provide 3 short, practical clickable answers in next_question.quick_choices (3-8 words each, tailored directly to this project & next_question) so the user can decide in 1 click.`;

  const prompt = `REQUEST: ${session.originalRequest || userMessage}
SLOTS:
${slotDigest}
RECENT CHAT:
${conversationHistory || '(First turn)'}
NEW USER MSG:
${userMessage}`;

  const { result: responseText } = await executeWithModelFallback(async (model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel:
            model === FALLBACK_GEMINI_MODEL ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: { type: Type.STRING },
            understanding: { type: Type.STRING },
            extracted_requirements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            confirmed_information: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            unclear_information: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            missing_information: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            evidence: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slot: { type: Type.STRING },
                  quote: { type: Type.STRING },
                },
                required: ['slot', 'quote'],
              },
            },
            next_question: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                target_slot: { type: Type.STRING },
                quick_choices: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['text', 'target_slot', 'quick_choices'],
            },
            conversation_summary: { type: Type.STRING },
            needs_human_review: { type: Type.BOOLEAN },
            slot_updates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slotId: { type: Type.STRING },
                  operation: { type: Type.STRING },
                  status: { type: Type.STRING },
                  value: { type: Type.STRING },
                  items: { type: Type.ARRAY, items: { type: Type.STRING } },
                  removeItems: { type: Type.ARRAY, items: { type: Type.STRING } },
                  evidenceQuote: { type: Type.STRING },
                  missingDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
                  clarificationRequirement: { type: Type.STRING },
                  contradictionNote: { type: Type.STRING },
                },
                required: ['slotId', 'operation'],
              },
            },
          },
          required: [
            'intent',
            'understanding',
            'extracted_requirements',
            'confirmed_information',
            'unclear_information',
            'missing_information',
            'evidence',
            'next_question',
            'conversation_summary',
            'needs_human_review',
            'slot_updates',
          ],
        },
      },
    });
    return response.text ?? '';
  });

  if (!responseText.trim()) {
    throw new AiServiceError('Empty response from Gemini.', {
      statusCode: 502,
      code: 'EMPTY_AI_RESPONSE',
      retryable: true,
      userMessage: 'The AI returned an empty response. Please click Retry.',
    });
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(responseText) as Record<string, unknown>;
  } catch {
    const cleaned = responseText
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    try {
      parsed = JSON.parse(cleaned) as Record<string, unknown>;
    } catch {
      throw new AiServiceError('Invalid JSON returned from AI model.', {
        statusCode: 502,
        code: 'INVALID_AI_JSON',
        retryable: true,
        userMessage:
          'Received a malformed structured output from the AI service. Please click Retry.',
      });
    }
  }

  return normalizeAnalysisPayload(parsed, session);
}

export async function composeProjectBriefWithAi(
  session: BriefSession
): Promise<ProjectBrief> {
  const ai = getAiClient();
  const fallback = buildFallbackBriefFromSlots(session);

  const slotDigest = buildCompactSlotDigest(session.slots);
  const correctionsText =
    session.corrections.length > 0
      ? session.corrections.map((c) => c.description).join('; ')
      : 'None';

  const systemInstruction = `Compose an executive 16-section project brief for buddy4BriefReady.
STRICT TRUTH RULE: Never invent missing budgets, timelines, features, audiences, or metrics; write "To be confirmed" for missing categories. Keep each section crisp, actionable, and faithful to confirmed items and removals.`;

  const prompt = `REQUEST: ${session.originalRequest}
SUMMARY: ${session.conversationSummary}
REVISIONS: ${correctionsText}
SLOTS:
${slotDigest}`;

  const { result: responseText } = await executeWithModelFallback(async (model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel:
            model === FALLBACK_GEMINI_MODEL ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            projectTitle: { type: Type.STRING },
            executiveSummary: { type: Type.STRING },
            mainObjective: { type: Type.STRING },
            targetAudience: { type: Type.STRING },
            scope: { type: Type.STRING },
            deliverables: { type: Type.STRING },
            functionalRequirements: { type: Type.STRING },
            nonFunctionalRequirements: { type: Type.STRING },
            constraints: { type: Type.STRING },
            budget: { type: Type.STRING },
            timeline: { type: Type.STRING },
            successCriteria: { type: Type.STRING },
            confirmedDecisions: { type: Type.STRING },
            unresolvedQuestions: { type: Type.STRING },
            risks: { type: Type.STRING },
            humanReviewChecklist: { type: Type.STRING },
          },
          required: [
            'projectTitle',
            'executiveSummary',
            'mainObjective',
            'targetAudience',
            'scope',
            'deliverables',
            'functionalRequirements',
            'nonFunctionalRequirements',
            'constraints',
            'budget',
            'timeline',
            'successCriteria',
            'confirmedDecisions',
            'unresolvedQuestions',
            'risks',
            'humanReviewChecklist',
          ],
        },
      },
    });
    return response.text ?? '';
  });

  try {
    const parsed = JSON.parse(responseText) as Partial<ProjectBrief>;
    return buildFallbackBriefFromSlots(session, parsed);
  } catch {
    return fallback;
  }
}

let cachedHealthCheck: {
  checkedAt: number;
  providerAvailable: boolean;
  providerStatus: string;
} | null = null;

export async function checkProviderAvailability(
  probeNetwork = false
): Promise<{
  aiConfigured: boolean;
  providerAvailable: boolean;
  providerStatus: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const aiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');

  if (!aiConfigured) {
    return {
      aiConfigured: false,
      providerAvailable: false,
      providerStatus: 'API key not configured in environment',
    };
  }

  if (!probeNetwork) {
    if (cachedHealthCheck && Date.now() - cachedHealthCheck.checkedAt < 60_000) {
      return {
        aiConfigured: true,
        providerAvailable: cachedHealthCheck.providerAvailable,
        providerStatus: cachedHealthCheck.providerStatus,
      };
    }
    return {
      aiConfigured: true,
      providerAvailable: true,
      providerStatus: 'Configured and ready',
    };
  }

  try {
    const ai = getAiClient();
    await Promise.race([
      ai.models.get({ model: getActiveModelIdentifier() }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Health probe timeout')), 4000)
      ),
    ]);
    cachedHealthCheck = {
      checkedAt: Date.now(),
      providerAvailable: true,
      providerStatus:
        getActiveModelIdentifier() === FALLBACK_GEMINI_MODEL
          ? `Connected (${FALLBACK_GEMINI_MODEL} active while primary quota resets)`
          : 'Connected to Gemini provider',
    };
  } catch (err) {
    const classified = classifyProviderError(err);
    cachedHealthCheck = {
      checkedAt: Date.now(),
      providerAvailable: false,
      providerStatus: classified.code,
    };
  }

  return {
    aiConfigured: true,
    providerAvailable: cachedHealthCheck.providerAvailable,
    providerStatus: cachedHealthCheck.providerStatus,
  };
}
