import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  AdminAuditActionType,
  AdminAuditStatus,
  AdminDateRange,
} from '../../../../core/models';
import { AdminDashboardService } from '../../../../core/services';

interface DateRangeOption {
  value: AdminDateRange;
  label: string;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss',
})
export class AdminDashboardComponent implements OnInit {
  private readonly dashboardService = inject(AdminDashboardService);
  private readonly destroyRef = inject(DestroyRef);

  readonly rangeOptions: readonly DateRangeOption[] = [
    { value: '7d', label: 'آخر 7 أيام' },
    { value: '30d', label: 'آخر 30 يوماً' },
    { value: '90d', label: 'آخر 90 يوماً' },
  ];

  readonly range = this.dashboardService.range;
  readonly kpis = this.dashboardService.kpis;
  readonly revenueSummary = this.dashboardService.revenueSummary;
  readonly pendingPayouts = this.dashboardService.pendingPayouts;
  readonly auditLogs = this.dashboardService.auditLogs;
  readonly isLoading = this.dashboardService.isLoading;
  readonly error = this.dashboardService.error;

  readonly maxChartValue = computed(() => {
    const points = this.revenueSummary().points;
    if (points.length === 0) {
      return 1;
    }
    const maxVal = points.reduce(
      (max, pt) => Math.max(max, pt.cardRevenueEgp, pt.voucherSettlementsEgp),
      0
    );
    return maxVal > 0 ? maxVal : 1;
  });

  readonly chartAxisTicks = computed(() => {
    const max = this.maxChartValue();
    if (this.revenueSummary().points.length === 0) {
      return ['0'];
    }
    return [1, 0.75, 0.5, 0.25, 0].map((ratio) => {
      const value = Math.round(max * ratio);
      return value >= 1000 ? `${Math.round(value / 1000)}k` : String(value);
    });
  });

  ngOnInit(): void {
    this.selectRange(this.range());
  }

  selectRange(range: AdminDateRange): void {
    this.dashboardService
      .loadDashboard(range)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Handled via dashboardService.error signal
        },
      });
  }

  barHeightPercent(value: number): number {
    if (value <= 0) {
      return 0;
    }
    const pct = (value / this.maxChartValue()) * 100;
    return Math.min(100, Math.max(6, Math.round(pct)));
  }

  auditTypeLabel(type: AdminAuditActionType): string {
    switch (type) {
      case 'NewMerchant':
        return 'شركة جديدة';
      case 'AddBranch':
        return 'إضافة فرع';
      case 'CardBatch':
        return 'توليد دفعة كروت';
    }
  }

  auditTypeClasses(type: AdminAuditActionType): string {
    switch (type) {
      case 'NewMerchant':
        return 'bg-sapphire-container text-sapphire';
      case 'AddBranch':
        return 'bg-coral-container text-on-coral-container';
      case 'CardBatch':
        return 'bg-amber-container text-on-amber-container';
    }
  }

  auditStatusLabel(status: AdminAuditStatus): string {
    switch (status) {
      case 'Completed':
        return 'مكتمل';
      case 'Activated':
        return 'مفعل';
      case 'Exported':
        return 'تم التصدير';
      case 'Failed':
        return 'فشل';
    }
  }

  auditStatusClasses(status: AdminAuditStatus): string {
    return status === 'Failed'
      ? 'bg-error-container text-on-error-container'
      : 'bg-mint-container text-on-mint-container';
  }

  formatDateTime(isoDate: string): string {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) {
      return isoDate;
    }
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  }
}
