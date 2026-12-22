import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, delay, finalize, of, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  ResendOtpRequest,
  ResendOtpResponse,
  UserProfile,
  UserRole,
  VerifyEmailOtpRequest,
  VerifyEmailOtpResponse,
} from '../models';
import { NotificationService } from './notification.service';
import { TokenStorageService } from './token-storage.service';

const ROLE_DASHBOARD_MAP: Record<UserRole, string> = {
  Customer: '/customer/dashboard',
  MerchantOwner: '/merchant/pos',
  BranchUser: '/merchant/pos',
  Admin: '/admin/dashboard',
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly notifications = inject(NotificationService);

  private readonly apiBase = `${environment.apiUrl}/auth`;

  // In-memory mock registration store for local UI verification before connecting ASP.NET Core
  private mockRegisteredUser: UserProfile | null = null;

  private readonly _currentUser = signal<UserProfile | null>(this.tokenStorage.getUser());
  private readonly _isLoading = signal<boolean>(false);

  readonly currentUser = this._currentUser.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isAuthenticated = computed(
    () => this._currentUser() !== null && this.tokenStorage.getAccessToken() !== null
  );
  readonly userRole = computed<UserRole | null>(() => this._currentUser()?.role ?? null);

  /**
   * Unified Login for all roles (Customer, Merchant, Admin).
   * The backend resolves the user's role from credentials and returns JWT + UserProfile.
   */
  login(payload: LoginRequest): Observable<ApiResponse<LoginResponse>> {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? this.mockLogin(payload)
      : this.http.post<ApiResponse<LoginResponse>>(`${this.apiBase}/login`, payload);

    return request$.pipe(
      tap((response) => {
        if (response.success && response.data) {
          const { accessToken, refreshToken, user } = response.data;
          this.tokenStorage.saveSession(accessToken, user, payload.rememberMe, refreshToken);
          this._currentUser.set(user);
        }
      }),
      finalize(() => this._isLoading.set(false))
    );
  }

  /**
   * Customer-only Registration.
   * Triggers email OTP verification flow upon success.
   */
  register(payload: RegisterRequest): Observable<ApiResponse<RegisterResponse>> {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? this.mockRegister(payload)
      : this.http.post<ApiResponse<RegisterResponse>>(`${this.apiBase}/register`, payload);

    return request$.pipe(finalize(() => this._isLoading.set(false)));
  }

  /**
   * Verifies the 6-digit OTP sent to the newly registered customer's email.
   */
  verifyEmailOtp(payload: VerifyEmailOtpRequest): Observable<ApiResponse<VerifyEmailOtpResponse>> {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? this.mockVerifyEmailOtp(payload)
      : this.http.post<ApiResponse<VerifyEmailOtpResponse>>(
          `${this.apiBase}/verify-email`,
          payload
        );

    return request$.pipe(finalize(() => this._isLoading.set(false)));
  }

  /**
   * Requests a new 6-digit verification OTP for the given email.
   */
  resendEmailOtp(payload: ResendOtpRequest): Observable<ApiResponse<ResendOtpResponse>> {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? this.mockResendEmailOtp(payload)
      : this.http.post<ApiResponse<ResendOtpResponse>>(`${this.apiBase}/resend-otp`, payload);

    return request$.pipe(finalize(() => this._isLoading.set(false)));
  }

  /**
   * Sends password reset instructions to phone or email.
   */
  forgotPassword(payload: ForgotPasswordRequest): Observable<ApiResponse<ForgotPasswordResponse>> {
    this._isLoading.set(true);

    const request$ = environment.useMockAuth
      ? this.mockForgotPassword(payload)
      : this.http.post<ApiResponse<ForgotPasswordResponse>>(
          `${this.apiBase}/forgot-password`,
          payload
        );

    return request$.pipe(finalize(() => this._isLoading.set(false)));
  }

  logout(redirectToLogin = true): void {
    this.tokenStorage.clear();
    this._currentUser.set(null);
    if (redirectToLogin) {
      void this.router.navigate(['/auth/login']);
    }
  }

  getDashboardRouteForRole(role: UserRole): string {
    return ROLE_DASHBOARD_MAP[role];
  }

  navigateToRolePortal(role?: UserRole | null): void {
    const resolvedRole = role ?? this.userRole();
    if (!resolvedRole) {
      void this.router.navigate(['/auth/login']);
      return;
    }
    void this.router.navigate([this.getDashboardRouteForRole(resolvedRole)]);
  }

  // ---------------------------------------------------------------------------
  // Mock Handlers (Active only when environment.useMockAuth === true)
  // ---------------------------------------------------------------------------

  private mockLogin(payload: LoginRequest): Observable<ApiResponse<LoginResponse>> {
    const identifier = payload.identifier.trim().toLowerCase();

    if (payload.password === 'wrong' || payload.password.length < 4) {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            error: {
              success: false,
              message: 'بيانات الدخول غير صحيحة. يرجى التأكد من رقم الموبايل أو البريد الإلكتروني وكلمة المرور.',
            },
          })
      ).pipe(delay(650));
    }

    let role: UserRole = 'Customer';
    let fullName = 'عمر الشريف';
    let accountNumber: string | undefined = 'SLP-0001042';
    let merchantId: string | undefined;
    let merchantName: string | undefined;
    let branchId: string | undefined;
    let branchName: string | undefined;
    let branchCode: string | undefined;

    if (identifier.includes('admin')) {
      role = 'Admin';
      fullName = 'مدير النظام';
      accountNumber = undefined;
    } else if (identifier.includes('branch') || identifier.startsWith('012')) {
      role = 'BranchUser';
      fullName = 'كريم طارق';
      accountNumber = undefined;
      merchantId = 'mrc_mock_001';
      merchantName = 'كافيه سوبريم';
      branchId = 'br_mock_104';
      branchName = 'فرع الزمالك';
      branchCode = 'BR-104';
    } else if (identifier.includes('merchant') || identifier.startsWith('011')) {
      role = 'MerchantOwner';
      fullName = 'الإدارة المالية — الشريك';
      accountNumber = undefined;
      merchantId = 'mrc_mock_001';
      merchantName = 'الشركة المتعاقدة';
    } else if (this.mockRegisteredUser && this.mockRegisteredUser.email.toLowerCase() === identifier) {
      role = this.mockRegisteredUser.role;
      fullName = this.mockRegisteredUser.fullName;
      accountNumber = this.mockRegisteredUser.accountNumber;
    }

    const user: UserProfile = {
      id: 'usr_mock_001',
      fullName,
      email: identifier.includes('@') ? identifier : 'omar@shopylink.eg',
      phoneNumber: /^01[0125]\d{8}$/.test(identifier) ? identifier : '01012345678',
      role,
      accountNumber,
      merchantId,
      merchantName,
      branchId,
      branchName,
      branchCode,
      emailVerified: true,
      createdAt: new Date().toISOString(),
    };

    const response: ApiResponse<LoginResponse> = {
      success: true,
      message: 'تم تسجيل الدخول بنجاح',
      data: {
        accessToken: `mock.jwt.token.${role.toLowerCase()}`,
        refreshToken: 'mock.refresh.token',
        expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
        role,
        user,
      },
    };

    return of(response).pipe(delay(650));
  }

  private mockRegister(payload: RegisterRequest): Observable<ApiResponse<RegisterResponse>> {
    this.mockRegisteredUser = {
      id: 'usr_mock_new',
      fullName: payload.fullName.trim(),
      email: payload.email.trim(),
      phoneNumber: payload.phoneNumber.trim(),
      role: 'Customer',
      accountNumber: 'SLP-0001042',
      emailVerified: false,
      createdAt: new Date().toISOString(),
    };

    this.notifications.info('وضع التجربة: رمز التحقق المؤقت هو 123456', 6500);

    return of({
      success: true,
      message: 'تم إنشاء الحساب وإرسال رمز التحقق إلى بريدك الإلكتروني',
      data: {
        email: payload.email.trim(),
        message: 'تم إرسال رمز التحقق المكون من 6 أرقام',
        otpExpiresInSeconds: 60,
      },
    }).pipe(delay(700));
  }

  private mockVerifyEmailOtp(
    payload: VerifyEmailOtpRequest
  ): Observable<ApiResponse<VerifyEmailOtpResponse>> {
    if (payload.otpCode !== '123456') {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              success: false,
              message: 'رمز التحقق غير صحيح أو منتهي الصلاحية. في وضع التجربة استخدم الرمز 123456.',
            },
          })
      ).pipe(delay(600));
    }

    if (this.mockRegisteredUser) {
      this.mockRegisteredUser = {
        ...this.mockRegisteredUser,
        emailVerified: true,
      };
    }

    return of({
      success: true,
      message: 'تم تأكيد بريدك الإلكتروني وتفعيل محفظتك بنجاح',
      data: {
        verified: true,
        accountNumber: this.mockRegisteredUser?.accountNumber ?? 'SLP-0001042',
        message: 'تم إنشاء رقم محفظتك بنجاح',
      },
    }).pipe(delay(650));
  }

  private mockResendEmailOtp(
    _payload: ResendOtpRequest
  ): Observable<ApiResponse<ResendOtpResponse>> {
    this.notifications.info('وضع التجربة: تم إعادة إرسال الرمز (123456)', 5000);

    return of({
      success: true,
      message: 'تم إرسال رمز تحقق جديد إلى بريدك الإلكتروني',
      data: {
        message: 'تم إرسال رمز تحقق جديد',
        cooldownSeconds: 60,
      },
    }).pipe(delay(500));
  }

  private mockForgotPassword(
    _payload: ForgotPasswordRequest
  ): Observable<ApiResponse<ForgotPasswordResponse>> {
    return of({
      success: true,
      message: 'تم إرسال رابط استعادة كلمة المرور إذا كان الحساب مسجلاً لدينا',
      data: {
        message: 'تم إرسال تعليمات الاستعادة بنجاح',
      },
    }).pipe(delay(650));
  }
}
