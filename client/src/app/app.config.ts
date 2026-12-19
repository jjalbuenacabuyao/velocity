import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import {
  provideTanStackQuery,
  QueryClient,
} from '@tanstack/angular-query-experimental';

import { routes } from './app.routes';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { auth, calendarDates, socketId } from '@core/interceptors';
import { RouteAnnouncer } from '@core/navigation/route-announcer';
import { provideHlmSidebarConfig } from '@_shared/ui/sidebar/src/lib/hlm-sidebar.token';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideAppInitializer(() => {
      inject(RouteAnnouncer);
    }),
    provideHttpClient(withInterceptors([auth, socketId, calendarDates])),
    provideTanStackQuery(new QueryClient()),
    provideHlmSidebarConfig({ closeMobileSidebarOnMenuButtonClick: true }),
  ],
};
