import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminMerchantsService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';

@Component({
  selector: 'app-branch-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, FormErrorComponent, LoadingSpinnerComponent],
  templateUrl: './branch-form.component.html',
  styleUrl: './branch-form.component.scss',
})
export class BranchFormComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly merchantsService = inject(AdminMerchantsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly merchantId = signal<string>('');
  readonly isSaving = this.merchantsService.isSaving;
  readonly submitted = signal<boolean>(false);

  readonly merchant = computed(
    () => this.merchantsService.merchants().find((m) => m.id === this.merchantId()) ?? null
  );

  readonly branchForm = this.fb.group({
    branchName: ['', [Validators.required, Validators.minLength(2)]],
    branchCode: ['', [Validators.required, Validators.minLength(3)]],
    city: ['', [Validators.required]],
    loginEmail: ['', [Validators.required, Validators.email]],
    initialPassword: ['', [Validators.required, Validators.minLength(8)]],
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
  }

  onSubmit(): void {
    this.submitted.set(true);
    const id = this.merchantId();
    if (!id || this.branchForm.invalid) {
      this.branchForm.markAllAsTouched();
      return;
    }

    const raw = this.branchForm.getRawValue();
    this.merchantsService
      .createBranch(id, {
        branchName: raw.branchName.trim(),
        branchCode: raw.branchCode.trim().toUpperCase(),
        city: raw.city.trim(),
        loginEmail: raw.loginEmail.trim(),
        initialPassword: raw.initialPassword,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          void this.router.navigate(['/admin/merchants', id, 'branches']);
        },
        error: () => {},
      });
  }
}
