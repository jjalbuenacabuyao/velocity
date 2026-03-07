import { TestBed } from '@angular/core/testing';

import { QueryKeys } from '../query-keys';

describe('QueryKeys', () => {
  let service: QueryKeys;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(QueryKeys);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
