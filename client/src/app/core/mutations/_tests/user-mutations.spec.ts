import { TestBed } from '@angular/core/testing';

import { UserMutations } from './user-mutations';

describe('UserMutations', () => {
  let service: UserMutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(UserMutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
