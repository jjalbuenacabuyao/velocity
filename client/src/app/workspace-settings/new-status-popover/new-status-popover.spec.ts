import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewStatusPopover } from './new-status-popover';

describe('NewStatusPopover', () => {
  let component: NewStatusPopover;
  let fixture: ComponentFixture<NewStatusPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewStatusPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(NewStatusPopover);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
