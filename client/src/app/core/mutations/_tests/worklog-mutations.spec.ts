import { TestBed } from '@angular/core/testing';

import { WorklogMutations } from '../worklog-mutations';

describe('WorklogMutations', () => {
  let service: WorklogMutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WorklogMutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
