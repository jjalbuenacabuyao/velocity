import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AssigneeSelection } from './assignee-selection';

describe('AssigneeSelection', () => {
  let component: AssigneeSelection;
  let fixture: ComponentFixture<AssigneeSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AssigneeSelection]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AssigneeSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
