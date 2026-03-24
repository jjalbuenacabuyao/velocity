import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UpcomingSprintCard } from './upcoming-sprint-card';

describe('UpcomingSprintCard', () => {
  let component: UpcomingSprintCard;
  let fixture: ComponentFixture<UpcomingSprintCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UpcomingSprintCard]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UpcomingSprintCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
