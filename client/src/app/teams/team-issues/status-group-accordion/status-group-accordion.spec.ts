import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusGroupAccordion } from './status-group-accordion';

describe('StatusGroupAccordion', () => {
  let component: StatusGroupAccordion;
  let fixture: ComponentFixture<StatusGroupAccordion>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusGroupAccordion],
    }).compileComponents();

    fixture = TestBed.createComponent(StatusGroupAccordion);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
