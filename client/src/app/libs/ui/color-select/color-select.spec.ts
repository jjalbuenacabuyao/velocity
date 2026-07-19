import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ColorSelect } from './color-select';

describe('ColorSelect', () => {
  let component: ColorSelect;
  let fixture: ComponentFixture<ColorSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ColorSelect],
    }).compileComponents();

    fixture = TestBed.createComponent(ColorSelect);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
