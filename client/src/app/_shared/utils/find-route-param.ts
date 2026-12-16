import { ActivatedRouteSnapshot } from '@angular/router';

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
