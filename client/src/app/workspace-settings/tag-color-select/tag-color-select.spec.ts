import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TagColorSelect } from './tag-color-select';

describe('TagColorSelect', () => {
  let component: TagColorSelect;
  let fixture: ComponentFixture<TagColorSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TagColorSelect],
    }).compileComponents();

    fixture = TestBed.createComponent(TagColorSelect);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
