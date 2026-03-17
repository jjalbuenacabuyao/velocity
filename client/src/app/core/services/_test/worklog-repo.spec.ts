import { TestBed } from '@angular/core/testing';

import { WorklogRepo } from './worklog-repo';

describe('WorklogRepo', () => {
  let service: WorklogRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WorklogRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
