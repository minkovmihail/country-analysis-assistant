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
});
