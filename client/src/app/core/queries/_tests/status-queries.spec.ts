import { TestBed } from '@angular/core/testing';

import { StatusQueries } from '../status-queries';

describe('StatusQueries', () => {
  let service: StatusQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(StatusQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
