import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DeleteStatusAlertDialog } from './delete-status-alert-dialog';

describe('DeleteStatusAlertDialog', () => {
  let component: DeleteStatusAlertDialog;
  let fixture: ComponentFixture<DeleteStatusAlertDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteStatusAlertDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(DeleteStatusAlertDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('statusId', 'status-1');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
