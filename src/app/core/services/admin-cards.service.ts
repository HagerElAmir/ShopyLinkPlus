import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, delay, finalize, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  CardTierDto,
  CreateCardTierRequest,
  OfflineBatchRequest,
  OfflineScratchCardCode,
} from '../models';
import { NotificationService } from './notification.service';

@Injectable({ providedIn: 'root' })
export class AdminCardsService {
  private readonly http = inject(HttpClient);
  private readonly notifications = inject(NotificationService);

  private readonly apiBase = `${environment.apiUrl}/admin/cards`;

  private readonly _tiers = signal<CardTierDto[]>([]);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _isSaving = signal<boolean>(false);
  private readonly _isGeneratingBatch = signal<boolean>(false);

  readonly tiers = this._tiers.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSaving = this._isSaving.asReadonly();
  readonly isGeneratingBatch = this._isGeneratingBatch.asReadonly();

  loadTiers(): Observable<ApiResponse<CardTierDto[]>> {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<CardTierDto[]>>({
          success: true,
          message: 'تم جلب فئات الكروت',
          data: this._tiers(),
        }).pipe(delay(300))
      : this.http.get<ApiResponse<CardTierDto[]>>(`${this.apiBase}/tiers`);

    return request$.pipe(
      tap((response) => {
        if (response.success) {
          this._tiers.set(response.data ?? []);
        }
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  createTier(payload: CreateCardTierRequest): Observable<ApiResponse<CardTierDto>> {
    this._isSaving.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<CardTierDto>>({
          success: true,
          message: 'تم إضافة فئة الكارت بنجاح!',
          data: {
            id: `tier_${Date.now()}`,
            ...payload,
            generatedOfflineCount: 0,
            createdAt: new Date().toISOString(),
          },
        }).pipe(delay(400))
      : this.http.post<ApiResponse<CardTierDto>>(`${this.apiBase}/tiers`, payload);

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._tiers.update((list) => [response.data, ...list]);
          this.notifications.success(response.message || 'تم إضافة الفئة بنجاح');
        }
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  updateTier(
    tierId: string,
    payload: CreateCardTierRequest
  ): Observable<ApiResponse<CardTierDto>> {
    this._isSaving.set(true);
    const existing = this._tiers().find((t) => t.id === tierId);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<CardTierDto>>({
          success: true,
          message: 'تم تحديث فئة الكارت بنجاح!',
          data: {
            ...(existing as CardTierDto),
            ...payload,
          },
        }).pipe(delay(400))
      : this.http.put<ApiResponse<CardTierDto>>(
          `${this.apiBase}/tiers/${encodeURIComponent(tierId)}`,
          payload
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._tiers.update((list) =>
            list.map((t) => (t.id === tierId ? response.data : t))
          );
          this.notifications.success(response.message || 'تم تحديث الفئة بنجاح');
        }
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  toggleTierStatus(tierId: string, isActive: boolean): Observable<ApiResponse<CardTierDto>> {
    const existing = this._tiers().find((t) => t.id === tierId);
    const request$ = environment.useMockAuth
      ? of<ApiResponse<CardTierDto>>({
          success: true,
          message: isActive ? 'تم تفعيل الفئة' : 'تم إخفاء الفئة',
          data: {
            ...(existing as CardTierDto),
            isActive,
          },
        }).pipe(delay(250))
      : this.http.patch<ApiResponse<CardTierDto>>(
          `${this.apiBase}/tiers/${encodeURIComponent(tierId)}/status`,
          { isActive }
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._tiers.update((list) =>
            list.map((t) => (t.id === tierId ? response.data : t))
          );
          this.notifications.success(response.message);
        }
      })
    );
  }

  generateOfflineBatch(
    payload: OfflineBatchRequest
  ): Observable<ApiResponse<OfflineScratchCardCode[]>> {
    this._isGeneratingBatch.set(true);
    const tier = this._tiers().find((t) => t.id === payload.tierId);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<OfflineScratchCardCode[]>>({
          success: true,
          message: `تم توليد دفعة من ${payload.quantity} كارت خدش بنجاح`,
          data: Array.from({ length: payload.quantity }, (_, i) => ({
            serialNumber: String(Date.now() + i).slice(-8),
            scratchCode: Math.random().toString(36).substring(2, 12).toUpperCase().padEnd(10, 'X'),
            tierName: tier?.name ?? 'فئة كارت',
            priceEgp: tier?.priceEgp ?? 0,
            generatedAt: new Date().toISOString(),
          })),
        }).pipe(delay(550))
      : this.http.post<ApiResponse<OfflineScratchCardCode[]>>(
          `${this.apiBase}/tiers/${encodeURIComponent(payload.tierId)}/offline-batch`,
          { quantity: payload.quantity }
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._tiers.update((list) =>
            list.map((t) =>
              t.id === payload.tierId
                ? { ...t, generatedOfflineCount: t.generatedOfflineCount + response.data.length }
                : t
            )
          );
          this.notifications.success(response.message || 'تم توليد الأكواد بنجاح');
        }
      }),
      finalize(() => this._isGeneratingBatch.set(false))
    );
  }

  resetState(): void {
    this._tiers.set([]);
  }
}
