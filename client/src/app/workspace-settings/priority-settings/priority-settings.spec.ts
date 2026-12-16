import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PrioritySettings } from './priority-settings';

describe('PrioritySettings', () => {
  let component: PrioritySettings;
  let fixture: ComponentFixture<PrioritySettings>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrioritySettings],
    }).compileComponents();

    fixture = TestBed.createComponent(PrioritySettings);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
