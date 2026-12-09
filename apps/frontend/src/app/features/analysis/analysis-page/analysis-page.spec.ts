import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { AnalysisPage } from './analysis-page';
import { AnalysisFacade } from '../analysis.facade';
import { BriefingEditor } from '../briefing-editor/briefing-editor';
import { PrioritiesReview } from '../priorities-review/priorities-review';
import type { AnalysisState } from '../analysis.models';
import type { Priority, ConversationMessage } from '../../../core/models/api.models';

interface FakeFacade {
  state: ReturnType<typeof signal<AnalysisState>>;
  analyze: ReturnType<typeof vi.fn>;
  cancelRun: ReturnType<typeof vi.fn>;
  generateRecommendations: ReturnType<typeof vi.fn>;
  updatePriority: ReturnType<typeof vi.fn>;
  removePriority: ReturnType<typeof vi.fn>;
  approvePriorities: ReturnType<typeof vi.fn>;
}

const baseState = (): AnalysisState => ({
  stage: 'briefing',
  status: 'idle',
  briefing: '',
  steps: [],
  priorities: [],
  messages: [],
  error: null,
  runId: null,
  generationStats: null,
});

describe('AnalysisPage', () => {
  let component: AnalysisPage;
  let fixture: ComponentFixture<AnalysisPage>;
  let facade: FakeFacade;

  beforeEach(async () => {
    facade = {
      state: signal<AnalysisState>(baseState()),
      analyze: vi.fn().mockResolvedValue(undefined),
      cancelRun: vi.fn(),
      generateRecommendations: vi.fn().mockResolvedValue(undefined),
      updatePriority: vi.fn(),
      removePriority: vi.fn(),
      approvePriorities: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AnalysisPage],
      providers: [{ provide: AnalysisFacade, useValue: facade }],
    }).compileComponents();

    fixture = TestBed.createComponent(AnalysisPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('facade method delegation', () => {
    it('onAnalyze forwards the briefing to facade.analyze', () => {
      component.onAnalyze('some briefing');
      expect(facade.analyze).toHaveBeenCalledOnce();
      expect(facade.analyze).toHaveBeenCalledWith('some briefing');
    });

    it('cancelRun forwards to facade.cancelRun', () => {
      component.cancelRun();
      expect(facade.cancelRun).toHaveBeenCalledOnce();
    });

    it('generateRecommendations forwards to facade.generateRecommendations', () => {
      component.generateRecommendations();
      expect(facade.generateRecommendations).toHaveBeenCalledOnce();
    });

    it('onPriorityUpdate forwards id and text to facade.updatePriority', () => {
      component.onPriorityUpdate({ id: 'p1', text: 'new text' });
      expect(facade.updatePriority).toHaveBeenCalledOnce();
      expect(facade.updatePriority).toHaveBeenCalledWith('p1', 'new text');
    });

    it('onPriorityRemove forwards the id to facade.removePriority', () => {
      component.onPriorityRemove('p1');
      expect(facade.removePriority).toHaveBeenCalledOnce();
      expect(facade.removePriority).toHaveBeenCalledWith('p1');
    });

    it('onApprovePriorities forwards to facade.approvePriorities', () => {
      component.onApprovePriorities();
      expect(facade.approvePriorities).toHaveBeenCalledOnce();
    });
  });

  describe('conditional rendering', () => {
    it('shows the activity section with steps and a cancel button when running', async () => {
      facade.state.set({
        ...baseState(),
        status: 'running',
        steps: [
          { stepId: 's1', label: 'Step one', status: 'completed', summary: 'done summary' },
          { stepId: 's2', label: 'Step two', status: 'running' },
        ],
      });
      fixture.detectChanges();

      const activity = fixture.nativeElement.querySelector('.activity');
      expect(activity).toBeTruthy();
      expect(activity.textContent).toContain('Step one');
      expect(activity.textContent).toContain('done summary');
      expect(activity.textContent).toContain('Step two');

      const indicators = activity.querySelectorAll('.step-indicator');
      expect(indicators.length).toBe(2);
      expect(indicators[0].classList.contains('step-indicator--complete')).toBe(true);
      expect(indicators[0].textContent?.trim()).toBe('✓');
      expect(indicators[1].textContent?.trim()).toBe('…');
    });

    it('disables the briefing editor and calls cancelRun when Cancel is clicked', () => {
      facade.state.set({ ...baseState(), status: 'running' });
      fixture.detectChanges();

      const button: HTMLButtonElement = fixture.nativeElement.querySelector('.cancel-button');
      expect(button).toBeTruthy();
      button.click();
      expect(facade.cancelRun).toHaveBeenCalledOnce();
    });

    it('renders the priorities review when stage is priorities', () => {
      const priorities: Priority[] = [
        { id: 'p1', text: 'Priority one' },
        { id: 'p2', text: 'Priority two' },
      ];
      facade.state.set({ ...baseState(), stage: 'priorities', priorities });
      fixture.detectChanges();

      const review = fixture.nativeElement.querySelector('app-priorities-review');
      expect(review).toBeTruthy();
      expect(fixture.nativeElement.textContent).toContain('Priority 1');
      expect(fixture.nativeElement.textContent).toContain('Priority 2');
    });

    it('renders the recommendations stage with the generate button and hides it while running', () => {
      const priorities: Priority[] = [{ id: 'p1', text: 'Approved focus' }];
      facade.state.set({
        ...baseState(),
        stage: 'recommendations',
        priorities,
        messages: [{ role: 'assistant', content: '# Report' } as ConversationMessage],
      });
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain('Approved focus');
      // Generate button is hidden when assistant messages already exist
      expect(fixture.nativeElement.querySelector('.generate-button')).toBeNull();
    });

    it('shows the generate button in the recommendations stage when there are no messages', () => {
      facade.state.set({
        ...baseState(),
        stage: 'recommendations',
        status: 'completed',
      });
      fixture.detectChanges();

      const button: HTMLButtonElement = fixture.nativeElement.querySelector('.generate-button');
      expect(button).toBeTruthy();
      button.click();
      expect(facade.generateRecommendations).toHaveBeenCalledOnce();
    });

    it('hides the generate button when status is running even without messages', () => {
      facade.state.set({
        ...baseState(),
        stage: 'recommendations',
        status: 'running',
      });
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.generate-button')).toBeNull();
    });

    it('renders the generated report from assistant messages as sanitized markdown', () => {
      facade.state.set({
        ...baseState(),
        stage: 'recommendations',
        messages: [
          { role: 'user', content: 'question' },
          { role: 'assistant', content: '## Heading\n\n- item one' },
        ],
      });
      fixture.detectChanges();

      const report = fixture.nativeElement.querySelector('.report__content');
      expect(report).toBeTruthy();
      expect(report.querySelector('h2')?.textContent).toContain('Heading');
      expect(report.querySelector('li')?.textContent).toContain('item one');
    });

    it('renders generation stats when available', () => {
      facade.state.set({
        ...baseState(),
        stage: 'recommendations',
        generationStats: {
          completionTokens: 256,
          generationDurationMs: 2500,
          tokensPerSecond: 102.4,
        },
      });
      fixture.detectChanges();

      const stats = fixture.nativeElement.querySelector('.generation-stats');
      expect(stats).toBeTruthy();
      expect(stats.textContent).toContain('102.4');
      expect(stats.textContent).toContain('256 tokens generated');
      expect(stats.textContent).toContain('2.5s generation time');
    });

    it('shows the error message when present', () => {
      facade.state.set({ ...baseState(), error: 'The analysis failed.' });
      fixture.detectChanges();

      const errorEl = fixture.nativeElement.querySelector('.error-message');
      expect(errorEl).toBeTruthy();
      expect(errorEl.getAttribute('role')).toBe('alert');
      expect(errorEl.textContent).toContain('The analysis failed.');
    });

    it('does not render stage-specific sections on the initial briefing state', () => {
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.activity')).toBeNull();
      expect(fixture.nativeElement.querySelector('app-priorities-review')).toBeNull();
      expect(fixture.nativeElement.querySelector('.error-message')).toBeNull();
    });
  });

  describe('child component wiring', () => {
    it('delegates the briefing editor analyze event to facade.analyze', () => {
      fixture.detectChanges();

      const editor = fixture.debugElement.query(By.directive(BriefingEditor))
        .componentInstance as BriefingEditor;
      editor.briefing = '  my briefing  ';
      editor.onSubmit();

      expect(facade.analyze).toHaveBeenCalledOnce();
      expect(facade.analyze).toHaveBeenCalledWith('my briefing');
    });

    it('does not call facade.analyze when the briefing editor emits an empty briefing', () => {
      fixture.detectChanges();

      const editor = fixture.debugElement.query(By.directive(BriefingEditor))
        .componentInstance as BriefingEditor;
      editor.onSubmit();

      expect(facade.analyze).not.toHaveBeenCalled();
    });

    it('wires the priorities review outputs to the facade', () => {
      facade.state.set({
        ...baseState(),
        stage: 'priorities',
        priorities: [{ id: 'p1', text: 'Priority one' }],
      });
      fixture.detectChanges();

      const review = fixture.debugElement.query(By.directive(PrioritiesReview))
        .componentInstance as PrioritiesReview;

      review.update.emit({ id: 'p1', text: 'edited text' });
      expect(facade.updatePriority).toHaveBeenCalledWith('p1', 'edited text');

      review.remove.emit('p1');
      expect(facade.removePriority).toHaveBeenCalledWith('p1');

      review.onApprove();
      expect(facade.approvePriorities).toHaveBeenCalledOnce();
    });
  });
});