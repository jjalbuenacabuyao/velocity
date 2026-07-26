import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewStatusPopover } from './new-status-popover';
import { StatusType } from '@_shared/types';

describe('NewStatusPopover', () => {
  let component: NewStatusPopover;
  let fixture: ComponentFixture<NewStatusPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewStatusPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(NewStatusPopover);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('statusTypeName', 'Backlog');
    fixture.componentRef.setInput('statusType', StatusType.Backlog);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
