import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DeletePriorityAlertDialog } from './delete-priority-alert-dialog';

describe('DeletePriorityAlertDialog', () => {
  let component: DeletePriorityAlertDialog;
  let fixture: ComponentFixture<DeletePriorityAlertDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeletePriorityAlertDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(DeletePriorityAlertDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('priorityLevelId', 'priority-1');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
