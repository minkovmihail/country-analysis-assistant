
import { Routes } from '@angular/router';
import { AnalysisPage } from './features/analysis/analysis-page/analysis-page';

export const routes: Routes = [
  {
    path: '',
    component: AnalysisPage,
  },
  {
    path: '**',
    redirectTo: '',
  },
];
