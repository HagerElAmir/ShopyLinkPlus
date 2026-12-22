import { Routes } from '@angular/router';
import { authGuard, roleGuard } from '../../core/guards';
import { UserRole } from '../../core/models';
import { AdminLayoutComponent } from './layouts/admin-layout/admin-layout.component';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] satisfies UserRole[] },
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/admin-dashboard.component').then(
            (m) => m.AdminDashboardComponent
          ),
        title: 'لوحة الإدارة المركزية — ShopyLink Plus',
      },
      {
        path: 'merchants',
        loadComponent: () =>
          import('./pages/merchants/admin-merchants.component').then(
            (m) => m.AdminMerchantsComponent
          ),
        title: 'الشركات والفروع — ShopyLink Plus',
      },
      {
        path: 'merchants/new',
        loadComponent: () =>
          import('./pages/merchant-form/merchant-form.component').then(
            (m) => m.MerchantFormComponent
          ),
        title: 'إضافة شركة جديدة — ShopyLink Plus',
      },
      {
        path: 'merchants/:id/edit',
        loadComponent: () =>
          import('./pages/merchant-form/merchant-form.component').then(
            (m) => m.MerchantFormComponent
          ),
        title: 'تعديل بيانات الشركة — ShopyLink Plus',
      },
      {
        path: 'merchants/:id/branches',
        loadComponent: () =>
          import('./pages/merchant-branches/merchant-branches.component').then(
            (m) => m.MerchantBranchesComponent
          ),
        title: 'إدارة الفروع — لوحة الإدارة | ShopyLink Plus',
      },
      {
        path: 'merchants/:id/branches/new',
        loadComponent: () =>
          import('./pages/branch-form/branch-form.component').then(
            (m) => m.BranchFormComponent
          ),
        title: 'إضافة فرع جديد — لوحة الإدارة | ShopyLink Plus',
      },
      {
        path: 'settlements',
        loadComponent: () =>
          import('./pages/settlements/admin-settlements.component').then(
            (m) => m.AdminSettlementsComponent
          ),
        title: 'التسويات وطلبات السحب — ShopyLink Plus',
      },
      {
        path: 'cards',
        loadComponent: () =>
          import('./pages/cards/admin-cards.component').then((m) => m.AdminCardsComponent),
        title: 'إدارة فئات الكروت — ShopyLink Plus',
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
    ],
  },
];
