import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DeleteProjectAlertDialog } from './delete-project-alert-dialog';

describe('DeleteProjectAlertDialog', () => {
  let component: DeleteProjectAlertDialog;
  let fixture: ComponentFixture<DeleteProjectAlertDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteProjectAlertDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(DeleteProjectAlertDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('projectId', 'project-1');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
