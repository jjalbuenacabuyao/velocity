import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueFilterAddButton } from './issue-filter-add-button';

describe('IssueFilterAddButton', () => {
  let component: IssueFilterAddButton;
  let fixture: ComponentFixture<IssueFilterAddButton>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueFilterAddButton],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueFilterAddButton);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
