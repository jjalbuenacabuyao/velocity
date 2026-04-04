import { TestBed } from '@angular/core/testing';

import { SprintMutations } from '../sprint-mutations';

describe('SprintMutations', () => {
  let service: SprintMutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SprintMutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
