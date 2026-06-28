import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubIssues } from './sub-issues';

describe('SubIssues', () => {
  let component: SubIssues;
  let fixture: ComponentFixture<SubIssues>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubIssues],
    }).compileComponents();

    fixture = TestBed.createComponent(SubIssues);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
