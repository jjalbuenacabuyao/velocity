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
    fixture.componentRef.setInput('commentId', 'comment-1');
    fixture.componentRef.setInput('workspaceId', 'workspace-1');
    fixture.componentRef.setInput('thread', { type: 'issue', id: 'issue-1' });
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
