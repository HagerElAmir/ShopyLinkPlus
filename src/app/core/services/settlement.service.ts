import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, delay, finalize, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AdminSettlementKpis,
  ApiResponse,
  CreatePayoutRequest,
  MarkPayoutPaidRequest,
  MerchantSettlementSummary,
  PayoutRequestDto,
  PayoutStatus,
  PlatformFeeLedgerDto,
  RejectPayoutRequest,
} from '../models';
import { NotificationService } from './notification.service';

const DEFAULT_MERCHANT_SUMMARY: MerchantSettlementSummary = {
  totalGrossEgp: 0,
  totalPlatformFeesEgp: 0,
  pendingNetPayoutEgp: 0,
  totalSettledEgp: 0,
};

const DEFAULT_ADMIN_KPIS: AdminSettlementKpis = {
  totalPlatformRevenueEgp: 0,
  pendingPayoutRequestsCount: 0,
  totalPaidToMerchantsEgp: 0,
};

@Injectable({ providedIn: 'root' })
export class SettlementService {
  private readonly http = inject(HttpClient);
  private readonly notifications = inject(NotificationService);

  private readonly merchantApiBase = `${environment.apiUrl}/merchant`;
  private readonly adminApiBase = `${environment.apiUrl}/admin/settlements`;

  // Merchant-side signals
  private readonly _merchantSummary = signal<MerchantSettlementSummary>(DEFAULT_MERCHANT_SUMMARY);
  private readonly _merchantPayouts = signal<PayoutRequestDto[]>([]);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _isSubmittingPayout = signal<boolean>(false);

  // Admin-side signals
  private readonly _adminKpis = signal<AdminSettlementKpis>(DEFAULT_ADMIN_KPIS);
  private readonly _adminPayouts = signal<PayoutRequestDto[]>([]);
  private readonly _feeLedger = signal<PlatformFeeLedgerDto[]>([]);
  private readonly _isProcessingAction = signal<boolean>(false);

  readonly merchantSummary = this._merchantSummary.asReadonly();
  readonly merchantPayouts = this._merchantPayouts.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSubmittingPayout = this._isSubmittingPayout.asReadonly();

  readonly adminKpis = this._adminKpis.asReadonly();
  readonly adminPayouts = this._adminPayouts.asReadonly();
  readonly feeLedger = this._feeLedger.asReadonly();
  readonly isProcessingAction = this._isProcessingAction.asReadonly();

  // ---------------------------------------------------------------------------
  // Merchant Portal Endpoints
  // ---------------------------------------------------------------------------

