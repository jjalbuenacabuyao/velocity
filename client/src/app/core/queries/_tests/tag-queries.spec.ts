import { TestBed } from '@angular/core/testing';

import { TagQueries } from '../tag-queries';

describe('TagQueries', () => {
  let service: TagQueries;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TagQueries);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
