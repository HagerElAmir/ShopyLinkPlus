import { Injectable } from '@angular/core';
import { UserProfile } from '../models';

const ACCESS_TOKEN_KEY = 'slp_access_token';
const REFRESH_TOKEN_KEY = 'slp_refresh_token';
const USER_PROFILE_KEY = 'slp_user_profile';
const REMEMBER_ME_KEY = 'slp_remember_me';

@Injectable({ providedIn: 'root' })
export class TokenStorageService {
  private get isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
  }

  private getActiveStorage(rememberMe?: boolean): Storage | null {
    if (!this.isBrowser) {
      return null;
    }

    if (rememberMe !== undefined) {
      return rememberMe ? localStorage : sessionStorage;
    }

    const remembered = localStorage.getItem(REMEMBER_ME_KEY) === 'true';
    return remembered ? localStorage : sessionStorage;
  }

  saveSession(
    accessToken: string,
    user: UserProfile,
    rememberMe: boolean,
    refreshToken?: string
  ): void {
    if (!this.isBrowser) {
      return;
    }

    this.clear();
    localStorage.setItem(REMEMBER_ME_KEY, String(rememberMe));

    const storage = this.getActiveStorage(rememberMe);
    if (!storage) {
      return;
    }

    storage.setItem(ACCESS_TOKEN_KEY, accessToken);
    storage.setItem(USER_PROFILE_KEY, JSON.stringify(user));

    if (refreshToken) {
      storage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  }

  getAccessToken(): string | null {
    if (!this.isBrowser) {
      return null;
    }
    return localStorage.getItem(ACCESS_TOKEN_KEY) ?? sessionStorage.getItem(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    if (!this.isBrowser) {
      return null;
    }
    return localStorage.getItem(REFRESH_TOKEN_KEY) ?? sessionStorage.getItem(REFRESH_TOKEN_KEY);
  }

  getUser(): UserProfile | null {
    if (!this.isBrowser) {
      return null;
    }
    const raw = localStorage.getItem(USER_PROFILE_KEY) ?? sessionStorage.getItem(USER_PROFILE_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      this.clear();
      return null;
    }
  }

  clear(): void {
    if (!this.isBrowser) {
      return;
    }
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_PROFILE_KEY);
    localStorage.removeItem(REMEMBER_ME_KEY);

    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(USER_PROFILE_KEY);
  }
}
