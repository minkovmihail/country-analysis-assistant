
import { Component, inject } from '@angular/core';
import { AnalysisFacade } from '../analysis.facade';
import { BriefingEditor } from '../briefing-editor/briefing-editor';

@Component({
  selector: 'app-analysis-page',
  standalone: true,
  imports: [BriefingEditor],
  templateUrl: './analysis-page.html',
  styleUrl: './analysis-page.scss',
})
export class AnalysisPage {
  readonly facade = inject(AnalysisFacade);

  onAnalyze(briefing: string): void {
    void this.facade.analyze(briefing);
  }

  cancelAnalysis(): void {
    this.facade.cancelAnalysis();
  }
}
