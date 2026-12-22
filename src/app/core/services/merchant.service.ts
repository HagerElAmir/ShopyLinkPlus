import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, delay, finalize, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  BranchDto,
  MerchantPosKpis,
  MerchantRedemptionDto,
  PaginatedResponse,
  RedemptionsFilter,
  VoucherVerificationResult,
} from '../models';
import { NotificationService } from './notification.service';

const DEFAULT_POS_KPIS: MerchantPosKpis = {
  redeemedTodayCount: 0,
  totalDiscountsTodayEgp: 0,
  pendingSettlementEgp: 0,
};

@Injectable({ providedIn: 'root' })
export class MerchantService {
  private readonly http = inject(HttpClient);
  private readonly notifications = inject(NotificationService);

  private readonly apiBase = `${environment.apiUrl}/merchant`;

  private readonly _kpis = signal<MerchantPosKpis>(DEFAULT_POS_KPIS);
  private readonly _todayRedemptions = signal<MerchantRedemptionDto[]>([]);
  private readonly _redemptions = signal<MerchantRedemptionDto[]>([]);
  private readonly _totalRedemptionsCount = signal<number>(0);
  private readonly _branches = signal<BranchDto[]>([]);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _isVerifying = signal<boolean>(false);
  private readonly _isRedeeming = signal<boolean>(false);

  readonly kpis = this._kpis.asReadonly();
  readonly todayRedemptions = this._todayRedemptions.asReadonly();
  readonly redemptions = this._redemptions.asReadonly();
  readonly totalRedemptionsCount = this._totalRedemptionsCount.asReadonly();
  readonly branches = this._branches.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isVerifying = this._isVerifying.asReadonly();
  readonly isRedeeming = this._isRedeeming.asReadonly();

  loadPosOverview(): Observable<ApiResponse<{ kpis: MerchantPosKpis; todayRedemptions: MerchantRedemptionDto[] }>> {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<{ kpis: MerchantPosKpis; todayRedemptions: MerchantRedemptionDto[] }>>({
          success: true,
          message: 'تم جلب ملخص نقطة الكاشير',
          data: {
            kpis: this._kpis(),
            todayRedemptions: this._todayRedemptions(),
          },
        }).pipe(delay(300))
      : this.http.get<ApiResponse<{ kpis: MerchantPosKpis; todayRedemptions: MerchantRedemptionDto[] }>>(
          `${this.apiBase}/pos/overview`
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._kpis.set(response.data.kpis);
          this._todayRedemptions.set(response.data.todayRedemptions ?? []);
        }
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  verifyVoucher(code: string): Observable<ApiResponse<VoucherVerificationResult>> {
    this._isVerifying.set(true);
    const normalized = code.trim().toUpperCase();

    const request$ = environment.useMockAuth
      ? of<ApiResponse<VoucherVerificationResult>>({
          success: true,
          message: 'تم التحقق من القسيمة',
          data: {
            code: normalized,
            isValid: normalized.startsWith('VCH-'),
            rejectionReason: normalized.startsWith('VCH-')
              ? undefined
              : 'صيغة كود القسيمة غير صحيحة أو القسيمة غير موجودة.',
          },
        }).pipe(delay(450))
      : this.http.get<ApiResponse<VoucherVerificationResult>>(
          `${this.apiBase}/vouchers/verify`,
          { params: new HttpParams().set('code', normalized) }
        );

    return request$.pipe(finalize(() => this._isVerifying.set(false)));
  }

  redeemVoucher(code: string): Observable<ApiResponse<MerchantRedemptionDto>> {
    this._isRedeeming.set(true);
    const normalized = code.trim().toUpperCase();

    const request$ = environment.useMockAuth
      ? of<ApiResponse<MerchantRedemptionDto>>({
          success: true,
          message: 'تم تأكيد وخصم القسيمة بنجاح!',
          data: {
            id: `rdm_${Date.now()}`,
            voucherCode: normalized,
            branchId: 'br_mock_104',
            branchName: 'الفرع الحالي',
            branchCode: 'BR-104',
            customerMaskedName: 'عميل م***',
            redeemedAt: new Date().toISOString(),
            grossAmountEgp: 0,
            platformFeeEgp: 0,
            netAmountEgp: 0,
            settlementStatus: 'PendingPayout',
          },
        }).pipe(delay(550))
      : this.http.post<ApiResponse<MerchantRedemptionDto>>(
          `${this.apiBase}/vouchers/redeem`,
          { code: normalized }
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          const redemption = response.data;
          this._todayRedemptions.update((list) => [redemption, ...list]);
          this._redemptions.update((list) => [redemption, ...list]);
          this._kpis.update((kpi) => ({
            redeemedTodayCount: kpi.redeemedTodayCount + 1,
            totalDiscountsTodayEgp: kpi.totalDiscountsTodayEgp + redemption.grossAmountEgp,
            pendingSettlementEgp: kpi.pendingSettlementEgp + redemption.netAmountEgp,
          }));
          this.notifications.success(response.message || 'تم خصم القسيمة بنجاح');
        }
      }),
      finalize(() => this._isRedeeming.set(false))
    );
  }

  getRedemptions(
    filter: RedemptionsFilter
  ): Observable<ApiResponse<PaginatedResponse<MerchantRedemptionDto>>> {
    this._isLoading.set(true);

    let params = new HttpParams();
    if (filter.dateFrom) params = params.set('dateFrom', filter.dateFrom);
    if (filter.dateTo) params = params.set('dateTo', filter.dateTo);
    if (filter.voucherCode) params = params.set('voucherCode', filter.voucherCode.trim().toUpperCase());
    if (filter.settlementStatus) params = params.set('settlementStatus', filter.settlementStatus);
    if (filter.branchId) params = params.set('branchId', filter.branchId);
    if (filter.page) params = params.set('page', String(filter.page));
    if (filter.pageSize) params = params.set('pageSize', String(filter.pageSize));

    const request$ = environment.useMockAuth
      ? of<ApiResponse<PaginatedResponse<MerchantRedemptionDto>>>({
          success: true,
          message: 'تم جلب سجل الخصومات',
          data: {
            items: this._redemptions(),
            totalCount: this._redemptions().length,
            pageNumber: filter.page ?? 1,
            pageSize: filter.pageSize ?? 10,
            totalPages: Math.max(1, Math.ceil(this._redemptions().length / (filter.pageSize ?? 10))),
          },
        }).pipe(delay(300))
      : this.http.get<ApiResponse<PaginatedResponse<MerchantRedemptionDto>>>(
          `${this.apiBase}/redemptions`,
          { params }
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._redemptions.set(response.data.items ?? []);
          this._totalRedemptionsCount.set(response.data.totalCount ?? 0);
        }
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  getMerchantBranches(): Observable<ApiResponse<BranchDto[]>> {
    const request$ = environment.useMockAuth
      ? of<ApiResponse<BranchDto[]>>({
          success: true,
          message: 'تم جلب الفروع',
          data: this._branches(),
        }).pipe(delay(250))
      : this.http.get<ApiResponse<BranchDto[]>>(`${this.apiBase}/branches`);

    return request$.pipe(
      tap((response) => {
        if (response.success) {
          this._branches.set(response.data ?? []);
        }
      })
    );
  }

  resetState(): void {
    this._kpis.set(DEFAULT_POS_KPIS);
    this._todayRedemptions.set([]);
    this._redemptions.set([]);
    this._totalRedemptionsCount.set(0);
    this._branches.set([]);
  }
}
