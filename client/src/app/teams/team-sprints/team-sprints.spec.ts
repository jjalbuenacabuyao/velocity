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
    fixture.componentRef.setInput('workspaceId', 'workspace-1');
    fixture.componentRef.setInput('teamId', 'team-1');
    TestBed.tick();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
