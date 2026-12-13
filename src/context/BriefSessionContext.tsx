import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createInitialSession } from '../shared/scoringEngine';
import type { BriefSession, HealthResponse, ProjectBrief } from '../shared/types';

const STORAGE_SESSION_KEY = 'b4br_active_session_id';

export interface AnalysisErrorState {
  message: string;
  code: string;
  retryable: boolean;
}

interface BriefSessionContextValue {
  session: BriefSession;
  health: HealthResponse | null;
  isAnalyzing: boolean;
  isGeneratingBrief: boolean;
  error: AnalysisErrorState | null;
  pendingMessage: string;
  setPendingMessage: (msg: string) => void;
  clearError: () => void;
  analyzeMessage: (message: string) => Promise<boolean>;
  retryLastMessage: () => Promise<boolean>;
  generateBriefNow: () => Promise<boolean>;
  updateBrief: (updates: Partial<ProjectBrief>, saveVersion?: boolean) => Promise<boolean>;
  resetSession: () => Promise<void>;
  refreshHealth: (probe?: boolean) => Promise<void>;
  scrollToSection: (sectionId: string) => void;
}

const BriefSessionContext = createContext<BriefSessionContextValue | null>(null);

export function BriefSessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<BriefSession>(() =>
    createInitialSession('b4br_bootstrap')
  );
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [error, setError] = useState<AnalysisErrorState | null>(null);
  const [pendingMessage, setPendingMessage] = useState('');
  const [lastFailedMessage, setLastFailedMessage] = useState('');

  const refreshHealth = useCallback(async (probe = false) => {
    try {
      const res = await fetch(`/api/health${probe ? '?probe=1' : ''}`);
      if (!res.ok) return;
      const data = (await res.json()) as HealthResponse;
      setHealth(data);
    } catch {
      // keep silent in header; workspace/health modal displays diagnostics cleanly
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      await refreshHealth(false);
      try {
        const storedId = localStorage.getItem(STORAGE_SESSION_KEY);
        if (storedId) {
          const res = await fetch(`/api/sessions/${encodeURIComponent(storedId)}`);
          if (res.ok) {
            const data = (await res.json()) as { session: BriefSession };
            if (active && data.session) {
              setSession(data.session);
              return;
            }
          }
        }
        const createRes = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        if (createRes.ok) {
          const data = (await createRes.json()) as { session: BriefSession };
          if (active && data.session) {
            localStorage.setItem(STORAGE_SESSION_KEY, data.session.id);
            setSession(data.session);
          }
        }
      } catch {
        // Fallback bootstrap session remains usable until next server call
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [refreshHealth]);

  const clearError = useCallback(() => setError(null), []);

  const analyzeMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      const trimmed = rawText.trim();
      if (!trimmed) {
        setError({
          message: 'Please describe your project idea or answer the question before submitting.',
          code: 'EMPTY_MESSAGE',
          retryable: false,
        });
        return false;
      }

      setIsAnalyzing(true);
      setError(null);
      setPendingMessage(trimmed);

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId:
              session.id === 'b4br_bootstrap' ? undefined : session.id,
            message: trimmed,
          }),
        });

        const payload = (await res.json().catch(() => null)) as
          | { session?: BriefSession; error?: string; code?: string; retryable?: boolean }
          | null;

        if (!res.ok || !payload?.session) {
          setLastFailedMessage(trimmed);
          setError({
            message:
              payload?.error ||
              'Network error while contacting the analysis service. Your message was preserved—please retry.',
            code: payload?.code || `HTTP_${res.status}`,
            retryable: payload?.retryable ?? true,
          });
          return false;
        }

        localStorage.setItem(STORAGE_SESSION_KEY, payload.session.id);
        setSession(payload.session);
        setPendingMessage('');
        setLastFailedMessage('');
        return true;
      } catch {
        setLastFailedMessage(trimmed);
        setError({
          message:
            'Network error while contacting the analysis service. Your original message is preserved—please check your connection and retry.',
          code: 'NETWORK_ERROR',
          retryable: true,
        });
        return false;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [session.id]
  );

  const retryLastMessage = useCallback(async (): Promise<boolean> => {
    const target = lastFailedMessage || pendingMessage;
    if (!target.trim()) return false;
    return analyzeMessage(target);
  }, [analyzeMessage, lastFailedMessage, pendingMessage]);

  const generateBriefNow = useCallback(async (): Promise<boolean> => {
    if (!session.originalRequest && session.messages.length === 0) {
      setError({
        message: 'Start a project conversation first before generating a brief.',
        code: 'NO_REQUEST_YET',
        retryable: false,
      });
      return false;
    }

    setIsGeneratingBrief(true);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${encodeURIComponent(session.id)}/brief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const payload = (await res.json().catch(() => null)) as
        | { session?: BriefSession; error?: string; code?: string; retryable?: boolean }
        | null;

      if (!res.ok || !payload?.session) {
        setError({
          message: payload?.error || 'Could not generate project brief. Please retry.',
          code: payload?.code || `HTTP_${res.status}`,
          retryable: payload?.retryable ?? true,
        });
        return false;
      }
      setSession(payload.session);
      return true;
    } catch {
      setError({
        message: 'Network error while generating the project brief. Please retry.',
        code: 'NETWORK_ERROR',
        retryable: true,
      });
      return false;
    } finally {
      setIsGeneratingBrief(false);
    }
  }, [session.id, session.messages.length, session.originalRequest]);

  const updateBrief = useCallback(
    async (updates: Partial<ProjectBrief>, saveVersion = false): Promise<boolean> => {
      try {
        const res = await fetch(`/api/sessions/${encodeURIComponent(session.id)}/brief`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ brief: updates, saveVersion }),
        });
        if (!res.ok) return false;
        const payload = (await res.json()) as { session: BriefSession };
        if (payload.session) {
          setSession(payload.session);
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [session.id]
  );

  const resetSession = useCallback(async () => {
    setError(null);
    setPendingMessage('');
    setLastFailedMessage('');
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const payload = (await res.json()) as { session: BriefSession };
        localStorage.setItem(STORAGE_SESSION_KEY, payload.session.id);
        setSession(payload.session);
        return;
      }
    } catch {
      // fall through to local clean session
    }
    const localFresh = createInitialSession(`b4br_${Date.now().toString(36)}`);
    localStorage.setItem(STORAGE_SESSION_KEY, localFresh.id);
    setSession(localFresh);
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  return (
    <BriefSessionContext.Provider
      value={{
        session,
        health,
        isAnalyzing,
        isGeneratingBrief,
        error,
        pendingMessage,
        setPendingMessage,
        clearError,
        analyzeMessage,
        retryLastMessage,
        generateBriefNow,
        updateBrief,
        resetSession,
        refreshHealth,
        scrollToSection,
      }}
    >
      {children}
    </BriefSessionContext.Provider>
  );
}

export function useBriefSession() {
  const ctx = useContext(BriefSessionContext);
  if (!ctx) {
    throw new Error('useBriefSession must be used inside BriefSessionProvider');
  }
  return ctx;
}
