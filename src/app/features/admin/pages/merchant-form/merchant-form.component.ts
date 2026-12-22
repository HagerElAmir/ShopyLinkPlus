import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MerchantCategory } from '../../../../core/models';
import { AdminMerchantsService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';

@Component({
  selector: 'app-merchant-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, FormErrorComponent, LoadingSpinnerComponent],
  templateUrl: './merchant-form.component.html',
  styleUrl: './merchant-form.component.scss',
})
export class MerchantFormComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly merchantsService = inject(AdminMerchantsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly merchantId = signal<string | null>(null);
  readonly isEditMode = computed(() => this.merchantId() !== null);
  readonly isSaving = this.merchantsService.isSaving;
  readonly submitted = signal<boolean>(false);

  readonly merchantForm = this.fb.group({
    // Section A: Company details
    name: ['', [Validators.required, Validators.minLength(2)]],
    category: ['Restaurants' as MerchantCategory, [Validators.required]],
    commissionRate: [8, [Validators.required, Validators.min(0), Validators.max(50)]],
    bankDetails: ['', [Validators.required, Validators.minLength(5)]],
    // Section B: MerchantOwner account (BranchId = null)
    ownerFullName: ['', [Validators.required, Validators.minLength(3)]],
    ownerEmail: ['', [Validators.required, Validators.email]],
    ownerInitialPassword: ['', [Validators.required, Validators.minLength(8)]],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.merchantId.set(id);
      this.clearOwnerValidatorsForEdit();

      const existing = this.merchantsService.merchants().find((m) => m.id === id);
      if (existing) {
        this.patchFromMerchant(existing);
      } else {
        this.merchantsService
          .loadMerchants()
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              const loaded = this.merchantsService.merchants().find((m) => m.id === id);
              if (loaded) {
                this.patchFromMerchant(loaded);
              }
            },
            error: () => {},
          });
      }
    }
  }

  onSubmit(): void {
    this.submitted.set(true);
    if (this.merchantForm.invalid) {
      this.merchantForm.markAllAsTouched();
      return;
    }

    const raw = this.merchantForm.getRawValue();
    const editId = this.merchantId();

    if (editId) {
      this.merchantsService
        .updateMerchant(editId, {
          name: raw.name.trim(),
          category: raw.category,
          commissionRate: raw.commissionRate,
          bankDetails: raw.bankDetails.trim(),
        })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            void this.router.navigate(['/admin/merchants']);
          },
          error: () => {},
        });
      return;
    }

    this.merchantsService
      .createMerchant({
        name: raw.name.trim(),
        category: raw.category,
        commissionRate: raw.commissionRate,
        bankDetails: raw.bankDetails.trim(),
        ownerFullName: raw.ownerFullName.trim(),
        ownerEmail: raw.ownerEmail.trim(),
        ownerInitialPassword: raw.ownerInitialPassword,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          void this.router.navigate(['/admin/merchants']);
        },
        error: () => {},
      });
  }

  private clearOwnerValidatorsForEdit(): void {
    this.merchantForm.controls.ownerFullName.clearValidators();
    this.merchantForm.controls.ownerEmail.clearValidators();
    this.merchantForm.controls.ownerInitialPassword.clearValidators();
    this.merchantForm.controls.ownerFullName.updateValueAndValidity();
    this.merchantForm.controls.ownerEmail.updateValueAndValidity();
    this.merchantForm.controls.ownerInitialPassword.updateValueAndValidity();
  }

  private patchFromMerchant(merchant: {
    name: string;
    category: MerchantCategory;
    commissionRate: number;
    bankDetails?: string;
    ownerFullName: string;
    ownerEmail: string;
  }): void {
    this.merchantForm.patchValue({
      name: merchant.name,
      category: merchant.category,
      commissionRate: merchant.commissionRate,
      bankDetails: merchant.bankDetails ?? '',
      ownerFullName: merchant.ownerFullName,
      ownerEmail: merchant.ownerEmail,
      ownerInitialPassword: '',
    });
  }
}
