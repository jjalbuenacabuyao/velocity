import { TestBed } from '@angular/core/testing';

import { ProjectRepo } from './project-repo';

describe('ProjectRepo', () => {
  let service: ProjectRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ProjectRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
