export type RecipientLookupType = 'Phone' | 'AccountNumber';

export interface RecipientLookupRequest {
  lookupType: RecipientLookupType;
  value: string;
}

export interface VerifiedRecipient {
  recipientUserId: string;
  accountNumber: string;
  maskedName: string;
  initials: string;
  isVerified: boolean;
}

export interface RequestTransferOtpRequest {
  recipientUserId: string;
  recipientAccountNumber: string;
  points: number;
  giftNote?: string;
}

export interface RequestTransferOtpResponse {
  transferToken: string;
  deliveryChannelHint: string;
  expiresInSeconds: number;
  message: string;
}

export interface ConfirmTransferRequest {
  transferToken: string;
  recipientUserId: string;
  points: number;
  otpCode: string;
  giftNote?: string;
}

export interface ConfirmTransferResponse {
  transactionId: string;
  transferredPoints: number;
  feePoints: number;
  remainingBalance: number;
  recipientMaskedName: string;
  occurredAt: string;
  message: string;
}
