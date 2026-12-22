import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, delay, finalize, of, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  MerchantBadge,
  RedeemVoucherRequest,
  RedeemVoucherResponse,
  Voucher,
  VouchersConfig,
} from '../models';
import { NotificationService } from './notification.service';
import { WalletService } from './wallet.service';

@Injectable({ providedIn: 'root' })
export class VoucherService {
  private readonly http = inject(HttpClient);
  private readonly walletService = inject(WalletService);
  private readonly notifications = inject(NotificationService);

  private readonly apiBase = `${environment.apiUrl}/vouchers`;

  private readonly _vouchers = signal<Voucher[]>([]);
  private readonly _featuredMerchants = signal<MerchantBadge[]>([]);
  private readonly _minAmountEgp = signal<number>(50);
  private readonly _maxAmountEgp = signal<number>(5000);
  private readonly _pointsPerEgp = signal<number>(10);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _isRedeeming = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  readonly vouchers = this._vouchers.asReadonly();
  readonly featuredMerchants = this._featuredMerchants.asReadonly();
  readonly minAmountEgp = this._minAmountEgp.asReadonly();
  readonly maxAmountEgp = this._maxAmountEgp.asReadonly();
  readonly pointsPerEgp = this._pointsPerEgp.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isRedeeming = this._isRedeeming.asReadonly();
  readonly error = this._error.asReadonly();

  readonly balance = computed(() => this.walletService.walletSummary().pointsBalance);

  readonly balanceInEgp = computed(() => {
    const rate = this._pointsPerEgp();
    return rate > 0 ? this.balance() / rate : 0;
  });

  readonly activeVouchers = computed(() =>
    this._vouchers().filter((voucher) => voucher.status === 'Active')
  );

  readonly pastVouchers = computed(() =>
    this._vouchers().filter(
      (voucher) => voucher.status === 'Redeemed' || voucher.status === 'Expired'
    )
  );

  getVouchers(): Observable<ApiResponse<Voucher[]>> {
    this._isLoading.set(true);
    this._error.set(null);

    const request$ = environment.useMockAuth
      ? this.mockGetVouchers()
      : this.http.get<ApiResponse<Voucher[]>>(`${this.apiBase}`);

    return request$.pipe(
      tap((response) => {
        if (response.success) {
          this._vouchers.set(response.data ?? []);
        }
      }),
      catchError((err: unknown) => {
        this._error.set('تعذر تحميل القسائم حالياً، يرجى المحاولة مجدداً.');
        return throwError(() => err);
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  getVouchersConfig(): Observable<ApiResponse<VouchersConfig>> {
    const request$ = environment.useMockAuth
      ? this.mockGetConfig()
      : this.http.get<ApiResponse<VouchersConfig>>(`${this.apiBase}/config`);

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._minAmountEgp.set(response.data.minAmountEgp);
          this._maxAmountEgp.set(response.data.maxAmountEgp);
          this._pointsPerEgp.set(response.data.pointsPerEgp);
          this._featuredMerchants.set(response.data.featuredMerchants ?? []);
        }
      })
    );
  }

  redeemVoucher(payload: RedeemVoucherRequest): Observable<ApiResponse<RedeemVoucherResponse>> {
    this._isRedeeming.set(true);

    const request$ = environment.useMockAuth
      ? this.mockRedeemVoucher(payload)
      : this.http.post<ApiResponse<RedeemVoucherResponse>>(`${this.apiBase}/redeem`, payload);

    return request$.pipe(
      tap((response) => {
        if (!response.success || !response.data) {
          return;
        }

        const { voucher, newWalletBalance } = response.data;
        this._vouchers.update((list) => [voucher, ...list]);
        this.walletService.setBalance(newWalletBalance);
        this.notifications.success(response.message || 'تم إصدار القسيمة بنجاح!');
      }),
      finalize(() => this._isRedeeming.set(false))
    );
  }

  resetState(): void {
    this._vouchers.set([]);
    this._featuredMerchants.set([]);
    this._error.set(null);
  }

  // ---------------------------------------------------------------------------
  // Mock Handlers (Active only when environment.useMockAuth === true)
  // ---------------------------------------------------------------------------

  private mockGetVouchers(): Observable<ApiResponse<Voucher[]>> {
    // Clean default state: no hardcoded fake vouchers
    return of<ApiResponse<Voucher[]>>({
      success: true,
      message: 'تم جلب القسائم بنجاح',
      data: this._vouchers(),
    }).pipe(delay(350));
  }

  private mockGetConfig(): Observable<ApiResponse<VouchersConfig>> {
    const rate = this.walletService.walletSummary().pointToEgpRate;
    const derivedPointsPerEgp = rate > 0 ? Math.round(1 / rate) : 10;

    return of<ApiResponse<VouchersConfig>>({
      success: true,
      message: 'تم جلب إعدادات القسائم',
      data: {
        minAmountEgp: 50,
        maxAmountEgp: 5000,
        pointsPerEgp: derivedPointsPerEgp,
        // Empty by default — loaded from backend when real API is connected
        featuredMerchants: [],
      },
    }).pipe(delay(300));
  }

  private mockRedeemVoucher(
    payload: RedeemVoucherRequest
  ): Observable<ApiResponse<RedeemVoucherResponse>> {
    const pointsRequired = Math.ceil(payload.amountEgp * this._pointsPerEgp());
    const currentBalance = this.walletService.walletSummary().pointsBalance;

    if (currentBalance < pointsRequired) {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              success: false,
              message: 'رصيد نقاطك غير كافٍ لإصدار قسيمة بهذه القيمة.',
            },
          })
      ).pipe(delay(450));
    }

    const suffix = Math.random().toString(36).substring(2, 8).toUpperCase();
    const code = `VCH-${suffix}`;
    const now = new Date();
    const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const voucher: Voucher = {
      id: `vch_${Date.now()}`,
      code,
      qrPayload: `SLP-VOUCHER:${code}:${payload.amountEgp}`,
      amountEgp: payload.amountEgp,
      pointsDeducted: pointsRequired,
      status: 'Active',
      scopeLabel: 'جميع الشركات المتعاقدة',
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    };

    const newWalletBalance = Math.max(0, currentBalance - pointsRequired);

    return of<ApiResponse<RedeemVoucherResponse>>({
      success: true,
      message: 'تم إصدار قسيمة الخصم بنجاح!',
      data: {
        voucher,
        newWalletBalance,
        pointsDeducted: pointsRequired,
        message: 'تم إصدار قسيمة الخصم بنجاح وأصبحت جاهزة للاستخدام في قسائمي.',
      },
    }).pipe(delay(650));
  }
}
