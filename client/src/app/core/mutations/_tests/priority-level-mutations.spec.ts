import { TestBed } from '@angular/core/testing';

import { PriorityLevelMutations } from '../priority-level-mutations';

describe('PriorityLevelMutations', () => {
  let service: PriorityLevelMutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PriorityLevelMutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
