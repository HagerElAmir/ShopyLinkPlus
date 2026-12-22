import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { PayoutRequestDto, PayoutStatus } from '../../../../core/models';
import { SettlementService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';

type AdminSettlementView = PayoutStatus | 'FeeLedger';

@Component({
  selector: 'app-admin-settlements',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, FormErrorComponent, LoadingSpinnerComponent],
  templateUrl: './admin-settlements.component.html',
  styleUrl: './admin-settlements.component.scss',
})
export class AdminSettlementsComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly settlementService = inject(SettlementService);
  private readonly destroyRef = inject(DestroyRef);

  readonly highlightedId = signal<string | null>(null);

  readonly kpis = this.settlementService.adminKpis;
  readonly payouts = this.settlementService.adminPayouts;
  readonly feeLedger = this.settlementService.feeLedger;
  readonly isLoading = this.settlementService.isLoading;
  readonly isProcessing = this.settlementService.isProcessingAction;

  readonly activeTab = signal<AdminSettlementView>('Pending');
  readonly rejectTarget = signal<PayoutRequestDto | null>(null);
  readonly markPaidTarget = signal<PayoutRequestDto | null>(null);
  readonly rejectSubmitted = signal<boolean>(false);
  readonly paidSubmitted = signal<boolean>(false);

  readonly filteredPayouts = computed(() => {
    const tab = this.activeTab();
    if (tab === 'FeeLedger') {
      return [];
    }
    return this.payouts().filter((p) => p.status === tab);
  });

  readonly rejectForm = this.fb.group({
    rejectionReason: ['', [Validators.required, Validators.minLength(5)]],
  });

  readonly markPaidForm = this.fb.group({
    bankReferenceNumber: ['', [Validators.required, Validators.minLength(4)]],
    paidAt: [new Date().toISOString().slice(0, 10), [Validators.required]],
  });

  ngOnInit(): void {
    const highlight = this.route.snapshot.queryParamMap.get('highlight');
    if (highlight) {
      this.highlightedId.set(highlight);
      this.activeTab.set('Pending');
    }

    this.settlementService
      .loadAdminSettlements()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => {} });
  }

  setTab(tab: AdminSettlementView): void {
    this.activeTab.set(tab);
  }

  approve(payout: PayoutRequestDto): void {
    this.settlementService
      .approvePayout(payout.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => {} });
  }

  openRejectModal(payout: PayoutRequestDto): void {
    this.rejectTarget.set(payout);
    this.rejectSubmitted.set(false);
    this.rejectForm.reset({ rejectionReason: '' });
  }

  closeRejectModal(): void {
    this.rejectTarget.set(null);
  }

  submitReject(): void {
    this.rejectSubmitted.set(true);
    const target = this.rejectTarget();
    if (!target || this.rejectForm.invalid) {
      this.rejectForm.markAllAsTouched();
      return;
    }

    this.settlementService
      .rejectPayout(target.id, {
        rejectionReason: this.rejectForm.controls.rejectionReason.value.trim(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.rejectTarget.set(null),
        error: () => {},
      });
  }

  openMarkPaidModal(payout: PayoutRequestDto): void {
    this.markPaidTarget.set(payout);
    this.paidSubmitted.set(false);
    this.markPaidForm.reset({
      bankReferenceNumber: '',
      paidAt: new Date().toISOString().slice(0, 10),
    });
  }

  closeMarkPaidModal(): void {
    this.markPaidTarget.set(null);
  }

  submitMarkPaid(): void {
    this.paidSubmitted.set(true);
    const target = this.markPaidTarget();
    if (!target || this.markPaidForm.invalid) {
      this.markPaidForm.markAllAsTouched();
      return;
    }

    const raw = this.markPaidForm.getRawValue();
    this.settlementService
      .markPayoutPaid(target.id, {
        bankReferenceNumber: raw.bankReferenceNumber.trim(),
        paidAt: raw.paidAt,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.markPaidTarget.set(null),
        error: () => {},
      });
  }

  formatDate(isoDate: string): string {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) {
      return isoDate;
    }
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  }
}
