import { TestBed } from '@angular/core/testing';

import { StatusRepoTs } from './status-repo.ts';

describe('StatusRepoTs', () => {
  let service: StatusRepoTs;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(StatusRepoTs);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
