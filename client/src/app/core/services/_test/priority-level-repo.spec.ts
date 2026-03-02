import { TestBed } from '@angular/core/testing';

import { PriorityLevelRepo } from '../priority-level-repo';

describe('PriorityLevelRepo', () => {
  let service: PriorityLevelRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PriorityLevelRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
