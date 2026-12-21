import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CommentItem } from './comment-item';
import { makeComment } from '@testing/fixtures';

describe('CommentItem', () => {
  let component: CommentItem;
  let fixture: ComponentFixture<CommentItem>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommentItem],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentItem);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('comment', makeComment());
    fixture.componentRef.setInput('workspaceId', 'workspace-1');
    fixture.componentRef.setInput('thread', { type: 'issue', id: 'issue-1' });
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
