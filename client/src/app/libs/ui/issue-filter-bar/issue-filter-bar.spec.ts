import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueFilterBar } from './issue-filter-bar';

describe('IssueFilterBar', () => {
  let component: IssueFilterBar;
  let fixture: ComponentFixture<IssueFilterBar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueFilterBar],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueFilterBar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
