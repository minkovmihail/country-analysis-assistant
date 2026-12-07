import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PrioritiesReview } from './priorities-review';

describe('PrioritiesReview', () => {
  let component: PrioritiesReview;
  let fixture: ComponentFixture<PrioritiesReview>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrioritiesReview],
    }).compileComponents();

    fixture = TestBed.createComponent(PrioritiesReview);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
