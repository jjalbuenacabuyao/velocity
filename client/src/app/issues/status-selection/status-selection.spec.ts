import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusSelection } from './status-selection';

describe('StatusSelection', () => {
  let component: StatusSelection;
  let fixture: ComponentFixture<StatusSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusSelection]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StatusSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
