import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueViews } from './issue-views';

describe('IssueViews', () => {
  let component: IssueViews;
  let fixture: ComponentFixture<IssueViews>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueViews],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueViews);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('settings', {
      viewMode: 'list',
      grouping: 'status',
      subGrouping: 'none',
    });
    fixture.componentRef.setInput('filters', []);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
