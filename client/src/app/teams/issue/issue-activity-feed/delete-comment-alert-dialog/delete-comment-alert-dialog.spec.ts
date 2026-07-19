import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DeleteCommentAlertDialog } from './delete-comment-alert-dialog';

describe('DeleteCommentAlertDialog', () => {
  let component: DeleteCommentAlertDialog;
  let fixture: ComponentFixture<DeleteCommentAlertDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteCommentAlertDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(DeleteCommentAlertDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
