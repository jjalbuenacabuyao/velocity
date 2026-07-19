import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SprintViews } from './sprint-views';

describe('SprintViews', () => {
  let component: SprintViews;
  let fixture: ComponentFixture<SprintViews>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SprintViews],
    }).compileComponents();

    fixture = TestBed.createComponent(SprintViews);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('settings', { subGrouping: 'none' });
    fixture.componentRef.setInput('filters', []);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
