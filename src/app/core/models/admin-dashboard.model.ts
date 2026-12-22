export type AdminDateRange = '7d' | '30d' | '90d';

export type AdminAuditActionType = 'NewMerchant' | 'AddBranch' | 'CardBatch';

export type AdminAuditStatus = 'Completed' | 'Activated' | 'Exported' | 'Failed';

export interface AdminDashboardKpis {
  activeMerchantsCount: number;
  activeMerchantsDeltaLabel: string;
  cardTiersCount: number;
  cardTiersBreakdownLabel: string;
  totalPlatformRevenueEgp: number;
  revenueDeltaLabel: string;
  pendingPayoutsCount: number;
  pendingPayoutsTotalEgp: number;
}

export interface RevenueSettlementTrendPoint {
  monthLabel: string;
  cardRevenueEgp: number;
  voucherSettlementsEgp: number;
}

export interface RevenueSettlementSummary {
  totalCardRevenueEgp: number;
  totalApprovedSettlementsEgp: number;
  netPlatformFeesEgp: number;
  points: RevenueSettlementTrendPoint[];
}

export interface PendingPayoutSummaryItem {
  id: string;
  merchantName: string;
  netAmountEgp: number;
  requestedAt: string;
}

export interface AdminAuditLogItem {
  reference: string;
  actionType: AdminAuditActionType;
  details: string;
  actorName: string;
  occurredAt: string;
  status: AdminAuditStatus;
}

export interface AdminDashboardData {
  range: AdminDateRange;
  kpis: AdminDashboardKpis;
  revenueVsSettlements: RevenueSettlementSummary;
  pendingPayouts: PendingPayoutSummaryItem[];
  recentAuditLogs: AdminAuditLogItem[];
}
