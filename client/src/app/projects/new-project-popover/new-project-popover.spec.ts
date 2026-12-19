import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewProjectPopover } from './new-project-popover';

describe('NewProjectPopover', () => {
  let component: NewProjectPopover;
  let fixture: ComponentFixture<NewProjectPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewProjectPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(NewProjectPopover);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
