import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueTitleInput } from './issue-title-input';

describe('IssueTitleInput', () => {
  let component: IssueTitleInput;
  let fixture: ComponentFixture<IssueTitleInput>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueTitleInput],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueTitleInput);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('title', 'An issue');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
