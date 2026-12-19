import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewTeamPopover } from './new-team-popover';

describe('NewTeamPopover', () => {
  let component: NewTeamPopover;
  let fixture: ComponentFixture<NewTeamPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewTeamPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(NewTeamPopover);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
