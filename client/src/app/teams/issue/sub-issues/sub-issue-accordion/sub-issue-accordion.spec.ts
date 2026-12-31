import { ComponentFixture, TestBed } from '@angular/core/testing';

import { makeIssue } from '@testing/fixtures';
import { SubIssueAccordion } from './sub-issue-accordion';

describe('SubIssueAccordion', () => {
  let component: SubIssueAccordion;
  let fixture: ComponentFixture<SubIssueAccordion>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubIssueAccordion],
    }).compileComponents();

    fixture = TestBed.createComponent(SubIssueAccordion);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('parent', makeIssue());
    fixture.componentRef.setInput('subIssues', []);
    TestBed.tick();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
