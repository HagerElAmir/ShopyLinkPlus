export type VoucherStatus = 'Active' | 'Redeemed' | 'Expired';

export interface Voucher {
  id: string;
  code: string;
  qrPayload: string;
  amountEgp: number;
  pointsDeducted: number;
  status: VoucherStatus;
  scopeLabel: string;
  expiresAt: string;
  redeemedAt?: string;
  redeemedMerchantName?: string;
  createdAt: string;
}

export interface RedeemVoucherRequest {
  amountEgp: number;
}

export interface RedeemVoucherResponse {
  voucher: Voucher;
  newWalletBalance: number;
  pointsDeducted: number;
  message: string;
}

export interface MerchantBadge {
  id: string;
  name: string;
  category?: string;
}

export interface VouchersConfig {
  minAmountEgp: number;
  maxAmountEgp: number;
  pointsPerEgp: number;
  featuredMerchants: MerchantBadge[];
}
