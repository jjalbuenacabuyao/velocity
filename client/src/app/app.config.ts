import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';

import { routes } from './app.routes';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { auth, calendarDates, socketId } from '@core/interceptors';
import { GuestPreloading } from '@core/navigation/guest-preloading';
import { RouteAnnouncer } from '@core/navigation/route-announcer';
import { provideHlmSidebarConfig } from '@_shared/ui/sidebar/src/lib/hlm-sidebar.token';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Path params reach routed components as inputs. An input the route has
      // nothing for keeps its default.
      withComponentInputBinding({
        queryParams: false,
        unmatchedInputBehavior: 'undefinedIfStale',
      }),
      withPreloading(GuestPreloading),
    ),
    provideAppInitializer(() => {
      inject(RouteAnnouncer);
    }),
    provideHttpClient(withInterceptors([auth, socketId, calendarDates])),
    provideTanStackQuery(() => new QueryClient()),
    provideHlmSidebarConfig({ closeMobileSidebarOnMenuButtonClick: true }),
  ],
};
