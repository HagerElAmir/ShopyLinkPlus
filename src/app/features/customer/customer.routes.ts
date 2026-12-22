import { Routes } from '@angular/router';
import { authGuard, roleGuard } from '../../core/guards';
import { UserRole } from '../../core/models';
import { CustomerLayoutComponent } from './layouts/customer-layout/customer-layout.component';

export const CUSTOMER_ROUTES: Routes = [
  {
    path: '',
    component: CustomerLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Customer'] satisfies UserRole[] },
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
        title: 'الرئيسية — محفظة العميل | ShopyLink Plus',
      },
      {
        path: 'cards',
        loadComponent: () =>
          import('./pages/my-cards/my-cards.component').then((m) => m.MyCardsComponent),
        title: 'كروتي — محفظة العميل | ShopyLink Plus',
      },
      {
        path: 'recharge',
        loadComponent: () =>
          import('./pages/recharge-card/recharge-card.component').then(
            (m) => m.RechargeCardComponent
          ),
        title: 'شحن وتفعيل كارت الخدش — ShopyLink Plus',
      },
      {
        path: 'buy-card',
        loadComponent: () =>
          import('./pages/buy-card/buy-card.component').then((m) => m.BuyCardComponent),
        title: 'شراء كارت جديد مدى الحياة — ShopyLink Plus',
      },
      {
        path: 'buy-cards',
        pathMatch: 'full',
        redirectTo: 'buy-card',
      },
      {
        path: 'redeem',
        loadComponent: () =>
          import('./pages/redeem-points/redeem-points.component').then(
            (m) => m.RedeemPointsComponent
          ),
        title: 'استبدال النقاط — ShopyLink Plus',
      },
      {
        path: 'vouchers',
        loadComponent: () =>
          import('./pages/my-vouchers/my-vouchers.component').then((m) => m.MyVouchersComponent),
        title: 'قسائمي — ShopyLink Plus',
      },
      {
        path: 'my-vouchers',
        pathMatch: 'full',
        redirectTo: 'vouchers',
      },
      {
        path: 'transfer',
        loadComponent: () =>
          import('./pages/point-transfer/point-transfer.component').then(
            (m) => m.PointTransferComponent
          ),
        title: 'تحويل النقاط الذكي — ShopyLink Plus',
      },
      {
        path: 'merchants',
        loadComponent: () =>
          import('./pages/portal-placeholder/customer-portal-placeholder.component').then(
            (m) => m.CustomerPortalPlaceholderComponent
          ),
        data: {
          pageTitle: 'الشركات المتعاقدة',
          pageDescription: 'تصفح المتاجر والمطاعم والشركات المشاركة في شبكة ShopyLink Plus.',
          icon: 'storefront',
        },
        title: 'الشركات المتعاقدة — ShopyLink Plus',
      },
      {
        path: 'transactions',
        loadComponent: () =>
          import('./pages/portal-placeholder/customer-portal-placeholder.component').then(
            (m) => m.CustomerPortalPlaceholderComponent
          ),
        data: {
          pageTitle: 'السجل الكامل للعمليات',
          pageDescription: 'مراجعة تفصيلية لجميع عمليات الشحن والاستبدال والتحويل والمكافآت اليومية.',
          icon: 'receipt_long',
        },
        title: 'سجل العمليات — ShopyLink Plus',
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
    ],
  },
];
