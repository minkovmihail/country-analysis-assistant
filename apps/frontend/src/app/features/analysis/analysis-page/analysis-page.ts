
import { Component, inject } from '@angular/core';
import { AnalysisFacade } from '../analysis.facade';
import { BriefingEditor } from '../briefing-editor/briefing-editor';
import { PrioritiesReview } from '../priorities-review/priorities-review';
import { MarkdownPipe } from '../../../core/pipes/markdown.pipe';

@Component({
  selector: 'app-analysis-page',
  standalone: true,
  imports: [BriefingEditor, PrioritiesReview, MarkdownPipe],
  templateUrl: './analysis-page.html',
  styleUrl: './analysis-page.scss',
})
export class AnalysisPage {
  readonly facade = inject(AnalysisFacade);

  onAnalyze(briefing: string): void {
    void this.facade.analyze(briefing);
  }

  cancelRun(): void {
    this.facade.cancelRun();
  }

  generateRecommendations(): void {
    void this.facade.generateRecommendations();
  }

  onPriorityUpdate(change: { id: string; text: string }): void {
    this.facade.updatePriority(change.id, change.text);
  }

  onPriorityRemove(id: string): void {
    this.facade.removePriority(id);
  }

  onApprovePriorities(): void {
    this.facade.approvePriorities();
  }

}
