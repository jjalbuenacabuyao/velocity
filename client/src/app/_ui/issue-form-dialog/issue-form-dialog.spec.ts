import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueFormDialog } from './issue-form-dialog';

describe('IssueFormDialog', () => {
  let component: IssueFormDialog;
  let fixture: ComponentFixture<IssueFormDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueFormDialog]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IssueFormDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
