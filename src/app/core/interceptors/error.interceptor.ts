import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService, NotificationService } from '../services';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const notifications = inject(NotificationService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        const isAuthEndpoint = req.url.includes('/auth/login');

        if (error.status === 401 && !isAuthEndpoint && authService.isAuthenticated()) {
          notifications.warning('انتهت جلسة العمل، يرجى تسجيل الدخول مرة أخرى');
          authService.logout(true);
        } else if (error.status === 403) {
          notifications.error('ليس لديك صلاحية لتنفيذ هذا الإجراء');
        } else if (error.status === 0) {
          notifications.error('تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت');
        } else if (error.status >= 500) {
          notifications.error('حدث خطأ غير متوقع في الخادم، يرجى المحاولة لاحقاً');
        }
      }

      return throwError(() => error);
    })
  );
};
