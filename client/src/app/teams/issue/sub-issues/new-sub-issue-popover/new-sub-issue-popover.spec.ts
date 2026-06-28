import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewSubIssuePopover } from './new-sub-issue-popover';

describe('NewSubIssuePopover', () => {
  let component: NewSubIssuePopover;
  let fixture: ComponentFixture<NewSubIssuePopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewSubIssuePopover],
    }).compileComponents();

    fixture = TestBed.createComponent(NewSubIssuePopover);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
