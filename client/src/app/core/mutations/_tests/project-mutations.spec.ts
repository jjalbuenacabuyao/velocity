import { TestBed } from '@angular/core/testing';

import { ProjectMutations } from '../project-mutations';

describe('ProjectMutations', () => {
  let service: ProjectMutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ProjectMutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
