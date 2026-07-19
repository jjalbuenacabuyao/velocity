import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewSprintDialog } from './new-sprint-dialog';

describe('NewSprintDialog', () => {
  let component: NewSprintDialog;
  let fixture: ComponentFixture<NewSprintDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewSprintDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(NewSprintDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
