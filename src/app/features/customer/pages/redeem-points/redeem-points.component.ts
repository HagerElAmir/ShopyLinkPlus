import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { QRCodeComponent } from 'angularx-qrcode';
import { RedeemVoucherResponse } from '../../../../core/models';
import { VoucherService, WalletService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';

@Component({
  selector: 'app-redeem-points',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DecimalPipe,
    QRCodeComponent,
    FormErrorComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './redeem-points.component.html',
  styleUrl: './redeem-points.component.scss',
})
export class RedeemPointsComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly walletService = inject(WalletService);
  private readonly voucherService = inject(VoucherService);
  private readonly destroyRef = inject(DestroyRef);

  readonly presetAmounts: readonly number[] = [50, 100, 150, 250, 500];

  readonly balance = this.voucherService.balance;
  readonly balanceInEgp = this.voucherService.balanceInEgp;
  readonly pointsPerEgp = this.voucherService.pointsPerEgp;
  readonly minAmountEgp = this.voucherService.minAmountEgp;
  readonly maxAmountEgp = this.voucherService.maxAmountEgp;
  readonly featuredMerchants = this.voucherService.featuredMerchants;
  readonly isWalletLoading = this.walletService.isLoading;
  readonly isRedeeming = this.voucherService.isRedeeming;

  readonly submitted = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly issuedResult = signal<RedeemVoucherResponse | null>(null);
  readonly copiedCode = signal<boolean>(false);

  readonly redeemForm = this.fb.group({
    amountEgp: [150, [Validators.required, Validators.min(50)]],
  });

  private readonly formValue = toSignal(this.redeemForm.valueChanges, {
    initialValue: this.redeemForm.getRawValue(),
  });

  readonly enteredAmountEgp = computed(() => {
    const raw = Number(this.formValue().amountEgp);
    if (!Number.isFinite(raw) || raw <= 0) {
      return 0;
    }
    return raw;
  });

  readonly isAmountValid = computed(() => {
    const amt = this.enteredAmountEgp();
    return amt >= this.minAmountEgp() && amt <= this.maxAmountEgp();
  });

  readonly requiredPoints = computed(() => {
    if (!this.isAmountValid()) {
      return 0;
    }
    return Math.ceil(this.enteredAmountEgp() * this.pointsPerEgp());
  });

  readonly insufficientBalance = computed(
    () => this.balance() === 0 || (this.isAmountValid() && this.requiredPoints() > this.balance())
  );

  readonly remainingBalance = computed(() => {
    if (!this.isAmountValid() || this.requiredPoints() > this.balance()) {
      return this.balance();
    }
    return Math.max(0, this.balance() - this.requiredPoints());
  });

  readonly canIssue = computed(
    () =>
      this.isAmountValid() &&
      this.balance() > 0 &&
      this.requiredPoints() <= this.balance() &&
      !this.isRedeeming()
  );

  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.copyResetTimer !== null) {
        clearTimeout(this.copyResetTimer);
      }
    });
  }

  ngOnInit(): void {
    this.walletService
      .loadDashboard()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Handled by WalletService
        },
      });

    this.voucherService
      .getVouchersConfig()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            const ctrl = this.redeemForm.controls.amountEgp;
            ctrl.setValidators([
              Validators.required,
              Validators.min(response.data.minAmountEgp),
              Validators.max(response.data.maxAmountEgp),
            ]);
            ctrl.updateValueAndValidity();
          }
        },
        error: () => {
          // Safe fallback defaults already set on VoucherService
        },
      });
  }

  selectPreset(amount: number): void {
    this.redeemForm.controls.amountEgp.setValue(amount);
    this.redeemForm.controls.amountEgp.markAsTouched();
    this.errorMessage.set(null);
  }

  onSubmit(): void {
    this.submitted.set(true);
    this.errorMessage.set(null);

    if (this.redeemForm.invalid) {
      this.redeemForm.markAllAsTouched();
      return;
    }

    if (this.insufficientBalance()) {
      this.errorMessage.set('رصيد نقاطك غير كافٍ لإصدار قسيمة بهذه القيمة.');
      return;
    }

    const amountEgp = this.enteredAmountEgp();

    this.voucherService
      .redeemVoucher({ amountEgp })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.issuedResult.set(response.data);
          this.copiedCode.set(false);
          this.submitted.set(false);
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) ||
                'تعذر إصدار القسيمة حالياً، يرجى المحاولة مجدداً.'
              : 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.';
          this.errorMessage.set(message);
        },
      });
  }

  closeIssuedModal(): void {
    this.issuedResult.set(null);
  }

  copyVoucherCode(code: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code);
    }
    this.copiedCode.set(true);

    if (this.copyResetTimer !== null) {
      clearTimeout(this.copyResetTimer);
    }
    this.copyResetTimer = setTimeout(() => {
      this.copiedCode.set(false);
      this.copyResetTimer = null;
    }, 2000);
  }
}
