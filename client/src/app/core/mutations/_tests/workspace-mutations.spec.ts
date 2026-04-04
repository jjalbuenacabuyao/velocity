import { TestBed } from '@angular/core/testing';

import { WorkspaceMutations } from '../workspace-mutations';

describe('WorkspaceMutations', () => {
  let service: WorkspaceMutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WorkspaceMutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
