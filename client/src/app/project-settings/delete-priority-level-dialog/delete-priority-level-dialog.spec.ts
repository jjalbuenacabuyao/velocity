import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DeletePriorityLevelDialog } from './delete-priority-level-dialog';

describe('DeletePriorityLevelDialog', () => {
  let component: DeletePriorityLevelDialog;
  let fixture: ComponentFixture<DeletePriorityLevelDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeletePriorityLevelDialog]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DeletePriorityLevelDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
