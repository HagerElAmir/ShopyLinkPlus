import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { SettlementStatus } from '../../../../core/models';
import { AuthService, MerchantService } from '../../../../core/services';

@Component({
  selector: 'app-merchant-redemptions',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  templateUrl: './redemptions.component.html',
  styleUrl: './redemptions.component.scss',
})
export class RedemptionsComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly merchantService = inject(MerchantService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isOwner = computed(() => this.authService.currentUser()?.role === 'MerchantOwner');
  readonly redemptions = this.merchantService.redemptions;
  readonly totalCount = this.merchantService.totalRedemptionsCount;
  readonly branches = this.merchantService.branches;
  readonly isLoading = this.merchantService.isLoading;

  readonly dateFrom = signal<string>('');
  readonly dateTo = signal<string>('');
  readonly voucherCode = signal<string>('');
  readonly settlementStatus = signal<SettlementStatus | ''>('');
  readonly branchId = signal<string>('');
  readonly page = signal<number>(1);
  readonly pageSize = 10;

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / this.pageSize)));

  ngOnInit(): void {
    if (this.isOwner()) {
      this.merchantService
        .getMerchantBranches()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ error: () => {} });
    }
    this.applyFilters();
  }

  applyFilters(resetPage = true): void {
    if (resetPage) {
      this.page.set(1);
    }

    this.merchantService
      .getRedemptions({
        dateFrom: this.dateFrom() || undefined,
        dateTo: this.dateTo() || undefined,
        voucherCode: this.voucherCode() || undefined,
        settlementStatus: this.settlementStatus(),
        branchId: this.isOwner() ? this.branchId() || undefined : undefined,
        page: this.page(),
        pageSize: this.pageSize,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => {} });
  }

  resetFilters(): void {
    this.dateFrom.set('');
    this.dateTo.set('');
    this.voucherCode.set('');
    this.settlementStatus.set('');
    this.branchId.set('');
    this.applyFilters(true);
  }

  changePage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) {
      return;
    }
    this.page.set(nextPage);
    this.applyFilters(false);
  }

  exportCsv(): void {
    const rows = this.redemptions();
    if (rows.length === 0 || typeof window === 'undefined') {
      return;
    }

    const header = [
      'VoucherCode',
      'Branch',
      'Customer',
      'Date',
      'GrossEGP',
      'PlatformFeeEGP',
      'NetEGP',
      'SettlementStatus',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.voucherCode,
          `"${r.branchName}"`,
          `"${r.customerMaskedName}"`,
          r.redeemedAt,
          r.grossAmountEgp,
          r.platformFeeEgp,
          r.netAmountEgp,
          r.settlementStatus,
        ].join(',')
      ),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `redemptions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  statusLabel(status: SettlementStatus): string {
    switch (status) {
      case 'PendingPayout':
        return 'معلق للصرف';
      case 'InPayoutBatch':
        return 'ضمن دفعة صرف';
      case 'Settled':
        return 'تمت التسوية';
      case 'Reversed':
        return 'ملغاة / معكوسة';
    }
  }

  statusClasses(status: SettlementStatus): string {
    switch (status) {
      case 'Settled':
        return 'bg-mint-container text-on-mint-container';
      case 'InPayoutBatch':
        return 'bg-sapphire-container text-sapphire';
      case 'PendingPayout':
        return 'bg-amber-container text-on-amber-container';
      case 'Reversed':
        return 'bg-error-container text-on-error-container';
    }
  }

  formatDateTime(isoDate: string): string {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) {
      return isoDate;
    }
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  }
}
