import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models';
import { AuthService, NotificationService } from '../services';

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const notifications = inject(NotificationService);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/auth/login']);
  }

  const allowedRoles = (route.data['roles'] as UserRole[] | undefined) ?? [];
  const currentRole = authService.userRole();

  if (!currentRole || (allowedRoles.length > 0 && !allowedRoles.includes(currentRole))) {
    notifications.error('غير مصرح لك بالوصول إلى هذه البوابة');
    const fallbackRoute = currentRole
      ? authService.getDashboardRouteForRole(currentRole)
      : '/auth/login';
    return router.createUrlTree([fallbackRoute]);
  }

  return true;
};
