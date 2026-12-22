import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services';

export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return true;
  }

  const role = authService.userRole();
  const target = role ? authService.getDashboardRouteForRole(role) : '/customer/dashboard';
  return router.createUrlTree([target]);
};
