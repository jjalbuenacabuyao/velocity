import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScrumsheetCalendar } from './scrumsheet-calendar';

describe('ScrumsheetCalendar', () => {
  let component: ScrumsheetCalendar;
  let fixture: ComponentFixture<ScrumsheetCalendar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScrumsheetCalendar]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScrumsheetCalendar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
