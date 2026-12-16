import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditTagPopover } from './edit-tag-popover';

describe('EditTagPopover', () => {
  let component: EditTagPopover;
  let fixture: ComponentFixture<EditTagPopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditTagPopover],
    }).compileComponents();

    fixture = TestBed.createComponent(EditTagPopover);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('tagId', 'tag-1');
    fixture.componentRef.setInput('tagName', 'bug');
    fixture.componentRef.setInput('tagColor', 'red');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
