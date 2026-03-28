import { TestBed } from '@angular/core/testing';

import { Mutations } from '../mutations';

describe('Mutations', () => {
  let service: Mutations;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Mutations);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
