import { TestBed } from '@angular/core/testing';

import { TeamRepo } from './team-repo';

describe('TeamRepo', () => {
  let service: TeamRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TeamRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
