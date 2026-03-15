import { TestBed } from '@angular/core/testing';

import { TagRepo } from '../tag-repo';

describe('TagRepo', () => {
  let service: TagRepo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TagRepo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
