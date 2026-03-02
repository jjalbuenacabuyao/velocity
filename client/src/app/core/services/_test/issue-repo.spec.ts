import { TestBed } from '@angular/core/testing';

import { IssueRepo } from './issue-repo';

describe('IssueRepo', () => {
  let service: IssueRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(IssueRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
