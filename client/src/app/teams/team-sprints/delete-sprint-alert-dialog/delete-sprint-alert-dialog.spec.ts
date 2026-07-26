import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DeleteSprintAlertDialog } from './delete-sprint-alert-dialog';

describe('DeleteSprintAlertDialog', () => {
  let component: DeleteSprintAlertDialog;
  let fixture: ComponentFixture<DeleteSprintAlertDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteSprintAlertDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(DeleteSprintAlertDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('sprintId', 'sprint-1');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
