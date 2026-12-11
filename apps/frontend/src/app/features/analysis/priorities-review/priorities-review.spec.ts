import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComponentRef } from '@angular/core';
import { PrioritiesReview } from './priorities-review';
import type { Priority } from '../../../core/models/api.models';

describe('PrioritiesReview', () => {
  let component: PrioritiesReview;
  let fixture: ComponentFixture<PrioritiesReview>;
  let componentRef: ComponentRef<PrioritiesReview>;

  const priorities: Priority[] = [
    { id: 'p1', text: 'Expand logistics hubs' },
    { id: 'p2', text: 'Hire local compliance team' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrioritiesReview],
    }).compileComponents();

    fixture = TestBed.createComponent(PrioritiesReview);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should default to empty priorities and enabled state', () => {
    expect(component.priorities).toEqual([]);
    expect(component.disabled).toBe(false);
  });

  describe('rendering', () => {
    beforeEach(() => {
      componentRef.setInput('priorities', priorities);
      fixture.detectChanges();
    });

    it('should render one input and one remove button per priority, numbered from 1', () => {
      const root = fixture.nativeElement as HTMLElement;
      const inputs = root.querySelectorAll<HTMLInputElement>('input[type="text"]');
      const buttons = root.querySelectorAll<HTMLButtonElement>('.priority__remove');

      expect(inputs.length).toBe(2);
      expect(buttons.length).toBe(2);
      expect(inputs[0].value).toBe('Expand logistics hubs');
      expect(inputs[1].value).toBe('Hire local compliance team');
      expect(buttons[0].textContent?.trim()).toBe('Remove');
      expect(buttons[0].getAttribute('aria-label')).toBe('Remove priority 1');
      expect(buttons[1].getAttribute('aria-label')).toBe('Remove priority 2');
    });

    it('should show the correct pluralized count', () => {
      const footer: HTMLElement = fixture.nativeElement.querySelector('.review__footer span');
      expect(footer.textContent).toContain('2 priorities');

      componentRef.setInput('priorities', [priorities[0]]);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.review__footer span').textContent).toContain('1 priority');
    });

    it('should disable inputs and remove buttons when disabled', () => {
      componentRef.setInput('disabled', true);
      fixture.detectChanges();

      const root = fixture.nativeElement as HTMLElement;
      const inputs = root.querySelectorAll<HTMLInputElement>('input[type="text"]');
      const buttons = root.querySelectorAll<HTMLButtonElement>('.priority__remove');

      expect(inputs[0].disabled).toBe(true);
      expect(buttons[0].disabled).toBe(true);
    });

    it('should render the empty message when there are no priorities', () => {
      componentRef.setInput('priorities', []);
      fixture.detectChanges();

      const empty: HTMLElement = fixture.nativeElement.querySelector('.review__empty');
      expect(empty).toBeTruthy();
      expect(empty.textContent).toContain('No priorities remain');
      expect(fixture.nativeElement.querySelectorAll('input[type="text"]').length).toBe(0);
    });

    it('should disable the approve button when there are no priorities', () => {
      componentRef.setInput('priorities', []);
      fixture.detectChanges();

      const approve: HTMLButtonElement = fixture.nativeElement.querySelector('.review__approve');
      expect(approve.disabled).toBe(true);
    });

    it('should disable the approve button when a priority text is blank', () => {
      componentRef.setInput('priorities', [{ id: 'p1', text: '   ' }, priorities[1]]);
      fixture.detectChanges();

      const approve: HTMLButtonElement = fixture.nativeElement.querySelector('.review__approve');
      expect(approve.disabled).toBe(true);
    });

    it('should enable the approve button when all priorities have text', () => {
      const approve: HTMLButtonElement = fixture.nativeElement.querySelector('.review__approve');
      expect(approve.disabled).toBe(false);
    });
  });

  describe('onTextChange', () => {
    it('should emit update with the id and current input value', () => {
      const emit = vi.spyOn(component.update, 'emit');
      const input: HTMLInputElement = fixture.nativeElement.ownerDocument.createElement('input');
      input.value = 'Edited priority';

      const event = new Event('change');
      Object.defineProperty(event, 'target', { value: input });
      component.onTextChange('p1', event);

      expect(emit).toHaveBeenCalledWith({ id: 'p1', text: 'Edited priority' });
    });
  });

  describe('remove output', () => {
    it('should emit the priority id when the remove button is clicked', () => {
      componentRef.setInput('priorities', priorities);
      fixture.detectChanges();
      const emit = vi.spyOn(component.remove, 'emit');

      const button: HTMLButtonElement = fixture.nativeElement.querySelectorAll('.priority__remove')[1];
      button.click();

      expect(emit).toHaveBeenCalledWith('p2');
    });
  });

  describe('onApprove', () => {
    beforeEach(() => {
      componentRef.setInput('priorities', priorities);
      fixture.detectChanges();
    });

    it('should emit approve when priorities are valid', () => {
      const emit = vi.spyOn(component.approve, 'emit');
      component.onApprove();
      expect(emit).toHaveBeenCalledOnce();
    });

    it('should not emit approve when disabled', () => {
      const emit = vi.spyOn(component.approve, 'emit');
      componentRef.setInput('disabled', true);
      component.onApprove();
      expect(emit).not.toHaveBeenCalled();
    });

    it('should not emit approve when priorities are empty', () => {
      const emit = vi.spyOn(component.approve, 'emit');
      componentRef.setInput('priorities', []);
      component.onApprove();
      expect(emit).not.toHaveBeenCalled();
    });

    it('should not emit approve when any priority text is only whitespace', () => {
      const emit = vi.spyOn(component.approve, 'emit');
      componentRef.setInput('priorities', [{ id: 'p1', text: 'Valid' }, { id: 'p2', text: '\t ' }]);
      component.onApprove();
      expect(emit).not.toHaveBeenCalled();
    });

    it('should emit approve when the rendered approve button is clicked', () => {
      const emit = vi.spyOn(component.approve, 'emit');
      const approve: HTMLButtonElement = fixture.nativeElement.querySelector('.review__approve');
      approve.click();
      expect(emit).toHaveBeenCalledOnce();
    });
  });
});
