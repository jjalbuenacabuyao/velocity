import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import {
  provideTanStackQuery,
  QueryClient,
} from '@tanstack/angular-query-experimental';

import { routes } from './app.routes';
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
} from '@angular/common/http';
import { auth, baseUrl } from '@core/interceptors';
import { provideHlmSidebarConfig } from '@_shared/ui/sidebar/src/lib/hlm-sidebar.token';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withFetch(), withInterceptors([baseUrl, auth])),
    provideTanStackQuery(new QueryClient()),
    // Tapping a nav link on mobile should close the slide-in drawer.
    provideHlmSidebarConfig({ closeMobileSidebarOnMenuButtonClick: true }),
  ],
};
