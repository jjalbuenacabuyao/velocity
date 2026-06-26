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
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
