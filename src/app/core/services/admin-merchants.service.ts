import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, delay, finalize, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  BranchDto,
  CreateBranchRequest,
  CreateMerchantRequest,
  MerchantDto,
  ResetBranchPasswordRequest,
  UpdateBranchRequest,
  UpdateMerchantRequest,
} from '../models';
import { NotificationService } from './notification.service';

@Injectable({ providedIn: 'root' })
export class AdminMerchantsService {
  private readonly http = inject(HttpClient);
  private readonly notifications = inject(NotificationService);

  private readonly apiBase = `${environment.apiUrl}/admin/merchants`;

  private readonly _merchants = signal<MerchantDto[]>([]);
  private readonly _branches = signal<BranchDto[]>([]);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _isSaving = signal<boolean>(false);

  readonly merchants = this._merchants.asReadonly();
  readonly branches = this._branches.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSaving = this._isSaving.asReadonly();

  readonly activeMerchantsCount = computed(
    () => this._merchants().filter((m) => m.isActive).length
  );

  loadMerchants(): Observable<ApiResponse<MerchantDto[]>> {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<MerchantDto[]>>({
          success: true,
          message: 'تم جلب الشركات المتعاقدة',
          data: this._merchants(),
        }).pipe(delay(300))
      : this.http.get<ApiResponse<MerchantDto[]>>(this.apiBase);

    return request$.pipe(
      tap((response) => {
        if (response.success) {
          this._merchants.set(response.data ?? []);
        }
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  createMerchant(payload: CreateMerchantRequest): Observable<ApiResponse<MerchantDto>> {
    this._isSaving.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<MerchantDto>>({
          success: true,
          message: 'تم إضافة الشركة وإنشاء حساب الإدارة المالية بنجاح!',
          data: {
            id: `mrc_${Date.now()}`,
            name: payload.name.trim(),
            category: payload.category,
            commissionRate: payload.commissionRate,
            branchesCount: 0,
            bankDetails: payload.bankDetails.trim(),
            ownerFullName: payload.ownerFullName.trim(),
            ownerEmail: payload.ownerEmail.trim(),
            isActive: true,
            createdAt: new Date().toISOString(),
          },
        }).pipe(delay(450))
      : this.http.post<ApiResponse<MerchantDto>>(this.apiBase, payload);

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._merchants.update((list) => [response.data, ...list]);
          this.notifications.success(response.message || 'تم حفظ الشركة بنجاح');
        }
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  updateMerchant(
    merchantId: string,
    payload: UpdateMerchantRequest
  ): Observable<ApiResponse<MerchantDto>> {
    this._isSaving.set(true);

    const existing = this._merchants().find((m) => m.id === merchantId);
    const request$ = environment.useMockAuth
      ? of<ApiResponse<MerchantDto>>({
          success: true,
          message: 'تم تحديث بيانات الشركة بنجاح',
          data: {
            ...(existing as MerchantDto),
            ...payload,
          },
        }).pipe(delay(400))
      : this.http.put<ApiResponse<MerchantDto>>(
          `${this.apiBase}/${encodeURIComponent(merchantId)}`,
          payload
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._merchants.update((list) =>
            list.map((m) => (m.id === merchantId ? response.data : m))
          );
          this.notifications.success(response.message || 'تم التحديث بنجاح');
        }
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  toggleMerchantStatus(merchantId: string, isActive: boolean): Observable<ApiResponse<MerchantDto>> {
    const existing = this._merchants().find((m) => m.id === merchantId);
    const request$ = environment.useMockAuth
      ? of<ApiResponse<MerchantDto>>({
          success: true,
          message: isActive ? 'تم تفعيل الشركة بنجاح' : 'تم إيقاف الشركة مؤقتاً',
          data: {
            ...(existing as MerchantDto),
            isActive,
          },
        }).pipe(delay(300))
      : this.http.patch<ApiResponse<MerchantDto>>(
          `${this.apiBase}/${encodeURIComponent(merchantId)}/status`,
          { isActive }
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._merchants.update((list) =>
            list.map((m) => (m.id === merchantId ? response.data : m))
          );
          this.notifications.success(response.message);
        }
      })
    );
  }

  getMerchantBranches(merchantId: string): Observable<ApiResponse<BranchDto[]>> {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<BranchDto[]>>({
          success: true,
          message: 'تم جلب الفروع',
          data: this._branches().filter((b) => b.merchantId === merchantId),
        }).pipe(delay(250))
      : this.http.get<ApiResponse<BranchDto[]>>(
          `${this.apiBase}/${encodeURIComponent(merchantId)}/branches`
        );

    return request$.pipe(
      tap((response) => {
        if (response.success) {
          this._branches.set(response.data ?? []);
        }
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  /** @deprecated Use getMerchantBranches(merchantId) */
  loadBranches(merchantId: string): Observable<ApiResponse<BranchDto[]>> {
    return this.getMerchantBranches(merchantId);
  }

  createBranch(
    merchantId: string,
    payload: CreateBranchRequest
  ): Observable<ApiResponse<BranchDto>> {
    this._isSaving.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<BranchDto>>({
          success: true,
          message: 'تم إضافة الفرع وإنشاء حساب الكاشير بنجاح!',
          data: {
            id: `br_${Date.now()}`,
            merchantId,
            branchName: payload.branchName.trim(),
            branchCode: payload.branchCode.trim().toUpperCase(),
            city: payload.city.trim(),
            address: payload.address?.trim(),
            loginEmail: payload.loginEmail.trim(),
            isActive: true,
            createdAt: new Date().toISOString(),
          },
        }).pipe(delay(400))
      : this.http.post<ApiResponse<BranchDto>>(
          `${this.apiBase}/${encodeURIComponent(merchantId)}/branches`,
          payload
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._branches.update((list) => [response.data, ...list]);
          this._merchants.update((list) =>
            list.map((m) =>
              m.id === merchantId ? { ...m, branchesCount: m.branchesCount + 1 } : m
            )
          );
          this.notifications.success(response.message || 'تم إضافة الفرع بنجاح');
        }
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  updateBranch(
    merchantId: string,
    branchId: string,
    payload: UpdateBranchRequest
  ): Observable<ApiResponse<BranchDto>> {
    this._isSaving.set(true);
    const existing = this._branches().find((b) => b.id === branchId);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<BranchDto>>({
          success: true,
          message: 'تم تحديث بيانات الفرع بنجاح',
          data: {
            ...(existing as BranchDto),
            branchName: payload.branchName.trim(),
            branchCode: payload.branchCode.trim().toUpperCase(),
            city: payload.city.trim(),
            address: payload.address?.trim(),
            loginEmail: payload.loginEmail.trim(),
          },
        }).pipe(delay(350))
      : this.http.put<ApiResponse<BranchDto>>(
          `${this.apiBase}/${encodeURIComponent(merchantId)}/branches/${encodeURIComponent(branchId)}`,
          payload
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._branches.update((list) =>
            list.map((b) => (b.id === branchId ? response.data : b))
          );
          this.notifications.success(response.message || 'تم تحديث بيانات الفرع بنجاح');
        }
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  toggleBranchStatus(
    merchantId: string,
    branchId: string
  ): Observable<ApiResponse<BranchDto>> {
    const existing = this._branches().find((b) => b.id === branchId);
    const nextIsActive = !(existing?.isActive ?? true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<BranchDto>>({
          success: true,
          message: nextIsActive ? 'تم تفعيل الفرع بنجاح' : 'تم إيقاف الفرع مؤقتاً',
          data: {
            ...(existing as BranchDto),
            isActive: nextIsActive,
          },
        }).pipe(delay(300))
      : this.http.patch<ApiResponse<BranchDto>>(
          `${this.apiBase}/${encodeURIComponent(merchantId)}/branches/${encodeURIComponent(branchId)}/status`,
          { isActive: nextIsActive }
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._branches.update((list) =>
            list.map((b) => (b.id === branchId ? response.data : b))
          );
          this.notifications.success(response.message);
        }
      })
    );
  }

  resetBranchPassword(
    merchantId: string,
    branchId: string,
    payload: ResetBranchPasswordRequest
  ): Observable<ApiResponse<void>> {
    this._isSaving.set(true);

    const request$ = environment.useMockAuth
      ? of<ApiResponse<void>>({
          success: true,
          message: 'تم إعادة تعيين كلمة مرور الفرع بنجاح',
          data: undefined,
        }).pipe(delay(350))
      : this.http.post<ApiResponse<void>>(
          `${this.apiBase}/${encodeURIComponent(merchantId)}/branches/${encodeURIComponent(branchId)}/reset-password`,
          payload
        );

    return request$.pipe(
      tap((response) => {
        if (response.success) {
          this.notifications.success(response.message || 'تم تحديث كلمة المرور بنجاح');
        }
      }),
      finalize(() => this._isSaving.set(false))
    );
  }

  resetState(): void {
    this._merchants.set([]);
    this._branches.set([]);
  }
}
