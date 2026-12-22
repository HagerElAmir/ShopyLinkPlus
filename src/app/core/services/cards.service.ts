import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, delay, finalize, of, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  BuyCardRequest,
  BuyCardResponse,
  CardActivationOrder,
  CardTier,
  CardsDashboardData,
  CardsDashboardSummary,
  RecheckPaymentResponse,
  RechargeScratchCardRequest,
  RechargeScratchCardResponse,
  UserCard,
} from '../models';
import { NotificationService } from './notification.service';
import { WalletService } from './wallet.service';

@Injectable({ providedIn: 'root' })
export class CardsService {
  private readonly http = inject(HttpClient);
  private readonly notifications = inject(NotificationService);
  private readonly walletService = inject(WalletService);

  private readonly apiBase = `${environment.apiUrl}/cards`;

  private readonly _cards = signal<UserCard[]>([]);
  private readonly _orders = signal<CardActivationOrder[]>([]);
  private readonly _availableTiers = signal<CardTier[]>([]);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _isTiersLoading = signal<boolean>(false);
  private readonly _isSubmittingRecharge = signal<boolean>(false);
  private readonly _isSubmittingPurchase = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);
  private readonly _tiersError = signal<string | null>(null);
  private readonly _recheckingOrderIds = signal<string[]>([]);

  readonly cards = this._cards.asReadonly();
  readonly orders = this._orders.asReadonly();
  readonly availableTiers = this._availableTiers.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isTiersLoading = this._isTiersLoading.asReadonly();
  readonly isSubmittingRecharge = this._isSubmittingRecharge.asReadonly();
  readonly isSubmittingPurchase = this._isSubmittingPurchase.asReadonly();
  readonly error = this._error.asReadonly();
  readonly tiersError = this._tiersError.asReadonly();
  readonly recheckingOrderIds = this._recheckingOrderIds.asReadonly();

  readonly summary = computed<CardsDashboardSummary>(() => {
    const cards = this._cards();
    const activeCards = cards.filter((card) => card.status === 'Active');

    return {
      activeCardsCount: activeCards.length,
      totalDailyYieldPoints: activeCards.reduce((sum, card) => sum + card.dailyYieldPoints, 0),
      totalEarnedFromCards: cards.reduce((sum, card) => sum + card.totalEarnedPoints, 0),
    };
  });

  readonly pendingOrdersCount = computed(
    () => this._orders().filter((order) => order.status === 'PendingPaymentVerification').length
  );

  isRecheckingOrder(orderId: string): boolean {
    return this._recheckingOrderIds().includes(orderId);
  }

  loadMyCards(): Observable<ApiResponse<CardsDashboardData>> {
    this._isLoading.set(true);
    this._error.set(null);

    const request$ = environment.useMockAuth
      ? this.mockLoadMyCards()
      : this.http.get<ApiResponse<CardsDashboardData>>(`${this.apiBase}/my-cards`);

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._cards.set(response.data.cards ?? []);
          this._orders.set(response.data.recentOrders ?? []);
        }
      }),
      catchError((err: unknown) => {
        this._error.set('تعذر تحميل بيانات كروتك حالياً، يرجى المحاولة مجدداً.');
        return throwError(() => err);
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  /**
   * Fetches active card tiers configured by the platform Admin (`GET /cards/tiers`).
   */
  getAvailableCardTiers(): Observable<ApiResponse<CardTier[]>> {
    this._isTiersLoading.set(true);
    this._tiersError.set(null);

    const request$ = environment.useMockAuth
      ? this.mockGetAvailableTiers()
      : this.http.get<ApiResponse<CardTier[]>>(`${this.apiBase}/tiers`);

    return request$.pipe(
      tap((response) => {
        if (response.success) {
          const activeTiers = (response.data ?? []).filter((tier) => tier.isActive);
          this._availableTiers.set(activeTiers);
        }
      }),
      catchError((err: unknown) => {
        this._tiersError.set('تعذر تحميل فئات الكروت المتاحة حالياً.');
        return throwError(() => err);
      }),
      finalize(() => this._isTiersLoading.set(false))
    );
  }

  /**
   * Immediately validates and activates an unused physical scratch card.
   */
  rechargeScratchCard(
    payload: RechargeScratchCardRequest
  ): Observable<ApiResponse<RechargeScratchCardResponse>> {
    this._isSubmittingRecharge.set(true);

    const normalizedPayload: RechargeScratchCardRequest = {
      serialNumber: payload.serialNumber.trim(),
      scratchCode: payload.scratchCode.trim().toUpperCase(),
    };

    const request$ = environment.useMockAuth
      ? this.mockRechargeScratchCard(normalizedPayload)
      : this.http.post<ApiResponse<RechargeScratchCardResponse>>(
          `${this.apiBase}/recharge`,
          normalizedPayload
        );

    return request$.pipe(
      tap((response) => {
        if (!response.success || !response.data) {
          return;
        }

        const { card, welcomePointsAdded, dailyYieldPoints, newWalletBalance } = response.data;
        this._cards.update((cards) => [card, ...cards]);
        this._orders.update((orders) => [
          {
            orderId: `RCH-${Date.now().toString().slice(-5)}`,
            cardId: card.id,
            cardTitle: `${card.cardName} (${card.denominationEgp} ج.م)`,
            denominationEgp: card.denominationEgp,
            serialNumber: card.serialNumber,
            orderedAt: card.activatedAt ?? new Date().toISOString(),
            status: 'Active',
            paymentChannel: 'ScratchCard',
          },
          ...orders,
        ]);

        if (typeof newWalletBalance === 'number') {
          this.walletService.setBalance(newWalletBalance);
        } else {
          this.walletService.applyBalanceDelta(welcomePointsAdded, dailyYieldPoints, 1);
        }

        this.notifications.success(
          response.message || 'تم شحن وتفعيل الكارت وإضافة النقاط بنجاح!'
        );
      }),
      finalize(() => this._isSubmittingRecharge.set(false))
    );
  }

  /**
   * Purchases a digital or physical card tier via online payment gateway.
   */
  buyCard(payload: BuyCardRequest): Observable<ApiResponse<BuyCardResponse>> {
    this._isSubmittingPurchase.set(true);

    const request$ = environment.useMockAuth
      ? this.mockBuyCard(payload)
      : this.http.post<ApiResponse<BuyCardResponse>>(`${this.apiBase}/buy`, payload);

    return request$.pipe(
      tap((response) => {
        if (!response.success || !response.data) {
          return;
        }

        const result = response.data;
        if (result.cards && result.cards.length > 0) {
          this._cards.update((existing) => [...result.cards!, ...existing]);
        }

        if (result.status === 'Active' && result.welcomePointsAdded > 0) {
          this.walletService.applyBalanceDelta(
            result.welcomePointsAdded,
            result.dailyYieldAdded,
            result.cards?.length ?? payload.quantity
          );
          this.notifications.success(result.message || 'تم إتمام الشراء وتفعيل الكارت بنجاح');
        } else if (result.status === 'PendingPaymentVerification') {
          this.notifications.warning(
            result.message || 'الطلب قيد التفعيل بانتظار تأكيد بوابة الدفع'
          );
        } else {
          this.notifications.success(result.message || 'تم تسجيل طلب الشراء بنجاح');
        }
      }),
      finalize(() => this._isSubmittingPurchase.set(false))
    );
  }

  /**
   * Re-checks payment gateway confirmation for an online card order in `PendingPaymentVerification`.
   * Promotes both the order and its corresponding card to `Active` upon confirmation.
   */
  recheckPaymentStatus(orderId: string): Observable<ApiResponse<RecheckPaymentResponse>> {
    if (!this._recheckingOrderIds().includes(orderId)) {
      this._recheckingOrderIds.update((ids) => [...ids, orderId]);
    }

    const request$ = environment.useMockAuth
      ? this.mockRecheckPayment(orderId)
      : this.http.post<ApiResponse<RecheckPaymentResponse>>(
          `${this.apiBase}/orders/${encodeURIComponent(orderId)}/recheck-payment`,
          {}
        );

    return request$.pipe(
      tap((response) => {
        if (!response.success || !response.data) {
          return;
        }

        const result = response.data;
        if (result.confirmed && result.status === 'Active') {
          this.promoteOrderAndCardToActive(orderId, result.activatedAt);
          this.notifications.success(
            result.message || 'تم تأكيد الدفع وتفعيل الكارت بنجاح!'
          );
        } else {
          this.notifications.info(
            result.message || 'لا تزال عملية الدفع قيد المراجعة لدى بوابة الدفع.'
          );
        }
      }),
      catchError((err: unknown) => {
        this.notifications.error('تعذر التحقق من حالة الدفع حالياً، يرجى المحاولة بعد قليل.');
        return throwError(() => err);
      }),
      finalize(() => {
        this._recheckingOrderIds.update((ids) => ids.filter((id) => id !== orderId));
      })
    );
  }

  resetState(): void {
    this._cards.set([]);
    this._orders.set([]);
    this._availableTiers.set([]);
    this._error.set(null);
    this._tiersError.set(null);
    this._recheckingOrderIds.set([]);
  }

  private promoteOrderAndCardToActive(orderId: string, activatedAt?: string): void {
    const resolvedTimestamp = activatedAt ?? new Date().toISOString();
    let matchedCardId: string | undefined;

    this._orders.update((orders) =>
      orders.map((order) => {
        if (order.orderId === orderId) {
          matchedCardId = order.cardId;
          return { ...order, status: 'Active' };
        }
        return order;
      })
    );

    this._cards.update((cards) =>
      cards.map((card) => {
        if (card.orderId === orderId || (matchedCardId && card.id === matchedCardId)) {
          return {
            ...card,
            status: 'Active',
            activatedAt: card.activatedAt ?? resolvedTimestamp,
          };
        }
        return card;
      })
    );
  }

  // ---------------------------------------------------------------------------
  // Mock Handlers (Active only when environment.useMockAuth === true)
  // ---------------------------------------------------------------------------

  private mockLoadMyCards(): Observable<ApiResponse<CardsDashboardData>> {
    const existingCards = this._cards();
    const existingOrders = this._orders();

    const data: CardsDashboardData = {
      summary: this.summary(),
      cards: existingCards,
      recentOrders: existingOrders,
    };

    return of<ApiResponse<CardsDashboardData>>({
      success: true,
      message: 'تم جلب بيانات الكروت بنجاح',
      data,
    }).pipe(delay(350));
  }

  private mockGetAvailableTiers(): Observable<ApiResponse<CardTier[]>> {
    // Empty by default until Admin activates card tiers in the backend
    return of<ApiResponse<CardTier[]>>({
      success: true,
      message: 'تم جلب الفئات المتاحة',
      data: [],
    }).pipe(delay(400));
  }

  private mockRechargeScratchCard(
    payload: RechargeScratchCardRequest
  ): Observable<ApiResponse<RechargeScratchCardResponse>> {
    if (payload.scratchCode === '0000000000') {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              success: false,
              message: 'كود الخدش غير صالح أو تم استخدامه مسبقاً.',
            },
          })
      ).pipe(delay(650));
    }

    const card: UserCard = {
      id: `crd_${Date.now()}`,
      cardName: 'كارت الياقوت الماسي',
      denominationEgp: 200,
      serialNumber: payload.serialNumber,
      dailyYieldPoints: 25,
      totalEarnedPoints: 2500,
      status: 'Active',
      paymentChannel: 'ScratchCard',
      activatedAt: new Date().toISOString(),
      tierStyle: 'sapphire-diamond',
    };

    return of<ApiResponse<RechargeScratchCardResponse>>({
      success: true,
      message: 'تم تفعيل الكارت وشحن النقاط الترحيبية بنجاح!',
      data: {
        card,
        welcomePointsAdded: 2500,
        dailyYieldPoints: 25,
        message: 'الكارت جاهز ومفعّل — تم إضافة 2,500 نقطة ترحيبية + 25 نقطة يومياً مدى الحياة.',
      },
    }).pipe(delay(650));
  }

  private mockBuyCard(payload: BuyCardRequest): Observable<ApiResponse<BuyCardResponse>> {
    const tier = this._availableTiers().find((t) => t.id === payload.tierId);
    if (!tier) {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              success: false,
              message: 'فئة الكارت المختارة غير متاحة حالياً.',
            },
          })
      ).pipe(delay(500));
    }

    const totalAmountEgp = tier.denominationEgp * payload.quantity;
    const isDigital = payload.cardFormat === 'DigitalInstant';

    return of<ApiResponse<BuyCardResponse>>({
      success: true,
      message: isDigital
        ? 'تم تأكيد الدفع وتفعيل الكارت الرقمي فوراً.'
        : 'تم تأكيد طلب كارت الخدش الورقي وسيتم شحنه خلال 48 ساعة.',
      data: {
        orderId: `ORD-${Date.now().toString().slice(-5)}`,
        status: 'Active',
        cardFormat: payload.cardFormat,
        paymentMethod: payload.paymentMethod,
        totalAmountEgp,
        welcomePointsAdded: isDigital ? tier.welcomePoints * payload.quantity : 0,
        dailyYieldAdded: isDigital ? tier.dailyYieldPoints * payload.quantity : 0,
        message: isDigital
          ? 'تم التفعيل بنجاح'
          : 'تم تسجيل الطلب للشحن خلال 48 ساعة',
      },
    }).pipe(delay(700));
  }

  private mockRecheckPayment(orderId: string): Observable<ApiResponse<RecheckPaymentResponse>> {
    return of<ApiResponse<RecheckPaymentResponse>>({
      success: true,
      message: 'تم تأكيد الدفع الإلكتروني وتفعيل الكارت فوراً.',
      data: {
        orderId,
        confirmed: true,
        status: 'Active',
        activatedAt: new Date().toISOString(),
        message: 'تم تأكيد الدفع الإلكتروني وتفعيل الكارت فوراً.',
      },
    }).pipe(delay(700));
  }
}
