import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewTagPopover } from './new-tag-popover';

describe('NewTagPopover', () => {
  let component: NewTagPopover;
  let fixture: ComponentFixture<NewTagPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewTagPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(NewTagPopover);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
