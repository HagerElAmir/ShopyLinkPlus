import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PayoutMethod, PayoutStatus } from '../../../../core/models';
import { AuthService, SettlementService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';

@Component({
  selector: 'app-merchant-settlements',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, FormErrorComponent, LoadingSpinnerComponent],
  templateUrl: './merchant-settlements.component.html',
  styleUrl: './merchant-settlements.component.scss',
})
export class MerchantSettlementsComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly settlementService = inject(SettlementService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isOwner = computed(() => this.authService.currentUser()?.role === 'MerchantOwner');
  readonly summary = this.settlementService.merchantSummary;
  readonly payouts = this.settlementService.merchantPayouts;
  readonly isLoading = this.settlementService.isLoading;
  readonly isSubmitting = this.settlementService.isSubmittingPayout;

  readonly payoutModalOpen = signal<boolean>(false);
  readonly submitted = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly payoutForm = this.fb.group({
    payoutMethod: ['BankTransfer' as PayoutMethod, [Validators.required]],
    destinationDetails: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    this.settlementService
      .loadMerchantSettlements()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => {} });
  }

  openPayoutModal(): void {
    this.errorMessage.set(null);
    this.submitted.set(false);
    this.payoutForm.reset({ payoutMethod: 'BankTransfer', destinationDetails: '' });
    this.payoutModalOpen.set(true);
  }

  closePayoutModal(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.payoutModalOpen.set(false);
  }

  submitPayoutRequest(): void {
    this.submitted.set(true);
    this.errorMessage.set(null);

    if (this.payoutForm.invalid) {
      this.payoutForm.markAllAsTouched();
      return;
    }

    const raw = this.payoutForm.getRawValue();
    this.settlementService
      .requestPayout({
        payoutMethod: raw.payoutMethod,
        destinationDetails: raw.destinationDetails.trim(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.payoutModalOpen.set(false);
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) || 'تعذر إرسال طلب السحب حالياً.'
              : 'حدث خطأ غير متوقع.';
          this.errorMessage.set(message);
        },
      });
  }

  payoutMethodLabel(method: PayoutMethod): string {
    switch (method) {
      case 'BankTransfer':
        return 'تحويل بنكي';
      case 'InstaPay':
        return 'InstaPay';
      case 'Wallet':
        return 'محفظة إلكترونية';
    }
  }

  statusLabel(status: PayoutStatus): string {
    switch (status) {
      case 'Pending':
        return 'قيد المراجعة';
      case 'Approved':
        return 'تمت الموافقة';
      case 'Paid':
        return 'تم الصرف';
      case 'Rejected':
        return 'مرفوض';
    }
  }

  statusClasses(status: PayoutStatus): string {
    switch (status) {
      case 'Paid':
        return 'bg-mint-container text-on-mint-container';
      case 'Approved':
        return 'bg-sapphire-container text-sapphire';
      case 'Pending':
        return 'bg-amber-container text-on-amber-container';
      case 'Rejected':
        return 'bg-error-container text-on-error-container';
    }
  }

  formatDate(isoDate: string): string {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) {
      return isoDate;
    }
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed);
  }
}
