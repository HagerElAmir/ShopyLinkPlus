import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService, NotificationService } from '../../../../core/services';
import {
  FormErrorComponent,
  LoadingSpinnerComponent,
  OtpInputComponent,
} from '../../../../shared/components';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    OtpInputComponent,
    FormErrorComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './verify-email.component.html',
  styleUrl: './verify-email.component.scss',
})
export class VerifyEmailComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = this.authService.isLoading;
  readonly submitted = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly isResending = signal<boolean>(false);
  readonly resendCooldown = signal<number>(60);

  readonly verifiedAccountNumber = signal<string | null>(null);
  readonly redirectCountdown = signal<number>(5);
  readonly hasPresetEmail = signal<boolean>(false);

  readonly formattedCooldown = computed(() => {
    const seconds = this.resendCooldown();
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  });

  readonly verifyForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    otpCode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  private cooldownTimerId: ReturnType<typeof setInterval> | null = null;
  private redirectTimerId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const navState = this.router.getCurrentNavigation()?.extras.state as
      | { email?: string; otpExpiresInSeconds?: number }
      | undefined;

    const historyEmail =
      typeof window !== 'undefined'
        ? ((window.history.state as { email?: string } | null)?.email ?? '')
        : '';

    const queryEmail = this.route.snapshot.queryParamMap.get('email') ?? '';
    const resolvedEmail = (navState?.email ?? historyEmail ?? queryEmail).trim();

    if (resolvedEmail) {
      this.hasPresetEmail.set(true);
      this.verifyForm.controls.email.setValue(resolvedEmail);
    }

    const initialSeconds = navState?.otpExpiresInSeconds ?? 60;
    this.resendCooldown.set(initialSeconds > 0 ? initialSeconds : 60);

    this.destroyRef.onDestroy(() => {
      this.clearCooldownTimer();
      this.clearRedirectTimer();
    });
  }

  ngOnInit(): void {
    this.startResendCooldown(this.resendCooldown());
  }

  onOtpCompleted(): void {
    if (this.verifyForm.valid && !this.isLoading() && !this.verifiedAccountNumber()) {
      this.onSubmit();
    }
  }

  onSubmit(): void {
    this.submitted.set(true);
    this.errorMessage.set(null);

    if (this.verifyForm.invalid) {
      this.verifyForm.markAllAsTouched();
      return;
    }

    const { email, otpCode } = this.verifyForm.getRawValue();

    this.authService
      .verifyEmailOtp({
        email: email.trim(),
        otpCode: otpCode.trim(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.clearCooldownTimer();
          this.verifiedAccountNumber.set(response.data.accountNumber);
          this.notifications.success(response.message || 'تم تأكيد البريد الإلكتروني بنجاح');
          this.startLoginRedirectCountdown();
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) ||
                'رمز التحقق غير صحيح أو منتهي الصلاحية.'
              : 'تعذر التحقق من الرمز، يرجى المحاولة مرة أخرى.';
          this.errorMessage.set(message);
        },
      });
  }

  onResendOtp(): void {
    if (this.resendCooldown() > 0 || this.isResending()) {
      return;
    }

    const emailControl = this.verifyForm.controls.email;
    if (emailControl.invalid) {
      emailControl.markAsTouched();
      this.errorMessage.set('يرجى إدخال بريد إلكتروني صحيح لإعادة إرسال الرمز.');
      return;
    }

    this.errorMessage.set(null);
    this.isResending.set(true);

    this.authService
      .resendEmailOtp({ email: emailControl.value.trim() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isResending.set(false);
          this.notifications.success(response.message || 'تم إرسال رمز تحقق جديد إلى بريدك');
          this.verifyForm.controls.otpCode.reset('');
          this.submitted.set(false);
          this.startResendCooldown(response.data.cooldownSeconds || 60);
        },
        error: (err: unknown) => {
          this.isResending.set(false);
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) || 'تعذر إعادة إرسال الرمز حالياً.'
              : 'تعذر إعادة إرسال الرمز حالياً.';
          this.errorMessage.set(message);
        },
      });
  }

  goToLogin(): void {
    this.clearRedirectTimer();
    void this.router.navigate(['/auth/login']);
  }

  private startResendCooldown(seconds: number): void {
    this.clearCooldownTimer();
    this.resendCooldown.set(seconds);

    this.cooldownTimerId = setInterval(() => {
      const next = this.resendCooldown() - 1;
      if (next <= 0) {
        this.resendCooldown.set(0);
        this.clearCooldownTimer();
      } else {
        this.resendCooldown.set(next);
      }
    }, 1000);
  }

  private startLoginRedirectCountdown(): void {
    this.clearRedirectTimer();
    this.redirectCountdown.set(5);

    this.redirectTimerId = setInterval(() => {
      const next = this.redirectCountdown() - 1;
      if (next <= 0) {
        this.goToLogin();
      } else {
        this.redirectCountdown.set(next);
      }
    }, 1000);
  }

  private clearCooldownTimer(): void {
    if (this.cooldownTimerId !== null) {
      clearInterval(this.cooldownTimerId);
      this.cooldownTimerId = null;
    }
  }

  private clearRedirectTimer(): void {
    if (this.redirectTimerId !== null) {
      clearInterval(this.redirectTimerId);
      this.redirectTimerId = null;
    }
  }
}
