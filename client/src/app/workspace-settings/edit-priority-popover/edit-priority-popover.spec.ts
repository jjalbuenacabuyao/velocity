import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditPriorityPopover } from './edit-priority-popover';

describe('EditPriorityPopover', () => {
  let component: EditPriorityPopover;
  let fixture: ComponentFixture<EditPriorityPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditPriorityPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(EditPriorityPopover);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('priorityLevelId', 'priority-1');
    fixture.componentRef.setInput('priorityLevelName', 'Medium');
    fixture.componentRef.setInput('priorityLevelIcon', 'medium');
    fixture.componentRef.setInput('priorityLevelColor', 'yellow');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
