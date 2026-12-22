import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  AuthService,
  MerchantService,
  SettlementService,
} from '../../../../core/services';

interface MerchantNavItem {
  label: string;
  route: string;
  icon: string;
  exact?: boolean;
}

@Component({
  selector: 'app-merchant-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './merchant-layout.component.html',
  styleUrl: './merchant-layout.component.scss',
})
export class MerchantLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly merchantService = inject(MerchantService);
  private readonly settlementService = inject(SettlementService);

  readonly user = this.authService.currentUser;
  readonly mobileSidebarOpen = signal<boolean>(false);

  readonly isBranchUser = computed(() => this.user()?.role === 'BranchUser');
  readonly isMerchantOwner = computed(() => this.user()?.role === 'MerchantOwner');

  readonly roleBadgeLabel = computed(() =>
    this.isBranchUser() ? 'كاشير فرع' : 'الإدارة المالية'
  );

  readonly userInitials = computed(() => {
    const fullName = this.user()?.fullName?.trim();
    if (!fullName) {
      return 'SH';
    }
    const parts = fullName.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2);
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`;
  });

  // Strict role-based menu items — "إدارة الفروع" is EXCLUDED (Admin-only)
  readonly navItems = computed<readonly MerchantNavItem[]>(() => {
    if (this.isBranchUser()) {
      return [
        { label: 'نقطة الكاشير', route: '/merchant/pos', icon: 'point_of_sale', exact: true },
        { label: 'مسح القسائم', route: '/merchant/scan', icon: 'qr_code_scanner' },
        { label: 'سجل الخصومات', route: '/merchant/redemptions', icon: 'receipt_long' },
        { label: 'التسويات المالية', route: '/merchant/settlements', icon: 'account_balance' },
      ];
    }

    return [
      { label: 'نقطة الكاشير', route: '/merchant/pos', icon: 'point_of_sale', exact: true },
      { label: 'سجل الخصومات', route: '/merchant/redemptions', icon: 'receipt_long' },
      { label: 'التسويات المالية', route: '/merchant/settlements', icon: 'account_balance' },
    ];
  });

  toggleMobileSidebar(): void {
    this.mobileSidebarOpen.update((open) => !open);
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen.set(false);
  }

  onLogout(): void {
    this.merchantService.resetState();
    this.settlementService.resetState();
    this.authService.logout(true);
  }
}
