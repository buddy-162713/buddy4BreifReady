export type CategoryId =
  | 'goal'
  | 'audience'
  | 'scope'
  | 'deliverables'
  | 'constraints'
  | 'budget'
  | 'timeline'
  | 'success_metrics';

export type SlotStatus = 'Confirmed' | 'Unclear' | 'Missing';

export interface EvidenceEntry {
  quote: string;
  messageIndex: number;
  timestamp: string;
}

export interface CategorySlot {
  id: CategoryId;
  label: string;
  weight: number;
  value: string;
  items: string[];
  status: SlotStatus;
  selfRating: number;
  specificity: number;
  consistency: number;
  confidence: number;
  answerability: number;
  priority: number;
  supportingEvidence: EvidenceEntry[];
  sourceMessage: string;
  missingDetails: string[];
  clarificationRequirement: string;
  hasContradiction: boolean;
  contradictionNote: string;
}

export interface SlotUpdateOperation {
  slotId: CategoryId;
  operation: 'set' | 'append' | 'remove' | 'mark_unclear';
  status?: SlotStatus;
  value?: string;
  items?: string[];
  removeItems?: string[];
  evidenceQuote?: string;
  missingDetails?: string[];
  clarificationRequirement?: string;
  contradictionNote?: string;
}

export interface StructuredAiAnalysis {
  intent: string;
  understanding: string;
  extracted_requirements: string[];
  confirmed_information: string[];
  unclear_information: string[];
  missing_information: string[];
  evidence: Array<{
    slot: CategoryId;
    quote: string;
  }>;
  next_question: {
    text: string;
    target_slot: CategoryId | '';
    quick_choices?: string[];
  };
  conversation_summary: string;
  needs_human_review: boolean;
  slot_updates: SlotUpdateOperation[];
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  targetSlot?: CategoryId | '';
  quickChoices?: string[];
  analysisSnapshot?: {
    completeness: number;
    understanding: string;
    extractedRequirements: string[];
    confirmedInformation: string[];
    unclearInformation: string[];
    missingInformation: string[];
  };
}

export interface ProjectBrief {
  projectTitle: string;
  executiveSummary: string;
  mainObjective: string;
  targetAudience: string;
  scope: string;
  deliverables: string;
  functionalRequirements: string;
  nonFunctionalRequirements: string;
  constraints: string;
  budget: string;
  timeline: string;
  successCriteria: string;
  confirmedDecisions: string;
  unresolvedQuestions: string;
  risks: string;
  humanReviewChecklist: string;
  generatedAt: string;
  lastEditedAt?: string;
  completenessAtGeneration: number;
  savedVersions: Array<{
    id: string;
    savedAt: string;
    title: string;
    completeness: number;
  }>;
}

export interface CorrectionRecord {
  id: string;
  slotId: CategoryId;
  type: 'removal' | 'override' | 'contradiction';
  description: string;
  timestamp: string;
}

export interface BriefSession {
  id: string;
  createdAt: string;
  updatedAt: string;
  originalRequest: string;
  conversationSummary: string;
  messages: ConversationMessage[];
  slots: Record<CategoryId, CategorySlot>;
  completeness: number;
  minCoreConfidence: number;
  isReadyForBrief: boolean;
  needsHumanReview: boolean;
  highestPrioritySlot: CategoryId | null;
  lastQuestion: {
    text: string;
    targetSlot: CategoryId | '';
    quickChoices?: string[];
  } | null;
  askedSlotsHistory: CategoryId[];
  corrections: CorrectionRecord[];
  brief: ProjectBrief | null;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  appName: string;
  version: string;
  aiConfigured: boolean;
  providerAvailable: boolean;
  providerStatus: string;
  model: string;
  storage: string;
  activeSessions: number;
  timestamp: string;
}
