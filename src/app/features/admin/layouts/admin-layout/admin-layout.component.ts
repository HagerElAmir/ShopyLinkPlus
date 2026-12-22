import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  AdminCardsService,
  AdminDashboardService,
  AdminMerchantsService,
  AuthService,
  SettlementService,
} from '../../../../core/services';

interface AdminNavItem {
  label: string;
  route: string;
  icon: string;
  exact?: boolean;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss',
})
export class AdminLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly adminDashboardService = inject(AdminDashboardService);
  private readonly adminMerchantsService = inject(AdminMerchantsService);
  private readonly adminCardsService = inject(AdminCardsService);
  private readonly settlementService = inject(SettlementService);

  readonly user = this.authService.currentUser;
  readonly mobileSidebarOpen = signal<boolean>(false);

  readonly userInitials = computed(() => {
    const fullName = this.user()?.fullName?.trim();
    if (!fullName) {
      return 'AD';
    }
    const parts = fullName.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2);
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`;
  });

  readonly navItems: readonly AdminNavItem[] = [
    { label: 'لوحة الإدارة', route: '/admin/dashboard', icon: 'dashboard', exact: true },
    { label: 'الشركات والفروع', route: '/admin/merchants', icon: 'storefront' },
    { label: 'التسويات وطلبات السحب', route: '/admin/settlements', icon: 'account_balance' },
    { label: 'إدارة فئات الكروت', route: '/admin/cards', icon: 'credit_card' },
  ];

  toggleMobileSidebar(): void {
    this.mobileSidebarOpen.update((open) => !open);
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen.set(false);
  }

  onLogout(): void {
    this.adminDashboardService.resetState();
    this.adminMerchantsService.resetState();
    this.adminCardsService.resetState();
    this.settlementService.resetState();
    this.authService.logout(true);
  }
}
