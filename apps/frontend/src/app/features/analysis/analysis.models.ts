
import type {
  ConversationMessage,
  Priority,
} from '../../core/models/api.models';

export type AnalysisStage =
  | 'briefing'
  | 'priorities'
  | 'recommendations';

export type RequestStatus =
  | 'idle'
  | 'running'
  | 'completed'
  | 'failed';

export interface AnalysisStep {
  stepId: string;
  label: string;
  status: 'running' | 'completed';
  summary?: string;
}

export interface AnalysisState {
  stage: AnalysisStage;
  status: RequestStatus;
  briefing: string;
  steps: AnalysisStep[];
  priorities: Priority[];
  messages: ConversationMessage[];
  error: string | null;
  runId: string | null;
  generationStats: GenerationStats | null;
}

export interface GenerationStats {
  completionTokens: number;
  generationDurationMs: number;
  tokensPerSecond: number;
}
