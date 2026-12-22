import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { VoucherVerificationResult } from '../../../../core/models';
import { MerchantService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';

@Component({
  selector: 'app-merchant-pos',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, FormErrorComponent, LoadingSpinnerComponent],
  templateUrl: './pos.component.html',
  styleUrl: './pos.component.scss',
})
export class PosComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly merchantService = inject(MerchantService);
  private readonly destroyRef = inject(DestroyRef);

  readonly kpis = this.merchantService.kpis;
  readonly todayRedemptions = this.merchantService.todayRedemptions;
  readonly isLoading = this.merchantService.isLoading;
  readonly isVerifying = this.merchantService.isVerifying;
  readonly isRedeeming = this.merchantService.isRedeeming;

  readonly submitted = signal<boolean>(false);
  readonly verificationResult = signal<VoucherVerificationResult | null>(null);
  readonly verifyError = signal<string | null>(null);
  readonly redeemedSuccess = signal<boolean>(false);

  readonly qrModalOpen = signal<boolean>(false);
  readonly qrInput = signal<string>('');

  readonly verifyForm = this.fb.group({
    code: ['', [Validators.required, Validators.minLength(4)]],
  });

  ngOnInit(): void {
    this.merchantService
      .loadPosOverview()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Handled safely
        },
      });
  }

  onCodeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const upper = input.value.toUpperCase();
    if (upper !== input.value) {
      this.verifyForm.controls.code.setValue(upper);
    }
  }

  openQrModal(): void {
    this.qrInput.set('');
    this.qrModalOpen.set(true);
  }

  closeQrModal(): void {
    this.qrModalOpen.set(false);
  }

  onQrInputChange(event: Event): void {
    this.qrInput.set((event.target as HTMLInputElement).value);
  }

  applyQrCode(): void {
    const raw = this.qrInput().trim().toUpperCase();
    if (!raw) {
      return;
    }
    // Supports raw code "VCH-XXXXXX" or payload "SLP-VOUCHER:VCH-XXXXXX:150"
    const extracted = raw.includes(':') ? (raw.split(':')[1] ?? raw) : raw;
    this.verifyForm.controls.code.setValue(extracted.trim().toUpperCase());
    this.qrModalOpen.set(false);
    this.onVerify();
  }

  onVerify(): void {
    this.submitted.set(true);
    this.verifyError.set(null);
    this.redeemedSuccess.set(false);
    this.verificationResult.set(null);

    if (this.verifyForm.invalid) {
      this.verifyForm.markAllAsTouched();
      return;
    }

    const code = this.verifyForm.controls.code.value.trim().toUpperCase();
    this.merchantService
      .verifyVoucher(code)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.verificationResult.set(response.data);
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) ||
                'تعذر التحقق من صلاحية القسيمة.'
              : 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.';
          this.verifyError.set(message);
        },
      });
  }

  onConfirmRedeem(): void {
    const result = this.verificationResult();
    if (!result || !result.isValid || this.isRedeeming()) {
      return;
    }

    this.verifyError.set(null);
    this.merchantService
      .redeemVoucher(result.code)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.redeemedSuccess.set(true);
          this.verificationResult.set(null);
          this.verifyForm.reset({ code: '' });
          this.submitted.set(false);
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) ||
                'تعذر خصم القسيمة، يرجى المحاولة مجدداً.'
              : 'حدث خطأ غير متوقع أثناء تنفيذ الخصم.';
          this.verifyError.set(message);
        },
      });
  }

  formatTime(isoDate: string): string {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) {
      return isoDate;
    }
    return new Intl.DateTimeFormat('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  }
}
