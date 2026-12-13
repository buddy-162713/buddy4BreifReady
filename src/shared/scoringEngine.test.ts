import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySlotUpdates,
  buildFallbackBriefFromSlots,
  calculateConfidenceFormula,
  calculateWeightedCompleteness,
  checkStopCondition,
  createInitialSession,
  createInitialSlots,
  rankQuestionPriorities,
} from './scoringEngine.ts';

test('confidence formula matches exact weighted coefficients 0.5/0.3/0.2', () => {
  const c = calculateConfidenceFormula(0.9, 0.8, 1.0);
  // 0.5*0.9 + 0.3*0.8 + 0.2*1.0 = 0.45 + 0.24 + 0.20 = 0.89
  assert.equal(c, 0.89);
});

test('initial slots start at 0 confidence and stop condition is false', () => {
  const slots = createInitialSlots();
  const completeness = calculateWeightedCompleteness(slots);
  const stop = checkStopCondition(slots);
  assert.equal(completeness, 0);
  assert.equal(stop.minCoreConfidence, 0);
  assert.equal(stop.isReady, false);
});

test('conversational memory supports multi-item append and selective removal', () => {
  const session = createInitialSession('sess_test_1');
  const t1 = new Date().toISOString();

  // Turn 1: three services and two audiences
  const step1 = applySlotUpdates(
    session.slots,
    [
      {
        slotId: 'scope',
        operation: 'append',
        status: 'Confirmed',
        items: ['Graphic design', 'Video editing', 'Social media management'],
        value: 'Graphic design, Video editing, Social media management',
        evidenceQuote: 'We provide graphic design, video editing and social media management.',
      },
      {
        slotId: 'audience',
        operation: 'append',
        status: 'Confirmed',
        items: ['Startups', 'Small businesses'],
        value: 'Startups, Small businesses',
        evidenceQuote: 'Our target customers are startups and small businesses.',
      },
    ],
    1,
    'We provide graphic design, video editing and social media management. Our target customers are startups and small businesses.',
    t1
  );

  assert.deepEqual(step1.slots.scope.items, [
    'Graphic design',
    'Video editing',
    'Social media management',
  ]);
  assert.deepEqual(step1.slots.audience.items, ['Startups', 'Small businesses']);

  // Turn 2: remove only video editing
  const step2 = applySlotUpdates(
    step1.slots,
    [
      {
        slotId: 'scope',
        operation: 'remove',
        removeItems: ['Video editing'],
        evidenceQuote: 'Actually remove video editing.',
      },
    ],
    2,
    'Actually remove video editing.',
    t1
  );

  assert.deepEqual(step2.slots.scope.items, [
    'Graphic design',
    'Social media management',
  ]);
  assert.deepEqual(step2.slots.audience.items, ['Startups', 'Small businesses']);
  assert.equal(step2.corrections.length, 1);
  assert.equal(step2.corrections[0].type, 'removal');
});

test('assumptions without user evidence cannot be marked Confirmed', () => {
  const slots = createInitialSlots();
  const res = applySlotUpdates(
    slots,
    [
      {
        slotId: 'budget',
        operation: 'set',
        status: 'Confirmed',
        value: '$5,000 estimate',
        // no evidenceQuote!
      },
    ],
    1,
    'Build a website',
    new Date().toISOString()
  );
  assert.equal(res.slots.budget.status, 'Unclear');
  assert.ok(res.slots.budget.confidence <= 0.65);
});

