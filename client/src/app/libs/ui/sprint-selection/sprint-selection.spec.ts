import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SprintSelection } from './sprint-selection';

describe('SprintSelection', () => {
  let component: SprintSelection;
  let fixture: ComponentFixture<SprintSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SprintSelection],
    }).compileComponents();

    fixture = TestBed.createComponent(SprintSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
