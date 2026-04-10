import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthResponse } from '../models';

const TOKEN_KEY   = 'pt_access_token';
const REFRESH_KEY = 'pt_refresh_token';
const USER_KEY    = 'pt_user';

/**
 * Auth store using Angular Signals for reactive, zero-boilerplate state.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly router = inject(Router);

  private readonly _user    = signal<AuthResponse | null>(this.loadUserFromStorage());
  private readonly _loading = signal<boolean>(false);

  readonly user        = this._user.asReadonly();
  readonly loading     = this._loading.asReadonly();
  readonly isLoggedIn  = computed(() => !!this._user());
  readonly tenantId    = computed(() => this._user()?.tenantId ?? null);
  readonly role        = computed(() => this._user()?.role ?? null);
  readonly displayName = computed(() => this._user()?.fullName ?? this._user()?.username ?? '');
  readonly canAdmin    = computed(() =>
    ['SUPER_ADMIN', 'TENANT_ADMIN'].includes(this._user()?.role ?? ''));

  constructor() {
    effect(() => {
      const user = this._user();
      if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(REFRESH_KEY);
      }
    });
  }

  setAuth(response: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, response.accessToken);
    localStorage.setItem(REFRESH_KEY, response.refreshToken);
    this._user.set(response);
  }

  clearAuth(): void {
    this._user.set(null);
    this.router.navigate(['/auth/login']);
  }

  setLoading(val: boolean): void { this._loading.set(val); }

  getAccessToken(): string | null  { return localStorage.getItem(TOKEN_KEY); }
  getRefreshToken(): string | null { return localStorage.getItem(REFRESH_KEY); }

  private loadUserFromStorage(): AuthResponse | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
}
