import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TeamIssuesViewSettings } from './team-issues-view-settings';

describe('TeamIssuesViewSettings', () => {
  let component: TeamIssuesViewSettings;
  let fixture: ComponentFixture<TeamIssuesViewSettings>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeamIssuesViewSettings],
    }).compileComponents();

    fixture = TestBed.createComponent(TeamIssuesViewSettings);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
