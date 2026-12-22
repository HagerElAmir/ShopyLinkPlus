import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BranchDto, MerchantCategory } from '../../../../core/models';
import { AdminMerchantsService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';

@Component({
  selector: 'app-merchant-branches',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe, FormErrorComponent, LoadingSpinnerComponent],
  templateUrl: './merchant-branches.component.html',
  styleUrl: './merchant-branches.component.scss',
})
export class MerchantBranchesComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly merchantsService = inject(AdminMerchantsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly merchantId = signal<string>('');
  readonly branches = this.merchantsService.branches;
  readonly isLoading = this.merchantsService.isLoading;
  readonly isSaving = this.merchantsService.isSaving;

  readonly resetPasswordTarget = signal<BranchDto | null>(null);
  readonly resetSubmitted = signal<boolean>(false);

  readonly merchant = computed(
    () => this.merchantsService.merchants().find((m) => m.id === this.merchantId()) ?? null
  );

  readonly activeBranchesCount = computed(
    () => this.branches().filter((branch) => branch.isActive).length
  );

  readonly resetPasswordForm = this.fb.group({
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.merchantId.set(id);

    if (this.merchantsService.merchants().length === 0) {
      this.merchantsService
        .loadMerchants()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ error: () => {} });
    }

    if (id) {
      this.merchantsService
        .getMerchantBranches(id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ error: () => {} });
    }
  }

  toggleStatus(branch: BranchDto): void {
    this.merchantsService
      .toggleBranchStatus(this.merchantId(), branch.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => {} });
  }

  openResetPasswordModal(branch: BranchDto): void {
    this.resetPasswordTarget.set(branch);
    this.resetSubmitted.set(false);
    this.resetPasswordForm.reset({ newPassword: '' });
  }

  closeResetPasswordModal(): void {
    this.resetPasswordTarget.set(null);
  }

  submitResetPassword(): void {
    this.resetSubmitted.set(true);
    const target = this.resetPasswordTarget();
    if (!target || this.resetPasswordForm.invalid) {
      this.resetPasswordForm.markAllAsTouched();
      return;
    }

    this.merchantsService
      .resetBranchPassword(this.merchantId(), target.id, {
        newPassword: this.resetPasswordForm.controls.newPassword.value,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.resetPasswordTarget.set(null),
        error: () => {},
      });
  }

  categoryLabel(category?: MerchantCategory): string {
    switch (category) {
      case 'Restaurants':
        return 'مطاعم وكافيهات';
      case 'Shopping':
        return 'تسوق وسوبر ماركت';
      case 'Entertainment':
        return 'ترفيه وسينما';
      case 'Pharmacies':
        return 'رعاية صحية وصيدليات';
      case 'Services':
        return 'خدمات';
      default:
        return '—';
    }
  }
}
