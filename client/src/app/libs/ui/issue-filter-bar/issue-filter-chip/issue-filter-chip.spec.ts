import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueFilterChip } from './issue-filter-chip';

describe('IssueFilterChip', () => {
  let component: IssueFilterChip;
  let fixture: ComponentFixture<IssueFilterChip>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueFilterChip],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueFilterChip);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('filter', {
      field: 'status',
      operator: 'is',
      values: ['status-1'],
    });
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
