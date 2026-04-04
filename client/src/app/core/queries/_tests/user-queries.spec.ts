import { TestBed } from '@angular/core/testing';

import { UserQueries } from '../user-queries';

describe('UserQueries', () => {
  let service: UserQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(UserQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
