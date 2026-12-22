import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  AuthService,
  CardsService,
  TransferService,
  VoucherService,
  WalletService,
} from '../../../../core/services';

interface CustomerNavItem {
  label: string;
  route: string;
  icon: string;
  exact?: boolean;
}

@Component({
  selector: 'app-customer-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './customer-layout.component.html',
  styleUrl: './customer-layout.component.scss',
})
export class CustomerLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly walletService = inject(WalletService);
  private readonly cardsService = inject(CardsService);
  private readonly transferService = inject(TransferService);
  private readonly voucherService = inject(VoucherService);

  readonly user = this.authService.currentUser;
  readonly unreadNotificationsCount = this.walletService.unreadNotificationsCount;
  readonly mobileMenuOpen = signal<boolean>(false);

  readonly userInitials = computed(() => {
    const fullName = this.user()?.fullName?.trim();
    if (!fullName) {
      return 'SL';
    }
    const parts = fullName.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2);
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`;
  });

  readonly accountNumber = computed(() => this.user()?.accountNumber ?? 'SLP-0001042');

  readonly navItems: readonly CustomerNavItem[] = [
    { label: 'الرئيسية', route: '/customer/dashboard', icon: 'home', exact: true },
    { label: 'كروتي', route: '/customer/cards', icon: 'credit_card' },
    { label: 'شحن كارت', route: '/customer/recharge', icon: 'add_card' },
    { label: 'استبدال النقاط', route: '/customer/redeem', icon: 'redeem' },
    { label: 'تحويل النقاط', route: '/customer/transfer', icon: 'swap_horiz' },
    { label: 'قسائمي', route: '/customer/vouchers', icon: 'confirmation_number' },
    { label: 'الشركات المتعاقدة', route: '/customer/merchants', icon: 'storefront' },
  ];

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  onLogout(): void {
    this.walletService.resetState();
    this.cardsService.resetState();
    this.transferService.resetState();
    this.voucherService.resetState();
    this.authService.logout(true);
  }
}
