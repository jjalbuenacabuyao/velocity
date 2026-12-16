import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TeamSprints } from './team-sprints';

describe('TeamSprints', () => {
  let component: TeamSprints;
  let fixture: ComponentFixture<TeamSprints>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeamSprints],
    }).compileComponents();

    fixture = TestBed.createComponent(TeamSprints);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
