import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api.service';
import { AuthStore } from './auth.store';
import { ApiResponse, AuthResponse, LoginRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api       = inject(ApiService);
  private readonly authStore = inject(AuthStore);

  login(request: LoginRequest): Observable<ApiResponse<AuthResponse>> {
    return this.api.post<ApiResponse<AuthResponse>>('/auth/login', request).pipe(
      tap(res => {
        if (res.success) this.authStore.setAuth(res.data);
      })
    );
  }

  refresh(refreshToken: string): Observable<ApiResponse<AuthResponse>> {
    return this.api.post<ApiResponse<AuthResponse>>('/auth/refresh', {}).pipe(
      // The interceptor adds the header — but refresh uses a custom header
    );
  }

  logout(): Observable<ApiResponse<void>> {
    return this.api.post<ApiResponse<void>>('/auth/logout', {}).pipe(
      tap(() => this.authStore.clearAuth())
    );
  }
}
