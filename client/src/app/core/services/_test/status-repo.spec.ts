import { TestBed } from '@angular/core/testing';

import { StatusRepo } from '../status-repo';

describe('StatusRepo', () => {
  let service: StatusRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(StatusRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
