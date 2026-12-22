import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MerchantCategory, MerchantDto } from '../../../../core/models';
import { AdminMerchantsService } from '../../../../core/services';

type MerchantStatusFilter = 'All' | 'Active' | 'Inactive';

@Component({
  selector: 'app-admin-merchants',
  standalone: true,
  imports: [FormsModule, RouterLink, DecimalPipe],
  templateUrl: './admin-merchants.component.html',
  styleUrl: './admin-merchants.component.scss',
})
export class AdminMerchantsComponent implements OnInit {
  private readonly merchantsService = inject(AdminMerchantsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly merchants = this.merchantsService.merchants;
  readonly isLoading = this.merchantsService.isLoading;

  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<MerchantStatusFilter>('All');
  readonly confirmToggleTarget = signal<MerchantDto | null>(null);

  readonly activeCount = computed(() => this.merchants().filter((m) => m.isActive).length);
  readonly inactiveCount = computed(() => this.merchants().filter((m) => !m.isActive).length);

  readonly filteredMerchants = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();

    return this.merchants().filter((merchant) => {
      if (status === 'Active' && !merchant.isActive) {
        return false;
      }
      if (status === 'Inactive' && merchant.isActive) {
        return false;
      }

      if (!query) {
        return true;
      }

      const categoryText = this.categoryLabel(merchant.category).toLowerCase();
      return (
        merchant.name.toLowerCase().includes(query) ||
        categoryText.includes(query) ||
        (merchant.bankDetails ?? '').toLowerCase().includes(query) ||
        merchant.ownerEmail.toLowerCase().includes(query)
      );
    });
  });

  ngOnInit(): void {
    this.merchantsService
      .loadMerchants()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => {} });
  }

  setStatusFilter(filter: MerchantStatusFilter): void {
    this.statusFilter.set(filter);
  }

  requestToggleStatus(merchant: MerchantDto): void {
    this.confirmToggleTarget.set(merchant);
  }

  cancelToggleStatus(): void {
    this.confirmToggleTarget.set(null);
  }

  confirmToggleStatus(): void {
    const target = this.confirmToggleTarget();
    if (!target) {
      return;
    }

    this.merchantsService
      .toggleMerchantStatus(target.id, !target.isActive)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.confirmToggleTarget.set(null),
        error: () => this.confirmToggleTarget.set(null),
      });
  }

  categoryLabel(category: MerchantCategory): string {
    switch (category) {
      case 'Restaurants':
        return 'مطاعم وكافيهات';
      case 'Shopping':
        return 'تسوق وسوبر ماركت';
      case 'Entertainment':
        return 'ترفيه وسينما';
      case 'Pharmacies':
        return 'رعاية صحية وصيدليات';
      case 'Services':
        return 'خدمات';
    }
  }
}
