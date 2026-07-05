import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueFilterValueSelect } from './issue-filter-value-select';

describe('IssueFilterValueSelect', () => {
  let component: IssueFilterValueSelect;
  let fixture: ComponentFixture<IssueFilterValueSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueFilterValueSelect],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueFilterValueSelect);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('field', 'status');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
