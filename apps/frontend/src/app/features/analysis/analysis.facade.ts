
import { Injectable, inject, signal } from '@angular/core';
import type {
  ConversationMessage,
  Priority,
  StreamEvent,
} from '../../core/models/api.models';
import { SseClientService } from '../../core/services/sse-client.service';
import type {
  AnalysisState,
  GenerationStats,
} from './analysis.models';

const initialState: AnalysisState = {
  stage: 'briefing',
  status: 'idle',
  briefing: '',
  steps: [],
  priorities: [],
  messages: [],
  error: null,
  runId: null,
  generationStats: null,
};

@Injectable({
  providedIn: 'root',
})
export class AnalysisFacade {
  private readonly sseClient = inject(SseClientService);

  private readonly _state = signal<AnalysisState>(initialState);
  readonly state = this._state.asReadonly();

  private abortController: AbortController | null = null;

  setBriefing(briefing: string): void {
    this._state.update((state) => ({
      ...state,
      briefing,
    }));
  }

  async analyze(briefing: string): Promise<void> {
    if (!briefing.trim()) {
      this.setError('Please enter a briefing before starting.');
      return;
    }

    this.abortController?.abort();

    const runId = crypto.randomUUID();
    const controller = new AbortController();

    this.abortController = controller;
    this.setBriefing(briefing);
    this.beginAnalysis(runId);

    try {
      for await (const event of this.sseClient.stream(
        '/api/analyze',
        { runId, briefing },
        controller.signal,
      )) {
        this.ensureCurrentRun(controller, runId);
        this.handleAnalysisEvent(event);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        this.setError(this.errorMessage(error, 'The analysis failed.'));
      }
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
    }
  }

  async generateRecommendations(): Promise<void> {
    const state = this._state();

    if (state.stage !== 'recommendations' || state.status === 'running') {
      return;
    }

    await this.runGeneration([]);
  }

  cancelRun(): void {
    this.abortController?.abort();
    this.abortController = null;

    this._state.update((state) => ({
      ...state,
      status: 'idle',
      messages: [],
      error: null,
    }));
  }

  beginAnalysis(runId: string): void {
    this._state.update((state) => ({
      ...state,
      stage: 'briefing',
      status: 'running',
      steps: [],
      priorities: [],
      messages: [],
      error: null,
      runId,
      generationStats: null,
    }));
  }

  setPriorities(priorities: Priority[]): void {
    this._state.update((state) => ({
      ...state,
      stage: 'priorities',
      priorities,
    }));
  }

  updatePriority(id: string, text: string): void {
    this._state.update((state) => ({
      ...state,
      priorities: state.priorities.map((priority) =>
        priority.id === id ? { ...priority, text } : priority,
      ),
    }));
  }

  removePriority(id: string): void {
    this._state.update((state) => ({
      ...state,
      priorities: state.priorities.filter(
        (priority) => priority.id !== id,
      ),
    }));
  }

  approvePriorities(): void {
    this._state.update((state) => ({
      ...state,
      stage: 'recommendations',
    }));
  }

  setError(message: string): void {
    this._state.update((state) => ({
      ...state,
      status: 'failed',
      error: message,
    }));
  }

  reset(): void {
    this.cancelRun();
    this._state.set(initialState);
  }

  private async runGeneration(
    messages: ConversationMessage[],
  ): Promise<void> {
    const runId = crypto.randomUUID();
    const controller = new AbortController();

    this.abortController?.abort();
    this.abortController = controller;

    const request = {
      runId,
      briefing: this._state().briefing,
      priorities: this._state().priorities,
      messages,
    };

    this._state.update((state) => ({
      ...state,
      status: 'running',
      messages,
      error: null,
      runId,
      generationStats: null,
    }));

    try {
      for await (const event of this.sseClient.stream(
        '/api/generate',
        request,
        controller.signal,
      )) {
        this.ensureCurrentRun(controller, runId);
        this.handleGenerationEvent(event);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        this.setError(
          this.errorMessage(error, 'The recommendations could not be generated.'),
        );
      }
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
    }
  }

