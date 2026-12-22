import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, delay, finalize, of, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AdminAuditLogItem,
  AdminDashboardData,
  AdminDashboardKpis,
  AdminDateRange,
  ApiResponse,
  PendingPayoutSummaryItem,
  RevenueSettlementSummary,
} from '../models';

const DEFAULT_KPIS: AdminDashboardKpis = {
  activeMerchantsCount: 0,
  activeMerchantsDeltaLabel: 'لا توجد شركات جديدة بعد',
  cardTiersCount: 0,
  cardTiersBreakdownLabel: '0 أونلاين و0 أوفلاين',
  totalPlatformRevenueEgp: 0,
  revenueDeltaLabel: '0% عن الفترة السابقة',
  pendingPayoutsCount: 0,
  pendingPayoutsTotalEgp: 0,
};

const DEFAULT_REVENUE_SUMMARY: RevenueSettlementSummary = {
  totalCardRevenueEgp: 0,
  totalApprovedSettlementsEgp: 0,
  netPlatformFeesEgp: 0,
  points: [],
};

@Injectable({ providedIn: 'root' })
export class AdminDashboardService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiUrl}/admin/dashboard`;

  private readonly _range = signal<AdminDateRange>('30d');
  private readonly _kpis = signal<AdminDashboardKpis>(DEFAULT_KPIS);
  private readonly _revenueSummary = signal<RevenueSettlementSummary>(DEFAULT_REVENUE_SUMMARY);
  private readonly _pendingPayouts = signal<PendingPayoutSummaryItem[]>([]);
  private readonly _auditLogs = signal<AdminAuditLogItem[]>([]);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  readonly range = this._range.asReadonly();
  readonly kpis = this._kpis.asReadonly();
  readonly revenueSummary = this._revenueSummary.asReadonly();
  readonly pendingPayouts = this._pendingPayouts.asReadonly();
  readonly auditLogs = this._auditLogs.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly error = this._error.asReadonly();

  loadDashboard(range: AdminDateRange = this._range()): Observable<ApiResponse<AdminDashboardData>> {
    this._range.set(range);
    this._isLoading.set(true);
    this._error.set(null);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<AdminDashboardData>>({
          success: true,
          message: 'تم جلب بيانات لوحة الإدارة',
          data: {
            range,
            kpis: DEFAULT_KPIS,
            revenueVsSettlements: DEFAULT_REVENUE_SUMMARY,
            pendingPayouts: [],
            recentAuditLogs: [],
          },
        }).pipe(delay(300))
      : this.http.get<ApiResponse<AdminDashboardData>>(this.apiBase, {
          params: new HttpParams().set('range', range),
        });

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._kpis.set(response.data.kpis);
          this._revenueSummary.set(response.data.revenueVsSettlements);
          this._pendingPayouts.set(response.data.pendingPayouts ?? []);
          this._auditLogs.set(response.data.recentAuditLogs ?? []);
        }
      }),
      catchError((err: unknown) => {
        this._error.set('تعذر تحميل بيانات لوحة الإدارة حالياً، يرجى المحاولة مرة أخرى.');
        return throwError(() => err);
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  resetState(): void {
    this._range.set('30d');
    this._kpis.set(DEFAULT_KPIS);
    this._revenueSummary.set(DEFAULT_REVENUE_SUMMARY);
    this._pendingPayouts.set([]);
    this._auditLogs.set([]);
    this._error.set(null);
  }
}
