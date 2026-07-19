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
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