  private handleAnalysisEvent(event: StreamEvent): void {
    const payload = this.asRecord(event.payload);

    switch (event.type) {
      case 'step.started': {
        if (
          typeof payload['stepId'] !== 'string' ||
          typeof payload['label'] !== 'string'
        ) {
          throw new Error('Invalid step.started event.');
        }

        this._state.update((state) => ({
          ...state,
          steps: [
            ...state.steps.filter(
              (step) => step.stepId !== payload['stepId'],
            ),
            {
              stepId: payload['stepId'] as string,
              label: payload['label'] as string,
              status: 'running',
            },
          ],
        }));
        break;
      }

      case 'step.completed': {
        if (
          typeof payload['stepId'] !== 'string' ||
          typeof payload['summary'] !== 'string'
        ) {
          throw new Error('Invalid step.completed event.');
        }

        this._state.update((state) => ({
          ...state,
          steps: state.steps.map((step) =>
            step.stepId === payload['stepId']
              ? {
                  ...step,
                  status: 'completed',
                  summary: payload['summary'] as string,
                }
              : step,
          ),
        }));
        break;
      }

      case 'priorities.proposed': {
        const priorities = payload['priorities'];

        if (
          !Array.isArray(priorities) ||
          !priorities.every(
            (priority) =>
              this.isRecord(priority) &&
              typeof priority['id'] === 'string' &&
              typeof priority['text'] === 'string',
          )
        ) {
          throw new Error('Invalid priorities.proposed event.');
        }

        this.setPriorities(priorities as Priority[]);
        break;
      }

      case 'run.completed':
        this._state.update((state) => ({
          ...state,
          status: 'completed',
        }));
        break;

      case 'run.failed':
        this.setError(
          typeof payload['message'] === 'string'
            ? payload['message']
            : 'The analysis failed.',
        );
        break;

      default:
        throw new Error(
          `Unexpected event during analysis: ${event.type}`,
        );
    }
  }

  private handleGenerationEvent(event: StreamEvent): void {
    const payload = this.asRecord(event.payload);

    switch (event.type) {
      case 'response.delta': {
        if (typeof payload['text'] !== 'string' || !payload['text']) {
          throw new Error('Invalid response.delta event.');
        }

        this._state.update((state) => {
          const messages = [...state.messages];
          const lastMessage = messages[messages.length - 1];

          if (lastMessage?.role === 'assistant') {
            messages[messages.length - 1] = {
              ...lastMessage,
              content: lastMessage.content + payload['text'],
            };
          } else {
            messages.push({
              role: 'assistant',
              content: payload['text'] as string,
            });
          }

          return { ...state, messages };
        });
        break;
      }

      case 'run.completed': {
        const stats = payload as Partial<GenerationStats>;

        if (
          typeof stats.completionTokens !== 'number' ||
          typeof stats.generationDurationMs !== 'number' ||
          typeof stats.tokensPerSecond !== 'number' ||
          !Number.isFinite(stats.completionTokens) ||
          !Number.isFinite(stats.generationDurationMs) ||
          !Number.isFinite(stats.tokensPerSecond)
        ) {
          throw new Error('Invalid generation statistics.');
        }

        this._state.update((state) => ({
          ...state,
          status: 'completed',
          generationStats: {
            completionTokens: stats.completionTokens || 0,
            generationDurationMs: stats.generationDurationMs || 0,
            tokensPerSecond: stats.tokensPerSecond || 0,
          },
        }));

        break;
      }

      case 'run.failed':
        this.setError(
          typeof payload['message'] === 'string'
            ? payload['message']
            : 'The recommendations could not be generated.',
        );
        break;

      default:
        throw new Error(
          `Unexpected event during generation: ${event.type}`,
        );
    }
  }

  private ensureCurrentRun(
    controller: AbortController,
    runId: string,
  ): void {
    if (
      controller.signal.aborted ||
      this.abortController !== controller ||
      this._state().runId !== runId
    ) {
      throw new DOMException('The run is no longer active.', 'AbortError');
    }
  }

  private errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
  }

  private asRecord(value: unknown): Record<string, unknown> {
    if (!this.isRecord(value)) {
      throw new Error('Invalid event payload.');
    }

    return value;
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
