import { CardTierStyle } from './cards.model';

export type CardAvailability = 'OnlineOnly' | 'OfflineOnly' | 'Both';

export interface CardTierDto {
  id: string;
  name: string;
  priceEgp: number;
  welcomePoints: number;
  dailyYieldPoints: number;
  availability: CardAvailability;
  isActive: boolean;
  tierStyle?: CardTierStyle;
  generatedOfflineCount: number;
  createdAt: string;
}

export interface CreateCardTierRequest {
  name: string;
  priceEgp: number;
  welcomePoints: number;
  dailyYieldPoints: number;
  availability: CardAvailability;
  isActive: boolean;
}

export interface OfflineBatchRequest {
  tierId: string;
  quantity: number;
}

export interface OfflineScratchCardCode {
  serialNumber: string;
  scratchCode: string;
  tierName: string;
  priceEgp: number;
  generatedAt: string;
}
