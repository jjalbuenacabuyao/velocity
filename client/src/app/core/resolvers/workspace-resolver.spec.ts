import { TestBed } from '@angular/core/testing';
import { ResolveFn } from '@angular/router';

import { workspaceResolver } from './workspace-resolver';

describe('workspaceResolver', () => {
  const executeResolver: ResolveFn<boolean> = (...resolverParameters) => 
      TestBed.runInInjectionContext(() => workspaceResolver(...resolverParameters));

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('should be created', () => {
    expect(executeResolver).toBeTruthy();
  });
});
