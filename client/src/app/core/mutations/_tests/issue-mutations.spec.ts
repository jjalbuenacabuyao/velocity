import { TestBed } from '@angular/core/testing';

import { IssueMutations } from './issue-mutations';

describe('IssueMutations', () => {
  let service: IssueMutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(IssueMutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
