import { TestBed } from '@angular/core/testing';

import { WorkLogRepo } from './work-log-repo';

describe('WorkLogRepo', () => {
  let service: WorkLogRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WorkLogRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
