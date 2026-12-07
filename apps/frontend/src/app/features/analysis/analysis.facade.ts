
import { Injectable, signal, inject } from '@angular/core';
import type {
  Priority,
  StreamEvent,
} from '../../core/models/api.models';
import { SseClientService } from '../../core/services/sse-client.service';
import type { AnalysisState } from './analysis.models';

const initialState: AnalysisState = {
  stage: 'briefing',
  status: 'idle',
  briefing: '',
  steps: [],
  priorities: [],
  messages: [],
  error: null,
  runId: null,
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
        if (event.runId !== runId) {
          throw new Error('Received an event for an unexpected run.');
        }

        this.handleAnalysisEvent(event);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        this.setError(
          error instanceof Error
            ? error.message
            : 'The analysis could not be completed.',
        );
      }
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
    }
  }

  cancelAnalysis(): void {
    this.abortController?.abort();
    this.abortController = null;

    this._state.update((state) => ({
      ...state,
      status: 'idle',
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

  setError(message: string): void {
    this._state.update((state) => ({
      ...state,
      status: 'failed',
      error: message,
    }));
  }

  reset(): void {
    this.abortController?.abort();
    this.abortController = null;
    this._state.set(initialState);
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
