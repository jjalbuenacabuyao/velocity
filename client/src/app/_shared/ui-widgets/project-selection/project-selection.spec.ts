import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProjectSelection } from './project-selection';

describe('ProjectSelection', () => {
  let component: ProjectSelection;
  let fixture: ComponentFixture<ProjectSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectSelection],
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
