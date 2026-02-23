import { TestBed } from '@angular/core/testing';

import { WorkspaceRepo } from './workspace-repo';

describe('WorkspaceRepo', () => {
  let service: WorkspaceRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WorkspaceRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
