import { TestBed } from '@angular/core/testing';

import { StatusMutations } from '../status-mutations';

describe('StatusMutations', () => {
  let service: StatusMutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(StatusMutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
