export const environment = {
  production: false,
  apiUrl: 'https://localhost:7001/api/v1',
  /**
   * Toggle to `false` when connecting directly to your running ASP.NET Core Web API.
   * In mock mode:
   * - Login routes based on identifier keywords ('merchant'/'011' -> Merchant, 'admin' -> Admin, otherwise Customer).
   * - Verify Email OTP accepts '123456' (and simulates invalid OTP for '000000' or other codes).
   */
  useMockAuth: true,
} as const;
