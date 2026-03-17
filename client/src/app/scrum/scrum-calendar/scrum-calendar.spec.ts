import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScrumCalendar } from './scrum-calendar';

describe('ScrumCalendar', () => {
  let component: ScrumCalendar;
  let fixture: ComponentFixture<ScrumCalendar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScrumCalendar]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScrumCalendar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
