import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TagSelection } from './tag-selection';

describe('TagSelection', () => {
  let component: TagSelection;
  let fixture: ComponentFixture<TagSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TagSelection]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TagSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
