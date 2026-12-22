export type PayoutMethod = 'BankTransfer' | 'InstaPay' | 'Wallet';

export type PayoutStatus = 'Pending' | 'Approved' | 'Paid' | 'Rejected';

export interface MerchantSettlementSummary {
  totalGrossEgp: number;
  totalPlatformFeesEgp: number;
  pendingNetPayoutEgp: number;
  totalSettledEgp: number;
}

export interface MerchantSettlementDto {
  id: string;
  merchantId: string;
  branchId: string;
  branchName: string;
  voucherCode: string;
  grossAmountEgp: number;
  platformFeeEgp: number;
  netAmountEgp: number;
  status: 'PendingPayout' | 'InPayoutBatch' | 'Settled' | 'Reversed';
  createdAt: string;
}

export interface PayoutRequestDto {
  id: string;
  requestNumber: string;
  merchantId: string;
  merchantName: string;
  requestedAt: string;
  grossAmountEgp: number;
  platformFeeEgp: number;
  netAmountEgp: number;
  payoutMethod: PayoutMethod;
  destinationDetails: string;
  status: PayoutStatus;
  bankReferenceNumber?: string;
  paidAt?: string;
  rejectionReason?: string;
}

export interface CreatePayoutRequest {
  payoutMethod: PayoutMethod;
  destinationDetails: string;
}

export interface RejectPayoutRequest {
  rejectionReason: string;
}

export interface MarkPayoutPaidRequest {
  bankReferenceNumber: string;
  paidAt: string;
}

export interface PlatformFeeLedgerDto {
  id: string;
  voucherCode: string;
  merchantName: string;
  branchName: string;
  grossAmountEgp: number;
  commissionRate: number;
  feeAmountEgp: number;
  recordedAt: string;
}

export interface AdminSettlementKpis {
  totalPlatformRevenueEgp: number;
  pendingPayoutRequestsCount: number;
  totalPaidToMerchantsEgp: number;
}
