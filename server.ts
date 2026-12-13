import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  CATEGORY_DEFINITIONS,
  applySlotUpdates,
  checkStopCondition,
  rankQuestionPriorities,
} from './src/shared/scoringEngine.ts';
import type { BriefSession, ConversationMessage, ProjectBrief } from './src/shared/types.ts';
import {
  AiServiceError,
  analyzeConversationTurn,
  checkProviderAvailability,
  composeProjectBriefWithAi,
  getActiveModelIdentifier,
} from './server/aiAnalyst.ts';
import {
  countSessions,
  createSession,
  deleteSession,
  getSession,
  listSessionSummaries,
  saveSession,
} from './server/sessionStore.ts';

const PORT = Number(process.env.PORT || 3000);
const APP_VERSION = '2.0.0';
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Safe CORS headers for preview/production
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // GET /api/health — Safe diagnostic endpoint (never exposes credentials)
  app.get('/api/health', async (req, res) => {
    try {
      const probe = req.query.probe === '1';
      const health = await checkProviderAvailability(probe);
      res.json({
        status: health.aiConfigured && health.providerAvailable ? 'ok' : 'degraded',
        appName: 'buddy4BriefReady',
        version: APP_VERSION,
        aiConfigured: health.aiConfigured,
        providerAvailable: health.providerAvailable,
        providerStatus: health.providerStatus,
        model: getActiveModelIdentifier(),
        storage: 'persistent-file',
        activeSessions: countSessions(),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error('[health] Error checking health:', err instanceof Error ? err.message : err);
      res.status(500).json({
        status: 'degraded',
        appName: 'buddy4BriefReady',
        version: APP_VERSION,
        aiConfigured: false,
        providerAvailable: false,
        providerStatus: 'HEALTH_CHECK_ERROR',
        model: getActiveModelIdentifier(),
        storage: 'persistent-file',
        activeSessions: countSessions(),
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Session listing & lifecycle
  app.get('/api/sessions', (_req, res) => {
    res.json({ sessions: listSessionSummaries() });
  });

  app.post('/api/sessions', (req, res) => {
    const customId = typeof req.body?.id === 'string' ? req.body.id : undefined;
    const session = createSession(customId);
    res.status(201).json({ session });
  });

  app.get('/api/sessions/:id', (req, res) => {
    const session = getSession(req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Session not found.', code: 'SESSION_NOT_FOUND' });
      return;
    }
    res.json({ session });
  });

  app.delete('/api/sessions/:id', (req, res) => {
    const deleted = deleteSession(req.params.id);
    res.json({ deleted });
  });

  // Primary conversational AI requirements analysis endpoint
  app.post('/api/analyze', async (req, res) => {
    try {
      const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';

      if (!rawMessage) {
        res.status(400).json({
          error: 'Please enter a project idea or clarification answer before analyzing.',
          code: 'EMPTY_MESSAGE',
          retryable: false,
        });
        return;
      }
      if (rawMessage.length > 6000) {
        res.status(400).json({
          error: 'Message is too long (maximum 6,000 characters).',
          code: 'MESSAGE_TOO_LONG',
          retryable: false,
        });
        return;
      }

      let session: BriefSession =
        (sessionId ? getSession(sessionId) : null) ?? createSession(sessionId || undefined);

      if (!session.originalRequest) {
        session.originalRequest = rawMessage;
      }

      const now = new Date().toISOString();
      const userMessageIndex = session.messages.length + 1;

      // Run genuine LLM understanding + extraction BEFORE mutating persisted messages
      const analysis = await analyzeConversationTurn(session, rawMessage);

      // Apply deterministic slot updates & conversational memory operations
      const { slots: updatedSlots, corrections } = applySlotUpdates(
        session.slots,
        analysis.slot_updates,
        userMessageIndex,
        rawMessage,
        now
      );

      // Deterministic completeness, stop condition & question priority
      const stopCheck = checkStopCondition(updatedSlots);
      const rankedSlots = rankQuestionPriorities(updatedSlots);
      const topPrioritySlot = rankedSlots[0] ?? null;

      // Guard against asking about an already confirmed slot or repeating the exact previous question
      let chosenQuestionText = analysis.next_question.text;
      let chosenTargetSlot = analysis.next_question.target_slot;

      if (
        chosenTargetSlot &&
        updatedSlots[chosenTargetSlot]?.status === 'Confirmed' &&
        !updatedSlots[chosenTargetSlot]?.hasContradiction
      ) {
        chosenTargetSlot = topPrioritySlot?.id ?? '';
      }

      if (!stopCheck.isReady && (!chosenQuestionText || (session.lastQuestion?.text === chosenQuestionText && topPrioritySlot))) {
        const target = (chosenTargetSlot && updatedSlots[chosenTargetSlot]) || topPrioritySlot;
        if (target) {
          chosenTargetSlot = target.id;
          chosenQuestionText = `Could you clarify the ${target.label.toLowerCase()} for this project — specifically ${target.missingDetails[0] || target.clarificationRequirement}?`;
        }
      }

      const userMsg: ConversationMessage = {
        id: `msg_u_${Date.now()}`,
        role: 'user',
        content: rawMessage,
        timestamp: now,
      };

      const assistantReplyText = stopCheck.isReady
        ? `${analysis.understanding ? `${analysis.understanding}\n\n` : ''}All core project requirements are now clear (${Math.round(
            stopCheck.completeness * 100
          )}% weighted completeness). Your 16-section project brief is ready for review and editing below.`
        : `${analysis.understanding ? `${analysis.understanding}\n\n` : ''}${chosenQuestionText}`;

      const quickChoices = stopCheck.isReady
        ? []
        : (analysis.next_question.quick_choices ?? []).slice(0, 3);

      const assistantMsg: ConversationMessage = {
        id: `msg_a_${Date.now() + 1}`,
        role: 'assistant',
        content: assistantReplyText.trim(),
        timestamp: new Date().toISOString(),
        targetSlot: stopCheck.isReady ? '' : chosenTargetSlot,
        quickChoices,
        analysisSnapshot: {
          completeness: stopCheck.completeness,
          understanding: analysis.understanding,
          extractedRequirements: analysis.extracted_requirements,
          confirmedInformation: analysis.confirmed_information,
          unclearInformation: analysis.unclear_information,
          missingInformation: analysis.missing_information,
        },
      };

      const updatedSession: BriefSession = {
        ...session,
        conversationSummary: analysis.conversation_summary || session.conversationSummary,
        messages: [...session.messages, userMsg, assistantMsg],
        slots: updatedSlots,
        completeness: stopCheck.completeness,
        minCoreConfidence: stopCheck.minCoreConfidence,
        isReadyForBrief: stopCheck.isReady,
        needsHumanReview:
          analysis.needs_human_review ||
          CATEGORY_DEFINITIONS.some((d) => updatedSlots[d.id].hasContradiction),
        highestPrioritySlot: topPrioritySlot?.id ?? null,
        lastQuestion: stopCheck.isReady
          ? null
          : {
              text: chosenQuestionText,
              targetSlot: chosenTargetSlot,
              quickChoices,
            },
        askedSlotsHistory:
          chosenTargetSlot && !stopCheck.isReady
            ? [...session.askedSlotsHistory, chosenTargetSlot]
            : session.askedSlotsHistory,
        corrections: [...session.corrections, ...corrections],
      };

      // If stop condition reached and brief not yet generated, compose brief
      if (stopCheck.isReady && !updatedSession.brief) {
        try {
          updatedSession.brief = await composeProjectBriefWithAi(updatedSession);
        } catch (briefErr) {
          console.warn(
            '[analyze] Brief composition fell back to deterministic builder:',
            briefErr instanceof Error ? briefErr.message : briefErr
          );
          const { buildFallbackBriefFromSlots } = await import('./src/shared/scoringEngine.ts');
          updatedSession.brief = buildFallbackBriefFromSlots(updatedSession);
        }
      }

      const saved = saveSession(updatedSession);
      res.json({ session: saved, analysis });
    } catch (err) {
      if (err instanceof AiServiceError) {
        if (err.code === 'QUOTA_EXCEEDED' || err.code === 'RATE_LIMITED' || err.code === 'AI_NOT_CONFIGURED') {
          console.warn(`[api/analyze] ${err.code}: ${err.userMessage}`);
        } else {
          console.error(`[api/analyze] ${err.code}: ${err.message}`);
        }
        res.status(err.statusCode).json({
          error: err.userMessage,
          code: err.code,
          retryable: err.retryable,
        });
        return;
      }
      console.error('[api/analyze] Unexpected error:', err instanceof Error ? err.message : err);
      res.status(500).json({
        error: 'Unexpected error while analyzing your project request. Please retry.',
        code: 'INTERNAL_ANALYSIS_ERROR',
        retryable: true,
      });
    }
  });

  // Generate or regenerate the 16-section project brief on demand
  app.post('/api/sessions/:id/brief', async (req, res) => {
    const session = getSession(req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Session not found.', code: 'SESSION_NOT_FOUND' });
      return;
    }

    try {
      const brief = await composeProjectBriefWithAi(session);
      const saved = saveSession({ ...session, brief });
      res.json({ session: saved, brief });
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.statusCode).json({
          error: err.userMessage,
          code: err.code,
          retryable: err.retryable,
        });
        return;
      }
      res.status(500).json({
        error: 'Failed to generate project brief. Please retry.',
        code: 'BRIEF_GENERATION_FAILED',
        retryable: true,
      });
    }
  });

  // Save inline user edits & optional snapshot version to the 16-section brief
  app.patch('/api/sessions/:id/brief', (req, res) => {
    const session = getSession(req.params.id);
    if (!session || !session.brief) {
      res.status(404).json({ error: 'Brief not found for this session.' });
      return;
    }

    const updates = req.body?.brief as Partial<ProjectBrief> | undefined;
    const createSnapshot = Boolean(req.body?.saveVersion);

    const nextBrief: ProjectBrief = {
      ...session.brief,
      ...(updates ?? {}),
      lastEditedAt: new Date().toISOString(),
      savedVersions: createSnapshot
        ? [
            {
              id: `ver_${Date.now().toString(36)}`,
              savedAt: new Date().toISOString(),
              title: (updates?.projectTitle ?? session.brief.projectTitle) || 'Saved Brief',
              completeness: session.completeness,
            },
            ...(session.brief.savedVersions ?? []),
          ].slice(0, 12)
        : session.brief.savedVersions ?? [],
    };

    const saved = saveSession({ ...session, brief: nextBrief });
    res.json({ session: saved, brief: nextBrief });
  });

  // Frontend middleware / static serving
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[buddy4BriefReady] Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[buddy4BriefReady] Fatal startup error:', err);
  process.exit(1);
});
