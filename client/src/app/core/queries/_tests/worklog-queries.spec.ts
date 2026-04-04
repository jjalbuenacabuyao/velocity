import { TestBed } from '@angular/core/testing';

import { WorklogQueries } from '../worklog-queries';

describe('WorklogQueries', () => {
  let service: WorklogQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WorklogQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
