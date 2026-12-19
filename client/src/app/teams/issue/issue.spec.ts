import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Issue } from './issue';

describe('Issue', () => {
  let component: Issue;
  let fixture: ComponentFixture<Issue>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Issue],
    }).compileComponents();

    fixture = TestBed.createComponent(Issue);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('workspaceId', 'w1');
    fixture.componentRef.setInput('issueId', 'i1');
    TestBed.tick();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
