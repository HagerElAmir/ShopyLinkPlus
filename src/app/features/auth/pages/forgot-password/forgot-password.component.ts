import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService, NotificationService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';
import { phoneOrEmailValidator } from '../../../../shared/validators';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, FormErrorComponent, LoadingSpinnerComponent],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss',
})
export class ForgotPasswordComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = this.authService.isLoading;
  readonly submitted = signal<boolean>(false);
  readonly requestSent = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly forgotForm = this.fb.group({
    identifier: ['', [Validators.required, phoneOrEmailValidator()]],
  });

  onSubmit(): void {
    this.submitted.set(true);
    this.errorMessage.set(null);

    if (this.forgotForm.invalid) {
      this.forgotForm.markAllAsTouched();
      return;
    }

    const { identifier } = this.forgotForm.getRawValue();

    this.authService
      .forgotPassword({ identifier: identifier.trim() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.requestSent.set(true);
          this.notifications.success(
            response.message || 'تم إرسال تعليمات استعادة كلمة المرور بنجاح'
          );
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) || 'تعذر تنفيذ الطلب حالياً.'
              : 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً.';
          this.errorMessage.set(message);
        },
      });
  }
}
