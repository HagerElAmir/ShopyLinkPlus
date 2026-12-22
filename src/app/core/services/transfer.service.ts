import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, delay, finalize, of, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  ConfirmTransferRequest,
  ConfirmTransferResponse,
  RecipientLookupType,
  RequestTransferOtpRequest,
  RequestTransferOtpResponse,
  VerifiedRecipient,
} from '../models';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';
import { WalletService } from './wallet.service';

@Injectable({ providedIn: 'root' })
export class TransferService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly walletService = inject(WalletService);
  private readonly notifications = inject(NotificationService);

  private readonly apiBase = `${environment.apiUrl}/transfers`;

  private readonly _verifiedRecipient = signal<VerifiedRecipient | null>(null);
  private readonly _isLookingUp = signal<boolean>(false);
  private readonly _lookupError = signal<string | null>(null);
  private readonly _isRequestingOtp = signal<boolean>(false);
  private readonly _isConfirmingTransfer = signal<boolean>(false);
  private readonly _pendingTransferToken = signal<string | null>(null);
  private readonly _otpDeliveryHint = signal<string | null>(null);

  readonly verifiedRecipient = this._verifiedRecipient.asReadonly();
  readonly isLookingUp = this._isLookingUp.asReadonly();
  readonly lookupError = this._lookupError.asReadonly();
  readonly isRequestingOtp = this._isRequestingOtp.asReadonly();
  readonly isConfirmingTransfer = this._isConfirmingTransfer.asReadonly();
  readonly pendingTransferToken = this._pendingTransferToken.asReadonly();
  readonly otpDeliveryHint = this._otpDeliveryHint.asReadonly();

  lookupRecipient(
    lookupType: RecipientLookupType,
    rawValue: string
  ): Observable<ApiResponse<VerifiedRecipient>> {
    const value = rawValue.trim().toUpperCase();
    this._lookupError.set(null);

    // Client-side guard against obvious self-transfer
    const currentUser = this.authService.currentUser();
    const ownPhone = currentUser?.phoneNumber?.trim();
    const ownAccount = currentUser?.accountNumber?.trim().toUpperCase();

    if (
      (lookupType === 'Phone' && ownPhone && value === ownPhone) ||
      (lookupType === 'AccountNumber' && ownAccount && value === ownAccount)
    ) {
      this._verifiedRecipient.set(null);
      const selfMsg = 'لا يمكنك تحويل النقاط إلى نفس حسابك الشخصي.';
      this._lookupError.set(selfMsg);
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { success: false, message: selfMsg },
          })
      );
    }

    this._isLookingUp.set(true);

    const request$ = environment.useMockAuth
      ? this.mockLookupRecipient(lookupType, value)
      : this.http.get<ApiResponse<VerifiedRecipient>>(`${this.apiBase}/lookup-recipient`, {
          params: new HttpParams().set('lookupType', lookupType).set('value', value),
        });

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._verifiedRecipient.set(response.data);
          this._lookupError.set(null);
        }
      }),
      catchError((err: unknown) => {
        this._verifiedRecipient.set(null);
        const message =
          err instanceof HttpErrorResponse
            ? (err.error?.message as string | undefined) ||
              'لم يتم العثور على حساب موثق بهذه البيانات.'
            : 'تعذر التحقق من بيانات المستلم حالياً.';
        this._lookupError.set(message);
        return throwError(() => err);
      }),
      finalize(() => this._isLookingUp.set(false))
    );
  }

  requestTransferOtp(
    payload: RequestTransferOtpRequest
  ): Observable<ApiResponse<RequestTransferOtpResponse>> {
    this._isRequestingOtp.set(true);

    const request$ = environment.useMockAuth
      ? this.mockRequestTransferOtp(payload)
      : this.http.post<ApiResponse<RequestTransferOtpResponse>>(
          `${this.apiBase}/request-otp`,
          payload
        );

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this._pendingTransferToken.set(response.data.transferToken);
          this._otpDeliveryHint.set(response.data.deliveryChannelHint);
        }
      }),
      finalize(() => this._isRequestingOtp.set(false))
    );
  }

  confirmTransfer(
    payload: ConfirmTransferRequest
  ): Observable<ApiResponse<ConfirmTransferResponse>> {
    this._isConfirmingTransfer.set(true);

    const request$ = environment.useMockAuth
      ? this.mockConfirmTransfer(payload)
      : this.http.post<ApiResponse<ConfirmTransferResponse>>(`${this.apiBase}/confirm`, payload);

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          this.walletService.setBalance(response.data.remainingBalance);
          this._pendingTransferToken.set(null);
          this.notifications.success(response.message || 'تم تحويل النقاط بنجاح!');
        }
      }),
      finalize(() => this._isConfirmingTransfer.set(false))
    );
  }

  clearRecipient(): void {
    this._verifiedRecipient.set(null);
    this._lookupError.set(null);
  }

  resetState(): void {
    this.clearRecipient();
    this._pendingTransferToken.set(null);
    this._otpDeliveryHint.set(null);
  }

  // ---------------------------------------------------------------------------
  // Mock Handlers (Active only when environment.useMockAuth === true)
  // ---------------------------------------------------------------------------

  private mockLookupRecipient(
    lookupType: RecipientLookupType,
    value: string
  ): Observable<ApiResponse<VerifiedRecipient>> {
    if (value === '01000000000' || value === 'SLP-0000000') {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: {
              success: false,
              message: 'لم يتم العثور على حساب عميل موثق بهذه البيانات.',
            },
          })
      ).pipe(delay(400));
    }

    const accountNumber =
      lookupType === 'AccountNumber'
        ? value
        : `SLP-${value.slice(-7).padStart(7, '0')}`;

    const recipient: VerifiedRecipient = {
      recipientUserId: `usr_rcpt_${accountNumber}`,
      accountNumber,
      maskedName: 'سارة م***',
      initials: 'س م',
      isVerified: true,
    };

    return of<ApiResponse<VerifiedRecipient>>({
      success: true,
      message: 'تم التحقق من الحساب بنجاح',
      data: recipient,
    }).pipe(delay(450));
  }

  private mockRequestTransferOtp(
    _payload: RequestTransferOtpRequest
  ): Observable<ApiResponse<RequestTransferOtpResponse>> {
    this.notifications.info('وضع التجربة: رمز تأكيد التحويل هو 123456', 6500);

    return of<ApiResponse<RequestTransferOtpResponse>>({
      success: true,
      message: 'تم إرسال رمز التحقق بنجاح',
      data: {
        transferToken: `trf_tok_${Date.now()}`,
        deliveryChannelHint: 'البريد الإلكتروني المسجل لحسابك',
        expiresInSeconds: 60,
        message: 'تم إرسال رمز التحقق المؤقت',
      },
    }).pipe(delay(500));
  }

  private mockConfirmTransfer(
    payload: ConfirmTransferRequest
  ): Observable<ApiResponse<ConfirmTransferResponse>> {
    if (payload.otpCode !== '123456') {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              success: false,
              message: 'رمز التحقق غير صحيح. في وضع التجربة استخدم الرمز 123456.',
            },
          })
      ).pipe(delay(550));
    }

    const currentBalance = this.walletService.walletSummary().pointsBalance;
    const remainingBalance = Math.max(0, currentBalance - payload.points);

    return of<ApiResponse<ConfirmTransferResponse>>({
      success: true,
      message: 'تم تحويل النقاط بنجاح!',
      data: {
        transactionId: `TXN-${Date.now().toString().slice(-6)}`,
        transferredPoints: payload.points,
        feePoints: 0,
        remainingBalance,
        recipientMaskedName: this._verifiedRecipient()?.maskedName ?? 'حساب مستلم',
        occurredAt: new Date().toISOString(),
        message: 'تم تنفيذ التحويل الفوري بنجاح بدون رسوم',
      },
    }).pipe(delay(650));
  }
}
