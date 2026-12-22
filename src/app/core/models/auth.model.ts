import { UserProfile, UserRole } from './user.model';

export interface LoginRequest {
  identifier: string;
  password: string;
  rememberMe: boolean;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken?: string;
  expiresAt: string;
  role: UserRole;
  user: UserProfile;
}

export interface RegisterRequest {
  fullName: string;
  phoneNumber: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

export interface RegisterResponse {
  email: string;
  message: string;
  otpExpiresInSeconds: number;
}

export interface VerifyEmailOtpRequest {
  email: string;
  otpCode: string;
}

export interface VerifyEmailOtpResponse {
  verified: boolean;
  accountNumber: string;
  message: string;
}

export interface ResendOtpRequest {
  email: string;
}

export interface ResendOtpResponse {
  message: string;
  cooldownSeconds: number;
}

export interface ForgotPasswordRequest {
  identifier: string;
}

export interface ForgotPasswordResponse {
  message: string;
}
