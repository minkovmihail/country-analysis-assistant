
import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { Priority } from '../../../core/models/api.models';

@Component({
  selector: 'app-priorities-review',
  standalone: true,
  templateUrl: './priorities-review.html',
  styleUrl: './priorities-review.scss',
})
export class PrioritiesReview {
  @Input() priorities: Priority[] = [];
  @Input() disabled = false;

  @Output() update = new EventEmitter<{ id: string; text: string }>();
  @Output() remove = new EventEmitter<string>();
  @Output() approve = new EventEmitter<void>();

  onTextChange(id: string, event: Event): void {
    const target = event.target as HTMLInputElement;
    this.update.emit({ id, text: target.value });
  }

  onApprove(): void {
    if (
      this.disabled ||
      this.priorities.length === 0 ||
      this.priorities.some((priority) => !priority.text.trim())
    ) {
      return;
    }

    this.approve.emit();
  }
}
