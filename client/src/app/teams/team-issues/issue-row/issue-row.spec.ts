import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueRow } from './issue-row';
import { makeIssue } from '@testing/fixtures';

describe('IssueRow', () => {
  let component: IssueRow;
  let fixture: ComponentFixture<IssueRow>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueRow],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueRow);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('issue', makeIssue());
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
