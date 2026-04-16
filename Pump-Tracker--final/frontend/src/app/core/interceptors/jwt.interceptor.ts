import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpRequest, HttpHandlerFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthStore } from '../services/auth.store';
import { AuthService } from '../services/auth.service';

/**
 * Functional HTTP interceptor (Angular 17+ style).
 * Attaches Bearer JWT to every outgoing request.
 * On 401, attempts token refresh once before redirecting to login.
 */
export const jwtInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
) => {
  const authStore    = inject(AuthStore);
  const authService  = inject(AuthService);
  const token        = authStore.getAccessToken();

  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !req.url.includes('/auth/')) {
        // Try refresh once
        const refreshToken = authStore.getRefreshToken();
        if (refreshToken) {
          return authService.refresh(refreshToken).pipe(
            switchMap(response => {
              authStore.setAuth(response.data);
              const retried = req.clone({
                setHeaders: { Authorization: `Bearer ${response.data.accessToken}` }
              });
              return next(retried);
            }),
            catchError(refreshError => {
              authStore.clearAuth();
              return throwError(() => refreshError);
            })
          );
        }
        authStore.clearAuth();
      }
      return throwError(() => error);
    })
  );
};
