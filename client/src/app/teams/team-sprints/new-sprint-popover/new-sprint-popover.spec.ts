import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewSprintPopover } from './new-sprint-popover';

describe('NewSprintPopover', () => {
  let component: NewSprintPopover;
  let fixture: ComponentFixture<NewSprintPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewSprintPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(NewSprintPopover);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
