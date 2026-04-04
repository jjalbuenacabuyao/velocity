import { TestBed } from '@angular/core/testing';

import { ProjectQueries } from '../project-queries';

describe('ProjectQueries', () => {
  let service: ProjectQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ProjectQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
