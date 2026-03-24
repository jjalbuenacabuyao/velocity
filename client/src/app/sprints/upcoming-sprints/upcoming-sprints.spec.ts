import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UpcomingSprints } from './upcoming-sprints';

describe('UpcomingSprints', () => {
  let component: UpcomingSprints;
  let fixture: ComponentFixture<UpcomingSprints>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UpcomingSprints]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UpcomingSprints);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
