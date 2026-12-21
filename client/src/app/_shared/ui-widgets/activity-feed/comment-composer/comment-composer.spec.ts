import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CommentComposer } from './comment-composer';

describe('CommentComposer', () => {
  let component: CommentComposer;
  let fixture: ComponentFixture<CommentComposer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommentComposer],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentComposer);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('workspaceId', 'workspace-1');
    fixture.componentRef.setInput('thread', { type: 'issue', id: 'issue-1' });
    TestBed.tick();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
