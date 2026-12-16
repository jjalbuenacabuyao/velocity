import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TeamSprintsViewSettings } from './team-sprints-view-settings';

describe('TeamSprintsViewSettings', () => {
  let component: TeamSprintsViewSettings;
  let fixture: ComponentFixture<TeamSprintsViewSettings>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeamSprintsViewSettings],
    }).compileComponents();

    fixture = TestBed.createComponent(TeamSprintsViewSettings);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