  loadMerchantSettlements(): Observable<
    ApiResponse<{ summary: MerchantSettlementSummary; payouts: PayoutRequestDto[] }>
  > {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<{ summary: MerchantSettlementSummary; payouts: PayoutRequestDto[] }>>({
          success: true,
          message: 'تم جلب بيانات التسويات المالية',
          data: {
            summary: this._merchantSummary(),
            payouts: this._merchantPayouts(),
          },
        }).pipe(delay(300))
      : this.http.get<ApiResponse<{ summary: MerchantSettlementSummary; payouts: PayoutRequestDto[] }>>(
          `${this.merchantApiBase}/settlements`
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._merchantSummary.set(response.data.summary);
          this._merchantPayouts.set(response.data.payouts ?? []);
        }
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  requestPayout(payload: CreatePayoutRequest): Observable<ApiResponse<PayoutRequestDto>> {
    this._isSubmittingPayout.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<PayoutRequestDto>>({
          success: true,
          message: 'تم إرسال طلب سحب المستحقات بنجاح للمراجعة المالية.',
          data: {
            id: `pay_${Date.now()}`,
            requestNumber: `PAY-${Date.now().toString().slice(-5)}`,
            merchantId: 'mrc_mock_001',
            merchantName: 'الشركة المتعاقدة',
            requestedAt: new Date().toISOString(),
            grossAmountEgp: this._merchantSummary().pendingNetPayoutEgp,
            platformFeeEgp: 0,
            netAmountEgp: this._merchantSummary().pendingNetPayoutEgp,
            payoutMethod: payload.payoutMethod,
            destinationDetails: payload.destinationDetails,
            status: 'Pending',
          },
        }).pipe(delay(500))
      : this.http.post<ApiResponse<PayoutRequestDto>>(`${this.merchantApiBase}/payouts`, payload);

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._merchantPayouts.update((list) => [response.data, ...list]);
          this.notifications.success(response.message || 'تم إرسال طلب سحب المستحقات بنجاح');
        }
      }),
      finalize(() => this._isSubmittingPayout.set(false))
    );
  }

  // ---------------------------------------------------------------------------
  // Admin Portal Endpoints (Maker-Checker)
  // ---------------------------------------------------------------------------

  loadAdminSettlements(
    status?: PayoutStatus
  ): Observable<
    ApiResponse<{
      kpis: AdminSettlementKpis;
      payouts: PayoutRequestDto[];
      feeLedger: PlatformFeeLedgerDto[];
    }>
  > {
    this._isLoading.set(true);
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }

    const request$ = environment.useMockAuth
      ? of<
          ApiResponse<{
            kpis: AdminSettlementKpis;
            payouts: PayoutRequestDto[];
            feeLedger: PlatformFeeLedgerDto[];
          }>
        >({
          success: true,
          message: 'تم جلب تسويات المنصة',
          data: {
            kpis: this._adminKpis(),
            payouts: this._adminPayouts(),
            feeLedger: this._feeLedger(),
          },
        }).pipe(delay(300))
      : this.http.get<
          ApiResponse<{
            kpis: AdminSettlementKpis;
            payouts: PayoutRequestDto[];
            feeLedger: PlatformFeeLedgerDto[];
          }>
        >(`${this.adminApiBase}`, { params });

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._adminKpis.set(response.data.kpis);
          this._adminPayouts.set(response.data.payouts ?? []);
          this._feeLedger.set(response.data.feeLedger ?? []);
        }
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  approvePayout(payoutId: string): Observable<ApiResponse<PayoutRequestDto>> {
    this._isProcessingAction.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<PayoutRequestDto>>({
          success: true,
          message: 'تم اعتماد طلب السحب بنجاح.',
          data: this.findAndPatchAdminPayout(payoutId, { status: 'Approved' }),
        }).pipe(delay(400))
      : this.http.post<ApiResponse<PayoutRequestDto>>(
          `${this.adminApiBase}/payouts/${encodeURIComponent(payoutId)}/approve`,
          {}
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this.updateAdminPayoutInSignal(response.data);
          this.notifications.success(response.message || 'تم اعتماد الطلب');
        }
      }),
      finalize(() => this._isProcessingAction.set(false))
    );
  }

  rejectPayout(
    payoutId: string,
    payload: RejectPayoutRequest
  ): Observable<ApiResponse<PayoutRequestDto>> {
    this._isProcessingAction.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<PayoutRequestDto>>({
          success: true,
          message: 'تم رفض طلب السحب وتسجيل السبب.',
          data: this.findAndPatchAdminPayout(payoutId, {
            status: 'Rejected',
            rejectionReason: payload.rejectionReason,
          }),
        }).pipe(delay(400))
      : this.http.post<ApiResponse<PayoutRequestDto>>(
          `${this.adminApiBase}/payouts/${encodeURIComponent(payoutId)}/reject`,
          payload
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this.updateAdminPayoutInSignal(response.data);
          this.notifications.warning(response.message || 'تم رفض طلب السحب');
        }
      }),
      finalize(() => this._isProcessingAction.set(false))
    );
  }

  markPayoutPaid(
    payoutId: string,
    payload: MarkPayoutPaidRequest
  ): Observable<ApiResponse<PayoutRequestDto>> {
    this._isProcessingAction.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<PayoutRequestDto>>({
          success: true,
          message: 'تم تأكيد الصرف البنكي وتحديث حالة التسويات إلى Settled.',
          data: this.findAndPatchAdminPayout(payoutId, {
            status: 'Paid',
            bankReferenceNumber: payload.bankReferenceNumber,
            paidAt: payload.paidAt,
          }),
        }).pipe(delay(450))
      : this.http.post<ApiResponse<PayoutRequestDto>>(
          `${this.adminApiBase}/payouts/${encodeURIComponent(payoutId)}/mark-paid`,
          payload
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this.updateAdminPayoutInSignal(response.data);
          this.notifications.success(response.message || 'تم تأكيد الصرف الفعلي بنجاح');
        }
      }),
      finalize(() => this._isProcessingAction.set(false))
    );
  }

  resetState(): void {
    this._merchantSummary.set(DEFAULT_MERCHANT_SUMMARY);
    this._merchantPayouts.set([]);
    this._adminKpis.set(DEFAULT_ADMIN_KPIS);
    this._adminPayouts.set([]);
    this._feeLedger.set([]);
  }

  private findAndPatchAdminPayout(
    payoutId: string,
    patch: Partial<PayoutRequestDto>
  ): PayoutRequestDto {
    const existing = this._adminPayouts().find((p) => p.id === payoutId);
    return {
      ...(existing ?? {
        id: payoutId,
        requestNumber: payoutId,
        merchantId: '',
        merchantName: '',
        requestedAt: new Date().toISOString(),
        grossAmountEgp: 0,
        platformFeeEgp: 0,
        netAmountEgp: 0,
        payoutMethod: 'BankTransfer',
        destinationDetails: '',
        status: 'Pending',
      }),
      ...patch,
    };
  }

  private updateAdminPayoutInSignal(updated: PayoutRequestDto): void {
    this._adminPayouts.update((list) =>
      list.map((item) => (item.id === updated.id ? updated : item))
    );
  }
}
