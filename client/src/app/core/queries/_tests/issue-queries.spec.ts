import { TestBed } from '@angular/core/testing';

import { IssueQueries } from './issue-queries';

describe('IssueQueries', () => {
  let service: IssueQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(IssueQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
