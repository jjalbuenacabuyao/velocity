import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SprintGroup } from './sprint-group';

describe('SprintGroup', () => {
  let component: SprintGroup;
  let fixture: ComponentFixture<SprintGroup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SprintGroup],
    }).compileComponents();

    fixture = TestBed.createComponent(SprintGroup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
