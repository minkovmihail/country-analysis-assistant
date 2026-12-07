
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-briefing-editor',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './briefing-editor.html',
  styleUrl: './briefing-editor.scss',
})
export class BriefingEditor {
  @Input() disabled = false;
  @Output() analyze = new EventEmitter<string>();

  briefing = '';

  onSubmit(): void {
    const value = this.briefing.trim();

    if (!value || this.disabled) {
      return;
    }

    this.analyze.emit(value);
  }
}
