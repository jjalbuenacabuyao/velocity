import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PriorityLevelSettings } from './priority-level-settings';

describe('PriorityLevelSettings', () => {
  let component: PriorityLevelSettings;
  let fixture: ComponentFixture<PriorityLevelSettings>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PriorityLevelSettings]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PriorityLevelSettings);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
