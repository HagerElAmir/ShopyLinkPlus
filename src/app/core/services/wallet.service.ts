import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, delay, finalize, of, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, DashboardData, WalletSummary, WalletTransaction } from '../models';
import { AuthService } from './auth.service';

const DEFAULT_WALLET_SUMMARY: WalletSummary = {
  pointsBalance: 0,
  pointToEgpRate: 0.05,
  dailyBonusRate: 0,
  activeCardsCount: 0,
  unreadNotificationsCount: 0,
};

@Injectable({ providedIn: 'root' })
export class WalletService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  private readonly apiBase = `${environment.apiUrl}/wallet`;

  private readonly _walletSummary = signal<WalletSummary>(DEFAULT_WALLET_SUMMARY);
  private readonly _transactions = signal<WalletTransaction[]>([]);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  readonly walletSummary = this._walletSummary.asReadonly();
  readonly transactions = this._transactions.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly estimatedEgpValue = computed(
    () => this._walletSummary().pointsBalance * this._walletSummary().pointToEgpRate
  );

  readonly unreadNotificationsCount = computed(
    () => this._walletSummary().unreadNotificationsCount
  );

  loadDashboard(): Observable<ApiResponse<DashboardData>> {
    this._isLoading.set(true);
    this._error.set(null);

    const request$ = environment.useMockAuth
      ? this.mockDashboard()
      : this.http.get<ApiResponse<DashboardData>>(`${this.apiBase}/dashboard`);

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._walletSummary.set(response.data.summary);
          this._transactions.set(response.data.recentTransactions ?? []);
        }
      }),
      catchError((err: unknown) => {
        this._error.set('تعذر تحميل بيانات المحفظة حالياً، يرجى المحاولة مجدداً.');
        return throwError(() => err);
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  getSummary(): Observable<ApiResponse<WalletSummary>> {
    const request$ = environment.useMockAuth
      ? of<ApiResponse<WalletSummary>>({
          success: true,
          message: 'تم جلب ملخص المحفظة',
          data: this.buildInitialSummary(),
        }).pipe(delay(350))
      : this.http.get<ApiResponse<WalletSummary>>(`${this.apiBase}/summary`);

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._walletSummary.set(response.data);
        }
      })
    );
  }

  getRecentTransactions(limit = 10): Observable<ApiResponse<WalletTransaction[]>> {
    const request$ = environment.useMockAuth
      ? of<ApiResponse<WalletTransaction[]>>({
          success: true,
          message: 'تم جلب سجل العمليات',
          data: [],
        }).pipe(delay(350))
      : this.http.get<ApiResponse<WalletTransaction[]>>(`${this.apiBase}/transactions`, {
          params: { limit },
        });

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._transactions.set(response.data);
        }
      })
    );
  }

  applyBalanceDelta(pointsDelta: number, dailyBonusDelta = 0, newCardCountDelta = 0): void {
    this._walletSummary.update((summary) => ({
      ...summary,
      pointsBalance: Math.max(0, summary.pointsBalance + pointsDelta),
      dailyBonusRate: Math.max(0, summary.dailyBonusRate + dailyBonusDelta),
      activeCardsCount: Math.max(0, summary.activeCardsCount + newCardCountDelta),
    }));
  }

  setBalance(pointsBalance: number): void {
    this._walletSummary.update((summary) => ({
      ...summary,
      pointsBalance: Math.max(0, pointsBalance),
    }));
  }

  resetState(): void {
    this._walletSummary.set(DEFAULT_WALLET_SUMMARY);
    this._transactions.set([]);
    this._error.set(null);
  }

  private buildInitialSummary(): WalletSummary {
    return {
      ...DEFAULT_WALLET_SUMMARY,
      accountNumber: this.authService.currentUser()?.accountNumber ?? 'SLP-0001042',
    };
  }

  private mockDashboard(): Observable<ApiResponse<DashboardData>> {
    const data: DashboardData = {
      summary: this.buildInitialSummary(),
      recentTransactions: [],
    };

    return of<ApiResponse<DashboardData>>({
      success: true,
      message: 'تم تحميل بيانات المحفظة بنجاح',
      data,
    }).pipe(delay(450));
  }
}
