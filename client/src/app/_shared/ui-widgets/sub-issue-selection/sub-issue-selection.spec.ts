import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubIssueSelection } from './sub-issue-selection';

describe('SubIssueSelection', () => {
  let component: SubIssueSelection;
  let fixture: ComponentFixture<SubIssueSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubIssueSelection],
    }).compileComponents();

    fixture = TestBed.createComponent(SubIssueSelection);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('subIssueCount', 0);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
