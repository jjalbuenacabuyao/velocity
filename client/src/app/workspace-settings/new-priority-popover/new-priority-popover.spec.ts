import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewPriorityPopover } from './new-priority-popover';

describe('NewPriorityPopover', () => {
  let component: NewPriorityPopover;
  let fixture: ComponentFixture<NewPriorityPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewPriorityPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(NewPriorityPopover);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
