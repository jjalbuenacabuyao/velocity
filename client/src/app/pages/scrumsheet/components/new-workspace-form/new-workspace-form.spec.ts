import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewWorkspaceForm } from './new-workspace-form';

describe('NewWorkspaceForm', () => {
  let component: NewWorkspaceForm;
  let fixture: ComponentFixture<NewWorkspaceForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewWorkspaceForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NewWorkspaceForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
