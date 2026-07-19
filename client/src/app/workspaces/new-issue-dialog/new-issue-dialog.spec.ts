import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewIssueDialog } from './new-issue-dialog';

describe('NewIssueDialog', () => {
  let component: NewIssueDialog;
  let fixture: ComponentFixture<NewIssueDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewIssueDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(NewIssueDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
