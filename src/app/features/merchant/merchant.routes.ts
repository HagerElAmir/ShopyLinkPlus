import { Routes } from '@angular/router';
import { authGuard, roleGuard } from '../../core/guards';
import { UserRole } from '../../core/models';
import { MerchantLayoutComponent } from './layouts/merchant-layout/merchant-layout.component';

export const MERCHANT_ROUTES: Routes = [
  {
    path: '',
    component: MerchantLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['MerchantOwner', 'BranchUser'] satisfies UserRole[] },
    children: [
      {
        path: 'pos',
        loadComponent: () =>
          import('./pages/pos/pos.component').then((m) => m.PosComponent),
        title: 'نقطة الكاشير — بوابة الشركات | ShopyLink Plus',
      },
      {
        path: 'scan',
        loadComponent: () =>
          import('./pages/pos/pos.component').then((m) => m.PosComponent),
        title: 'مسح القسائم — بوابة الشركات | ShopyLink Plus',
      },
      {
        path: 'redemptions',
        loadComponent: () =>
          import('./pages/redemptions/redemptions.component').then(
            (m) => m.RedemptionsComponent
          ),
        title: 'سجل الخصومات — بوابة الشركات | ShopyLink Plus',
      },
      {
        path: 'settlements',
        loadComponent: () =>
          import('./pages/settlements/merchant-settlements.component').then(
            (m) => m.MerchantSettlementsComponent
          ),
        title: 'التسويات المالية — بوابة الشركات | ShopyLink Plus',
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'pos',
      },
    ],
  },
];
