import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DeleteTagAlertDialog } from './delete-tag-alert-dialog';

describe('DeleteTagAlertDialog', () => {
  let component: DeleteTagAlertDialog;
  let fixture: ComponentFixture<DeleteTagAlertDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteTagAlertDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(DeleteTagAlertDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('tagId', 'tag-1');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
