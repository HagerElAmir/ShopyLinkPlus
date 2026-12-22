export type TransactionType =
  | 'DailyBonus'
  | 'VoucherRedeem'
  | 'TransferOut'
  | 'TransferIn'
  | 'CardRecharge';

export type TransactionStatus =
  | 'Completed'
  | 'ActiveVoucher'
  | 'Transferred'
  | 'Pending'
  | 'Failed';

export interface WalletSummary {
  pointsBalance: number;
  pointToEgpRate: number;
  dailyBonusRate: number;
  activeCardsCount: number;
  unreadNotificationsCount: number;
  accountNumber?: string;
}

export interface WalletTransaction {
  id: string;
  title: string;
  occurredAt: string;
  pointsDelta: number;
  type: TransactionType;
  status: TransactionStatus;
}

export interface DashboardData {
  summary: WalletSummary;
  recentTransactions: WalletTransaction[];
}
