import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusDialogForm } from './status-dialog-form';

describe('StatusDialogForm', () => {
  let component: StatusDialogForm;
  let fixture: ComponentFixture<StatusDialogForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusDialogForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StatusDialogForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
