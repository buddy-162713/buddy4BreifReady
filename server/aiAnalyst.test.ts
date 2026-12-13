import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_GEMINI_MODEL,
  AiServiceError,
  FALLBACK_GEMINI_MODEL,
  buildCompactSlotDigest,
  classifyProviderError,
  executeWithModelFallback,
  getActiveModelIdentifier,
  isDailyQuotaExhausted,
  normalizeAnalysisPayload,
  resetModelCooldownForTest,
} from './aiAnalyst.ts';
import { createInitialSession } from '../src/shared/scoringEngine.ts';

const SAMPLE_DAILY_QUOTA_ERR =
  '{"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details. Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: gemini-4-hydrogen, description: Generate content requests per day limit exceeded on Free Tier. Please retry in 15h58m32.442602418s.","status":"RESOURCE_EXHAUSTED"}}';

test('classifies daily free-tier quota exhaustion as QUOTA_EXCEEDED with reset hint', () => {
  assert.equal(isDailyQuotaExhausted(SAMPLE_DAILY_QUOTA_ERR), true);
  const classified = classifyProviderError(new Error(SAMPLE_DAILY_QUOTA_ERR));
  assert.equal(classified.code, 'QUOTA_EXCEEDED');
  assert.equal(classified.statusCode, 429);
  assert.match(classified.userMessage, /~15h 58m/);
  assert.match(classified.userMessage, /Settings > Secrets/);
});

test('classifies burst 429 rate limits without daily quota phrasing as RATE_LIMITED', () => {
  const burstErr = new Error('429 RESOURCE_EXHAUSTED: Too many requests per minute.');
  assert.equal(isDailyQuotaExhausted(burstErr.message), false);
  const classified = classifyProviderError(burstErr);
  assert.equal(classified.code, 'RATE_LIMITED');
  assert.equal(classified.statusCode, 429);
});

test('daily quota exhaustion fails over once to gemini-3.5-flash-lite without wasting primary retries', async () => {
  resetModelCooldownForTest();
  const attemptedModels: string[] = [];

  const { result, modelUsed } = await executeWithModelFallback(
    async (model) => {
      attemptedModels.push(model);
      if (model === ACTIVE_GEMINI_MODEL) {
        throw new Error(SAMPLE_DAILY_QUOTA_ERR);
      }
      return 'ok-from-flash-lite';
    },
    { backoffBaseMs: 5 }
  );

  assert.equal(result, 'ok-from-flash-lite');
  assert.equal(modelUsed, FALLBACK_GEMINI_MODEL);
  // Primary attempted only once (not retried 3 times), then fallback succeeded on 1st try
  assert.deepEqual(attemptedModels, [ACTIVE_GEMINI_MODEL, FALLBACK_GEMINI_MODEL]);
  assert.equal(getActiveModelIdentifier(), FALLBACK_GEMINI_MODEL);

  // Subsequent call during cooldown routes directly to fallback model without hitting exhausted primary
  attemptedModels.length = 0;
  const second = await executeWithModelFallback(
    async (model) => {
      attemptedModels.push(model);
      return 'second-call';
    },
    { backoffBaseMs: 5 }
  );
  assert.equal(second.result, 'second-call');
  assert.deepEqual(attemptedModels, [FALLBACK_GEMINI_MODEL]);
  resetModelCooldownForTest();
});

test('propagates QUOTA_EXCEEDED cleanly when both primary and fallback models hit daily quota', async () => {
  resetModelCooldownForTest();

  await assert.rejects(
    async () => {
      await executeWithModelFallback(
        async () => {
          throw new Error(SAMPLE_DAILY_QUOTA_ERR);
        },
        { backoffBaseMs: 5 }
      );
    },
    (err: unknown) => {
      assert.ok(err instanceof AiServiceError);
      assert.equal(err.code, 'QUOTA_EXCEEDED');
      assert.equal(err.statusCode, 429);
      return true;
    }
  );
  resetModelCooldownForTest();
});

test('transient 503 failure still retries bounded times and succeeds on recovery', async () => {
  resetModelCooldownForTest();
  let calls = 0;

  const { result, modelUsed } = await executeWithModelFallback(
    async () => {
      calls++;
      if (calls < 2) {
        throw new Error('503 Service Unavailable');
      }
      return 'recovered';
    },
    { backoffBaseMs: 5 }
  );

  assert.equal(calls, 2);
  assert.equal(result, 'recovered');
  assert.equal(modelUsed, ACTIVE_GEMINI_MODEL);
});

test('buildCompactSlotDigest encodes all 8 slots concisely and omits verbose JSON', () => {
  const session = createInitialSession('test_compact');
  const digest = buildCompactSlotDigest(session.slots);
  const lines = digest.split('\n');
  assert.equal(lines.length, 8);
  assert.match(lines[0], /^goal\(w=0\.2,Missing\):/);
  assert.match(lines[7], /^success_metrics\(w=0\.05,Missing\):/);
});

test('normalizeAnalysisPayload caps quick_choices at 3 and backfills evidenceQuote', () => {
  const session = createInitialSession('test_norm');
  const normalized = normalizeAnalysisPayload(
    {
      intent: 'create_site',
      understanding: 'Building a modern freelancing website.',
      evidence: [{ slot: 'goal', quote: 'modern website for freelancing' }],
      next_question: {
        text: 'Which core services should the site feature?',
        target_slot: 'scope',
        quick_choices: [
          'Design, video editing & branding',
          'Web development & consulting',
          'Full creative studio showcase',
          'Should be sliced out',
        ],
      },
      slot_updates: [
        {
          slotId: 'goal',
          operation: 'set',
          status: 'Confirmed',
          value: 'Launch a modern freelancing business website',
        },
      ],
    },
    session
  );

  assert.equal(normalized.next_question.target_slot, 'scope');
  assert.deepEqual(normalized.next_question.quick_choices, [
    'Design, video editing & branding',
    'Web development & consulting',
    'Full creative studio showcase',
  ]);
  assert.equal(normalized.slot_updates[0].evidenceQuote, 'modern website for freelancing');
});
