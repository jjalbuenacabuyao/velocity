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
    fixture.componentRef.setInput('workspaceId', 'w1');
    fixture.componentRef.setInput('teamId', 't1');
    TestBed.tick();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
