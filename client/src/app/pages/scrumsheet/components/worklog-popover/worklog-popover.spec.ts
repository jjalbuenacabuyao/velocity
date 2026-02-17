import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorklogPopover } from './worklog-popover';

describe('WorklogPopover', () => {
  let component: WorklogPopover;
  let fixture: ComponentFixture<WorklogPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorklogPopover]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorklogPopover);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
