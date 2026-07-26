import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditStatusPopover } from './edit-status-popover';

describe('EditStatusPopover', () => {
  let component: EditStatusPopover;
  let fixture: ComponentFixture<EditStatusPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditStatusPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(EditStatusPopover);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('statusId', 'status-1');
    fixture.componentRef.setInput('statusName', 'Todo');
    fixture.componentRef.setInput('statusColor', 'gray');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
