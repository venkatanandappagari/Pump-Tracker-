import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '../services/auth.store';

export const authGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router    = inject(Router);

  if (authStore.isLoggedIn()) {
    return true;
  }
  return router.createUrlTree(['/auth/login']);
};

export const publicGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  const router    = inject(Router);

  if (!authStore.isLoggedIn()) {
    return true;
  }
  return router.createUrlTree(['/dashboard']);
};
