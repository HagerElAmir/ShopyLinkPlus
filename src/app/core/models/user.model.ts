export type UserRole = 'Customer' | 'MerchantOwner' | 'BranchUser' | 'Admin';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: UserRole;
  accountNumber?: string;
  merchantId?: string;
  merchantName?: string;
  branchId?: string;
  branchName?: string;
  branchCode?: string;
  emailVerified: boolean;
  createdAt?: string;
}
