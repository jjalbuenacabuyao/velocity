import { TestBed } from '@angular/core/testing';

import { TeamQueries } from '../team-queries';

describe('TeamQueries', () => {
  let service: TeamQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TeamQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
