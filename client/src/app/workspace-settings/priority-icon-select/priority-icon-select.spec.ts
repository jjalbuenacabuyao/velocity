import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PriorityIconSelect } from './priority-icon-select';

describe('PriorityIconSelect', () => {
  let component: PriorityIconSelect;
  let fixture: ComponentFixture<PriorityIconSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PriorityIconSelect],
    }).compileComponents();

    fixture = TestBed.createComponent(PriorityIconSelect);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
