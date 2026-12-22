import { Component, inject } from '@angular/core';
import { NotificationService, NotificationType } from '../../../core/services';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    @if (notifications().length > 0) {
      <div
        class="fixed top-4 left-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
        role="region"
        aria-label="الإشعارات"
      >
        @for (toast of notifications(); track toast.id) {
          <div
            class="flex items-start gap-2.5 p-3.5 rounded-md border shadow-card bg-surface-card transition-all duration-surface-enter"
            [class]="containerClasses(toast.type)"
            role="status"
          >
            <span
              class="material-symbols-outlined text-[20px] shrink-0 mt-0.5"
              aria-hidden="true"
              >{{ iconFor(toast.type) }}</span
            >
            <p class="font-body text-body-md flex-1 leading-snug">{{ toast.message }}</p>
            <button
              type="button"
              (click)="dismiss(toast.id)"
              class="text-current/70 hover:text-current transition-colors"
              aria-label="إغلاق الإشعار"
            >
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
            </button>
          </div>
        }
      </div>
    }
  `,
})
export class ToastContainerComponent {
  private readonly notificationService = inject(NotificationService);
  readonly notifications = this.notificationService.notifications;

  dismiss(id: number): void {
    this.notificationService.dismiss(id);
  }

  containerClasses(type: NotificationType): string {
    switch (type) {
      case 'success':
        return 'border-on-mint-container/25 bg-mint-container text-on-mint-container';
      case 'error':
        return 'border-error/25 bg-error-container text-on-error-container';
      case 'warning':
        return 'border-on-amber-container/25 bg-amber-container text-on-amber-container';
      default:
        return 'border-sapphire/20 bg-sapphire-container text-sapphire';
    }
  }

  iconFor(type: NotificationType): string {
    switch (type) {
      case 'success':
        return 'check_circle';
      case 'error':
        return 'error';
      case 'warning':
        return 'warning';
      default:
        return 'info';
    }
  }
}
