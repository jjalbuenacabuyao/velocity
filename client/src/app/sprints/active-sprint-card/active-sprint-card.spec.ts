import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActiveSprintCard } from './active-sprint-card';

describe('ActiveSprintCard', () => {
  let component: ActiveSprintCard;
  let fixture: ComponentFixture<ActiveSprintCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActiveSprintCard]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ActiveSprintCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
