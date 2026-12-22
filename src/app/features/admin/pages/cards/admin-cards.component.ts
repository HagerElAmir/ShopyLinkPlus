import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  CardAvailability,
  CardTierDto,
  OfflineScratchCardCode,
} from '../../../../core/models';
import { AdminCardsService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';

@Component({
  selector: 'app-admin-cards',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, FormErrorComponent, LoadingSpinnerComponent],
  templateUrl: './admin-cards.component.html',
  styleUrl: './admin-cards.component.scss',
})
export class AdminCardsComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly adminCardsService = inject(AdminCardsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tiers = this.adminCardsService.tiers;
  readonly isLoading = this.adminCardsService.isLoading;
  readonly isSaving = this.adminCardsService.isSaving;
  readonly isGeneratingBatch = this.adminCardsService.isGeneratingBatch;

  readonly submitted = signal<boolean>(false);
  readonly editingTierId = signal<string | null>(null);
  readonly batchModalTier = signal<CardTierDto | null>(null);
  readonly generatedBatch = signal<OfflineScratchCardCode[]>([]);

  readonly tierForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    priceEgp: [100, [Validators.required, Validators.min(1)]],
    welcomePoints: [1000, [Validators.required, Validators.min(0)]],
    dailyYieldPoints: [10, [Validators.required, Validators.min(0)]],
    availability: ['Both' as CardAvailability, [Validators.required]],
    isActive: [true],
  });

  readonly batchForm = this.fb.group({
    quantity: [10, [Validators.required, Validators.min(1), Validators.max(1000)]],
  });

  ngOnInit(): void {
    this.adminCardsService
      .loadTiers()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => {} });
  }

  onSubmit(): void {
    this.submitted.set(true);
    if (this.tierForm.invalid) {
      this.tierForm.markAllAsTouched();
      return;
    }

    const payload = this.tierForm.getRawValue();
    const editId = this.editingTierId();

    const request$ = editId
      ? this.adminCardsService.updateTier(editId, payload)
      : this.adminCardsService.createTier(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.resetForm(),
      error: () => {},
    });
  }

  startEdit(tier: CardTierDto): void {
    this.editingTierId.set(tier.id);
    this.submitted.set(false);
    this.tierForm.patchValue({
      name: tier.name,
      priceEgp: tier.priceEgp,
      welcomePoints: tier.welcomePoints,
      dailyYieldPoints: tier.dailyYieldPoints,
      availability: tier.availability,
      isActive: tier.isActive,
    });
  }

  resetForm(): void {
    this.editingTierId.set(null);
    this.submitted.set(false);
    this.tierForm.reset({
      name: '',
      priceEgp: 100,
      welcomePoints: 1000,
      dailyYieldPoints: 10,
      availability: 'Both',
      isActive: true,
    });
  }

  toggleStatus(tier: CardTierDto): void {
    this.adminCardsService
      .toggleTierStatus(tier.id, !tier.isActive)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => {} });
  }

  openBatchModal(tier: CardTierDto): void {
    this.batchModalTier.set(tier);
    this.generatedBatch.set([]);
    this.batchForm.reset({ quantity: 10 });
  }

  closeBatchModal(): void {
    this.batchModalTier.set(null);
  }

  generateBatch(): void {
    const tier = this.batchModalTier();
    if (!tier || this.batchForm.invalid) {
      return;
    }

    this.adminCardsService
      .generateOfflineBatch({
        tierId: tier.id,
        quantity: this.batchForm.controls.quantity.value,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.generatedBatch.set(response.data ?? []);
        },
        error: () => {},
      });
  }

  exportBatchCsv(): void {
    const codes = this.generatedBatch();
    if (codes.length === 0 || typeof window === 'undefined') {
      return;
    }

    const lines = [
      'SerialNumber,ScratchCode,TierName,PriceEGP,GeneratedAt',
      ...codes.map((c) => `${c.serialNumber},${c.scratchCode},"${c.tierName}",${c.priceEgp},${c.generatedAt}`),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `scratch-cards-batch-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  availabilityLabel(av: CardAvailability): string {
    switch (av) {
      case 'OnlineOnly':
        return 'أونلاين فقط (رقمي)';
      case 'OfflineOnly':
        return 'أوفلاين فقط (خدش)';
      case 'Both':
        return 'أونلاين وأوفلاين';
    }
  }
}
