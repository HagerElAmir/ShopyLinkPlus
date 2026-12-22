export type CardStatus = 'Active' | 'PendingPaymentVerification';

export type PaymentChannel = 'ScratchCard' | 'Visa' | 'EWallet' | 'InstaPay';

export type OnlinePaymentMethod = 'Visa' | 'EWallet' | 'InstaPay';

export type CardFormat = 'DigitalInstant' | 'PhysicalScratch';

export type CardTierStyle =
  | 'sapphire-diamond'
  | 'sapphire-gold'
  | 'coral-silver'
  | 'pearl-starter';

export interface UserCard {
  id: string;
  cardName: string;
  denominationEgp: number;
  serialNumber: string;
  dailyYieldPoints: number;
  totalEarnedPoints: number;
  status: CardStatus;
  paymentChannel: PaymentChannel;
  orderId?: string;
  activatedAt?: string;
  tierStyle?: CardTierStyle;
}

export interface CardActivationOrder {
  orderId: string;
  cardId: string;
  cardTitle: string;
  denominationEgp: number;
  serialNumber: string;
  orderedAt: string;
  status: CardStatus;
  paymentChannel: PaymentChannel;
}

export interface CardsDashboardSummary {
  activeCardsCount: number;
  totalDailyYieldPoints: number;
  totalEarnedFromCards: number;
}

export interface CardsDashboardData {
  summary: CardsDashboardSummary;
  cards: UserCard[];
  recentOrders: CardActivationOrder[];
}

export interface RecheckPaymentResponse {
  orderId: string;
  confirmed: boolean;
  status: CardStatus;
  activatedAt?: string;
  message: string;
}

export interface RechargeScratchCardRequest {
  serialNumber: string;
  scratchCode: string;
}

export interface RechargeScratchCardResponse {
  card: UserCard;
  welcomePointsAdded: number;
  dailyYieldPoints: number;
  newWalletBalance?: number;
  message: string;
}

export interface CardTier {
  id: string;
  name: string;
  denominationEgp: number;
  welcomePoints: number;
  dailyYieldPoints: number;
  tierStyle?: CardTierStyle;
  isPopular?: boolean;
  isActive: boolean;
}

export interface BuyCardRequest {
  tierId: string;
  cardFormat: CardFormat;
  quantity: number;
  paymentMethod: OnlinePaymentMethod;
}

export interface BuyCardResponse {
  orderId: string;
  status: CardStatus;
  cardFormat: CardFormat;
  paymentMethod: OnlinePaymentMethod;
  totalAmountEgp: number;
  welcomePointsAdded: number;
  dailyYieldAdded: number;
  cards?: UserCard[];
  message: string;
}
