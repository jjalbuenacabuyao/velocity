import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewTeamDialog } from './new-team-dialog';

describe('NewTeamDialog', () => {
  let component: NewTeamDialog;
  let fixture: ComponentFixture<NewTeamDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewTeamDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(NewTeamDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
