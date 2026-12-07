export interface Priority {
  id: string;
  text: string;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AnalyzeRequest {
  runId: string;
  briefing: string;
}

export interface GenerateRequest {
  runId: string;
  briefing: string;
  priorities: Priority[];
  messages: ConversationMessage[];
}

export interface StreamEvent<T = unknown> {
  runId: string;
  seq: number;
  type:
    | 'step.started'
    | 'step.completed'
    | 'priorities.proposed'
    | 'response.delta'
    | 'run.completed'
    | 'run.failed';
  payload: T;
}