import { TestBed } from '@angular/core/testing';

import { SprintQueries } from '../sprint-queries';

describe('SprintQueries', () => {
  let service: SprintQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SprintQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
