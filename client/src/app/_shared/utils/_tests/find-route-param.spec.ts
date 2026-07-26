import { ActivatedRouteSnapshot, Params } from '@angular/router';
import { findRouteParam } from '../find-route-param';

/** Minimal stand-in — findRouteParam only reads `params` and `children`. */
function routeNode(
  params: Params,
  children: ActivatedRouteSnapshot[] = [],
): ActivatedRouteSnapshot {
  return { params, children } as ActivatedRouteSnapshot;
}

describe('findRouteParam', () => {
  it('reads a param off the route itself', () => {
    const route = routeNode({ workspaceId: 'w1' });

    expect(findRouteParam(route, 'workspaceId')).toBe('w1');
  });

  it('finds a param on a descendant route', () => {
    const route = routeNode({ workspaceId: 'w1' }, [
      routeNode({}, [routeNode({ teamId: 't1' })]),
    ]);

    expect(findRouteParam(route, 'teamId')).toBe('t1');
  });

  it('prefers the shallowest match', () => {
    const route = routeNode({ teamId: 'outer' }, [
      routeNode({ teamId: 'inner' }),
    ]);

    expect(findRouteParam(route, 'teamId')).toBe('outer');
  });

  it('searches sibling branches in order', () => {
    const route = routeNode({}, [
      routeNode({ other: 'x' }),
      routeNode({ issueId: 'i1' }),
    ]);

    expect(findRouteParam(route, 'issueId')).toBe('i1');
  });

  it('returns undefined when nothing in the tree has the param', () => {
    const route = routeNode({ workspaceId: 'w1' }, [
      routeNode({ teamId: 't1' }),
    ]);

    expect(findRouteParam(route, 'issueId')).toBeUndefined();
  });
});
