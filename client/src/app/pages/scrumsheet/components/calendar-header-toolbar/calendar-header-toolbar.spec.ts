import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CalendarHeaderToolbar } from './calendar-header-toolbar';

describe('CalendarHeaderToolbar', () => {
  let component: CalendarHeaderToolbar;
  let fixture: ComponentFixture<CalendarHeaderToolbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CalendarHeaderToolbar]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CalendarHeaderToolbar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
