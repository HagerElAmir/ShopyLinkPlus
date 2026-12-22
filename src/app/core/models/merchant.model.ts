export type SettlementStatus = 'PendingPayout' | 'InPayoutBatch' | 'Settled' | 'Reversed';

export type MerchantCategory =
  | 'Restaurants'
  | 'Shopping'
  | 'Entertainment'
  | 'Pharmacies'
  | 'Services';

export interface MerchantDto {
  id: string;
  name: string;
  category: MerchantCategory;
  commissionRate: number;
  branchesCount: number;
  bankDetails?: string;
  ownerFullName: string;
  ownerEmail: string;
  isActive: boolean;
  createdAt: string;
}

export interface BranchDto {
  id: string;
  merchantId: string;
  branchName: string;
  branchCode: string;
  city: string;
  address?: string;
  loginEmail: string;
  isActive: boolean;
  createdAt: string;
}

export interface CreateMerchantRequest {
  name: string;
  category: MerchantCategory;
  commissionRate: number;
  bankDetails: string;
  ownerFullName: string;
  ownerEmail: string;
  ownerInitialPassword: string;
}

export interface UpdateMerchantRequest {
  name: string;
  category: MerchantCategory;
  commissionRate: number;
  bankDetails: string;
}

export interface CreateBranchRequest {
  branchName: string;
  branchCode: string;
  city: string;
  address?: string;
  loginEmail: string;
  initialPassword: string;
}

export interface UpdateBranchRequest {
  branchName: string;
  branchCode: string;
  city: string;
  address?: string;
  loginEmail: string;
}

export interface ResetBranchPasswordRequest {
  newPassword: string;
}

export interface MerchantPosKpis {
  redeemedTodayCount: number;
  totalDiscountsTodayEgp: number;
  pendingSettlementEgp: number;
}

export interface VoucherVerificationResult {
  code: string;
  isValid: boolean;
  customerMaskedName?: string;
  membershipTier?: string;
  discountAmountEgp?: number;
  expiresAt?: string;
  rejectionReason?: string;
}

export interface MerchantRedemptionDto {
  id: string;
  voucherCode: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  customerMaskedName: string;
  redeemedAt: string;
  grossAmountEgp: number;
  platformFeeEgp: number;
  netAmountEgp: number;
  settlementStatus: SettlementStatus;
}

export interface RedemptionsFilter {
  dateFrom?: string;
  dateTo?: string;
  voucherCode?: string;
  settlementStatus?: SettlementStatus | '';
  branchId?: string;
  page?: number;
  pageSize?: number;
}
