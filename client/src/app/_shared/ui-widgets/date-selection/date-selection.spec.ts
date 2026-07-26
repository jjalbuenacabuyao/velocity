import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DateSelection } from './date-selection';

describe('DateSelection', () => {
  let component: DateSelection;
  let fixture: ComponentFixture<DateSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DateSelection],
    }).compileComponents();

    fixture = TestBed.createComponent(DateSelection);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('label', 'Due date');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
