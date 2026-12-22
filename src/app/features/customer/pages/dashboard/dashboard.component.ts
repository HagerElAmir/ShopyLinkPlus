import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TransactionStatus } from '../../../../core/models';
import { AuthService, WalletService } from '../../../../core/services';

interface QuickActionTile {
  label: string;
  route: string;
  icon: string;
  accent?: boolean;
}

@Component({
  selector: 'app-customer-dashboard',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly walletService = inject(WalletService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly walletSummary = this.walletService.walletSummary;
  readonly estimatedEgpValue = this.walletService.estimatedEgpValue;
  readonly transactions = this.walletService.transactions;
  readonly isLoading = this.walletService.isLoading;
  readonly error = this.walletService.error;

  readonly accountNumber = computed(
    () =>
      this.authService.currentUser()?.accountNumber ??
      this.walletSummary().accountNumber ??
      'SLP-0001042'
  );

  readonly quickActions: readonly QuickActionTile[] = [
    { label: 'شحن كارت', route: '/customer/recharge', icon: 'add_card' },
    { label: 'شراء كروت', route: '/customer/buy-card', icon: 'shopping_bag' },
    { label: 'استبدال النقاط', route: '/customer/redeem', icon: 'redeem', accent: true },
    { label: 'قسائمي', route: '/customer/vouchers', icon: 'confirmation_number' },
    { label: 'الشركات', route: '/customer/merchants', icon: 'storefront' },
    { label: 'تحويل النقاط', route: '/customer/transfer', icon: 'swap_horiz' },
  ];

  ngOnInit(): void {
    this.reloadDashboard();
  }

  reloadDashboard(): void {
    this.walletService
      .loadDashboard()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Error signal is managed by WalletService
        },
      });
  }

  formatTransactionDate(isoDate: string): string {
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

  statusLabel(status: TransactionStatus): string {
    switch (status) {
      case 'Completed':
        return 'مكتملة';
      case 'ActiveVoucher':
        return 'قسيمة نشطة';
      case 'Transferred':
        return 'تم التحويل';
      case 'Pending':
        return 'قيد المعالجة';
      case 'Failed':
        return 'فشلت';
    }
  }

  statusBadgeClasses(status: TransactionStatus): string {
    switch (status) {
      case 'Completed':
      case 'Transferred':
        return 'bg-mint-container text-on-mint-container';
      case 'ActiveVoucher':
        return 'bg-coral-container text-on-coral-container';
      case 'Pending':
        return 'bg-amber-container text-on-amber-container';
      case 'Failed':
        return 'bg-error-container text-on-error-container';
    }
  }
}
