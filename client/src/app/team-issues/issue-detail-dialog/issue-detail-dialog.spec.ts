import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueDetailDialog } from './issue-detail-dialog';

describe('IssueDetailDialog', () => {
  let component: IssueDetailDialog;
  let fixture: ComponentFixture<IssueDetailDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueDetailDialog]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IssueDetailDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
