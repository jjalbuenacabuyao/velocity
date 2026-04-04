import { TestBed } from '@angular/core/testing';

import { TagMutations } from '../tag-mutations';

describe('TagMutations', () => {
  let service: TagMutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TagMutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
