import { TestBed } from '@angular/core/testing';

import { PriorityLevelQueries } from '../priority-level-queries';

describe('PriorityLevelQueries', () => {
  let service: PriorityLevelQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PriorityLevelQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
