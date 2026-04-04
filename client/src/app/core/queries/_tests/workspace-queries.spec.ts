import { TestBed } from '@angular/core/testing';

import { WorkspaceQueries } from '../workspace-queries';

describe('WorkspaceQueries', () => {
  let service: WorkspaceQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WorkspaceQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
