import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BriefingEditor } from './briefing-editor';

describe('BriefingEditor', () => {
  let component: BriefingEditor;
  let fixture: ComponentFixture<BriefingEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BriefingEditor],
    }).compileComponents();

    fixture = TestBed.createComponent(BriefingEditor);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start with an empty briefing', () => {
    expect(component.briefing).toBe('');
  });

  it('should not emit when briefing is empty', () => {
    const emit = vi.spyOn(component.analyze, 'emit');
    component.onSubmit();
    expect(emit).not.toHaveBeenCalled();
  });

  it('should not emit when briefing is only whitespace', () => {
    const emit = vi.spyOn(component.analyze, 'emit');
    component.briefing = '   \n  ';
    component.onSubmit();
    expect(emit).not.toHaveBeenCalled();
  });

  it('should not emit when disabled', () => {
    const emit = vi.spyOn(component.analyze, 'emit');
    component.briefing = 'Evaluate the Romanian market';
    component.disabled = true;
    component.onSubmit();
    expect(emit).not.toHaveBeenCalled();
  });

  it('should emit trimmed briefing when submitting', () => {
    const emit = vi.spyOn(component.analyze, 'emit');
    component.briefing = '  Evaluate the Romanian market  ';
    component.onSubmit();
    expect(emit).toHaveBeenCalledWith('Evaluate the Romanian market');
  });

  it('should keep submit button disabled while briefing is empty', () => {
    fixture.detectChanges();
    const button: HTMLButtonElement | null = fixture.nativeElement.querySelector('button[type="submit"]');
    expect(button?.disabled).toBe(true);
  });
});