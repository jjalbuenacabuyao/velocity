import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueDescriptionInput } from './issue-description-input';

describe('IssueDescriptionInput', () => {
  let component: IssueDescriptionInput;
  let fixture: ComponentFixture<IssueDescriptionInput>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueDescriptionInput],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueDescriptionInput);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('description', '');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
