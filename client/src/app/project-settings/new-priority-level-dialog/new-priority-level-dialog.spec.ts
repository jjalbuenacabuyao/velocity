import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewPriorityLevelDialog } from './new-priority-level-dialog';

describe('NewPriorityLevelDialog', () => {
  let component: NewPriorityLevelDialog;
  let fixture: ComponentFixture<NewPriorityLevelDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewPriorityLevelDialog]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NewPriorityLevelDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
