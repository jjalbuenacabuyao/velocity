import { TestBed } from '@angular/core/testing';

import { UserRepo } from '../user-repo';

describe('UserRepo', () => {
  let service: UserRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(UserRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
