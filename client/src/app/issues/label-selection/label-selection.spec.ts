import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LabelSelection } from './label-selection';

describe('LabelSelection', () => {
  let component: LabelSelection;
  let fixture: ComponentFixture<LabelSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LabelSelection]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LabelSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
