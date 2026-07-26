import { ActivatedRouteSnapshot } from '@angular/router';

/**
 * Searches the entire route tree (not just the ancestor chain) for a param,
 * since Angular's param inheritance only flows from ancestors to descendants
 * — a component rendered above the router-outlet (e.g. in the shell/sidebar)
 * has no way to see a param owned by a route several levels below it.
 */
export function findRouteParam(
  route: ActivatedRouteSnapshot,
  key: string,
): string | undefined {
  return (
    route.params[key] ??
    route.children.reduce<string | undefined>(
      (found, child) => found ?? findRouteParam(child, key),
      undefined,
    )
  );
}
