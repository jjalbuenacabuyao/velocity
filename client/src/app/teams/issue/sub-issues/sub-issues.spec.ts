import { ComponentFixture, TestBed } from '@angular/core/testing';

import { makeIssue } from '@testing/fixtures';
import { SubIssues } from './sub-issues';

describe('SubIssues', () => {
  let component: SubIssues;
  let fixture: ComponentFixture<SubIssues>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubIssues],
    }).compileComponents();

    fixture = TestBed.createComponent(SubIssues);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('issue', makeIssue());
    TestBed.tick();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
