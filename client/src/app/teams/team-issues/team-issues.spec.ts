import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TeamIssues } from './team-issues';

describe('TeamIssues', () => {
  let component: TeamIssues;
  let fixture: ComponentFixture<TeamIssues>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeamIssues],
    }).compileComponents();

    fixture = TestBed.createComponent(TeamIssues);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
