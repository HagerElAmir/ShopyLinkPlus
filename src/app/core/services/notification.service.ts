import { Injectable, signal } from '@angular/core';

export type NotificationType = 'success' | 'error' | 'info' | 'warning';

export interface ToastNotification {
  id: number;
  type: NotificationType;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private nextId = 1;
  private readonly _notifications = signal<ToastNotification[]>([]);

  readonly notifications = this._notifications.asReadonly();

  show(type: NotificationType, message: string, durationMs = 4500): void {
    const id = this.nextId++;
    this._notifications.update((items) => [...items, { id, type, message }]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(message: string, durationMs = 4500): void {
    this.show('success', message, durationMs);
  }

  error(message: string, durationMs = 5500): void {
    this.show('error', message, durationMs);
  }

  info(message: string, durationMs = 4500): void {
    this.show('info', message, durationMs);
  }

  warning(message: string, durationMs = 5000): void {
    this.show('warning', message, durationMs);
  }

  dismiss(id: number): void {
    this._notifications.update((items) => items.filter((item) => item.id !== id));
  }
}
