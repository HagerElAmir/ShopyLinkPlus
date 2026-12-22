import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { QRCodeComponent } from 'angularx-qrcode';
import { Voucher } from '../../../../core/models';
import { VoucherService } from '../../../../core/services';

type VoucherFilterTab = 'Active' | 'Past';

@Component({
  selector: 'app-my-vouchers',
  standalone: true,
  imports: [RouterLink, DecimalPipe, QRCodeComponent],
  templateUrl: './my-vouchers.component.html',
  styleUrl: './my-vouchers.component.scss',
})
export class MyVouchersComponent implements OnInit {
  private readonly voucherService = inject(VoucherService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = this.voucherService.isLoading;
  readonly error = this.voucherService.error;
  readonly activeVouchers = this.voucherService.activeVouchers;
  readonly pastVouchers = this.voucherService.pastVouchers;

  readonly selectedTab = signal<VoucherFilterTab>('Active');
  readonly copiedVoucherCode = signal<string | null>(null);
  readonly selectedQrVoucher = signal<Voucher | null>(null);

  readonly displayedVouchers = computed(() =>
    this.selectedTab() === 'Active' ? this.activeVouchers() : this.pastVouchers()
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
    this.reloadVouchers();
  }

  reloadVouchers(): void {
    this.voucherService
      .getVouchers()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Error signal is managed by VoucherService
        },
      });
  }

  setTab(tab: VoucherFilterTab): void {
    this.selectedTab.set(tab);
  }

  copyCode(code: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code);
    }

    this.copiedVoucherCode.set(code);
    if (this.copyResetTimer !== null) {
      clearTimeout(this.copyResetTimer);
    }
    this.copyResetTimer = setTimeout(() => {
      this.copiedVoucherCode.set(null);
      this.copyResetTimer = null;
    }, 2000);
  }

  openQrModal(voucher: Voucher): void {
    this.selectedQrVoucher.set(voucher);
  }

  closeQrModal(): void {
    this.selectedQrVoucher.set(null);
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
