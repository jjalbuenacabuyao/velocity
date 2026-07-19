import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';

// Repos call the API via relative `/api/...` paths. When `apiBaseUrl` is set
// (production, where the backend lives on a different origin) prepend it so the
// request targets the backend directly. When empty (local dev) the path stays
// relative and the dev-server proxy forwards it — so this is a no-op in dev.
export const baseUrl: HttpInterceptorFn = (req, next) => {
  const base = environment.apiBaseUrl;
  if (base && req.url.startsWith('/api')) {
    return next(req.clone({ url: base.replace(/\/$/, '') + req.url }));
  }
  return next(req);
};
