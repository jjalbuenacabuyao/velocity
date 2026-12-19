import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { RealtimeSocket } from '@core/realtime/realtime-socket';

// Names this tab's connection, so the server can leave the tab out of what its
// own request announces. It does so only where the mutation that sent the
// request refreshes the tab by itself.
export const socketId: HttpInterceptorFn = (req, next) => {
  const id = inject(RealtimeSocket).socketId;

  return next(id ? req.clone({ setHeaders: { 'X-Socket-ID': id } }) : req);
};
