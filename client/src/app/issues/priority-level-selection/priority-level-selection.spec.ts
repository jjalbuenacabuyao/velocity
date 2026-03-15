import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PriorityLevelSelection } from './priority-level-selection';

describe('PriorityLevelSelection', () => {
  let component: PriorityLevelSelection;
  let fixture: ComponentFixture<PriorityLevelSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PriorityLevelSelection]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PriorityLevelSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