test('stop condition triggers only when C >= 0.85 and min(goal, scope, deliverables) >= 0.60', () => {
  const slots = createInitialSlots();
  const allConfirmed = applySlotUpdates(
    slots,
    [
      { slotId: 'goal', operation: 'set', status: 'Confirmed', value: 'Launch freelance agency site to capture client leads', items: ['Lead capture', 'Portfolio showcase'], evidenceQuote: 'Launch freelance agency site to capture leads' },
      { slotId: 'audience', operation: 'set', status: 'Confirmed', value: 'Startups and small businesses', items: ['Startups', 'Small businesses'], evidenceQuote: 'Startups and small businesses' },
      { slotId: 'scope', operation: 'set', status: 'Confirmed', value: 'Graphic design and social media management showcase with inquiry form', items: ['Graphic design', 'Social media management', 'Contact form'], evidenceQuote: 'Graphic design and social media management' },
      { slotId: 'deliverables', operation: 'set', status: 'Confirmed', value: 'Responsive React site, CMS portfolio, contact form', items: ['Responsive site', 'CMS portfolio', 'Inquiry form'], evidenceQuote: 'Responsive website and inquiry form' },
      { slotId: 'constraints', operation: 'set', status: 'Confirmed', value: 'Modern dark aesthetic, WCAG AA accessible, fast mobile load', items: ['Modern dark aesthetic', 'WCAG AA'], evidenceQuote: 'Modern aesthetic and fast mobile' },
      { slotId: 'budget', operation: 'set', status: 'Confirmed', value: '$4,500 fixed budget', items: ['$4,500'], evidenceQuote: 'Budget is $4,500' },
      { slotId: 'timeline', operation: 'set', status: 'Confirmed', value: '6 weeks to launch', items: ['6 weeks'], evidenceQuote: 'Launch in 6 weeks' },
      { slotId: 'success_metrics', operation: 'set', status: 'Confirmed', value: '15 qualified inquiries per month', items: ['15 qualified inquiries/month'], evidenceQuote: '15 qualified inquiries per month' },
    ],
    1,
    'Full confirmed project details',
    new Date().toISOString()
  ).slots;

  const stop = checkStopCondition(allConfirmed);
  assert.ok(stop.completeness >= 0.85, `Expected >= 0.85, got ${stop.completeness}`);
  assert.ok(stop.minCoreConfidence >= 0.60);
  assert.equal(stop.isReady, true);
});

test('question priority ranks missing high-weight categories ahead of low-weight ones', () => {
  const slots = createInitialSlots();
  const ranked = rankQuestionPriorities(slots);
  assert.equal(ranked[0].id, 'goal'); // w=0.20 * 1 * 0.95 = 0.19
  assert.equal(ranked[ranked.length - 1].id, 'success_metrics'); // w=0.05 * 1 * 0.75 = 0.0375
});

test('fallback brief preserves missing fields as To be confirmed without fabricating', () => {
  const session = createInitialSession('sess_brief_1');
  session.originalRequest = 'Build a modern website for our freelancing business.';
  const brief = buildFallbackBriefFromSlots(session);
  assert.equal(brief.budget, 'To be confirmed');
  assert.equal(brief.timeline, 'To be confirmed');
  assert.ok(brief.unresolvedQuestions.includes('Budget'));
});

test('removal with compound value string and update.value preserves remaining items cleanly', () => {
  const slots = createInitialSlots();
  const t1 = new Date().toISOString();

  // Simulate compound string with embedded [Evidence: ...] tag from LLM
  const step1 = applySlotUpdates(
    slots,
    [
      {
        slotId: 'scope',
        operation: 'set',
        status: 'Confirmed',
        value:
          'Services showcased: Graphic design, video editing and social media management [Evidence: "We provide graphic design, video editing and social media management."]',
        evidenceQuote: 'We provide graphic design, video editing and social media management.',
      },
    ],
    1,
    'We provide graphic design, video editing and social media management.',
    t1
  );

  // LLM emits remove with removeItems AND remaining summary in value
  const step2 = applySlotUpdates(
    step1.slots,
    [
      {
        slotId: 'scope',
        operation: 'remove',
        removeItems: ['video editing'],
        value: 'Services showcased: Graphic design and social media management',
        evidenceQuote: 'Actually remove video editing.',
      },
    ],
    2,
    'Actually remove video editing.',
    t1
  );

  assert.deepEqual(step2.slots.scope.items, ['Graphic design', 'social media management']);
  assert.ok(!step2.slots.scope.value.includes('Evidence:'));
  assert.ok(!step2.slots.scope.value.toLowerCase().includes('video editing'));
});
