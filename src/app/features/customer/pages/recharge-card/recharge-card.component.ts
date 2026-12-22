import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RechargeScratchCardResponse } from '../../../../core/models';
import { CardsService } from '../../../../core/services';
import { FormErrorComponent, LoadingSpinnerComponent } from '../../../../shared/components';

interface ActivationStep {
  number: number;
  title: string;
  description: string;
  isFinal?: boolean;
}

@Component({
  selector: 'app-recharge-card',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DecimalPipe,
    FormErrorComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './recharge-card.component.html',
  styleUrl: './recharge-card.component.scss',
})
export class RechargeCardComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly cardsService = inject(CardsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isSubmitting = this.cardsService.isSubmittingRecharge;
  readonly showScratchCode = signal<boolean>(false);
  readonly submitted = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly activationResult = signal<RechargeScratchCardResponse | null>(null);
  readonly qrModalOpen = signal<boolean>(false);
  readonly qrManualInput = signal<string>('');
  readonly qrError = signal<string | null>(null);

  readonly rechargeForm = this.fb.group({
    serialNumber: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]],
    scratchCode: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9]{10}$/)]],
  });

  private readonly formValue = toSignal(this.rechargeForm.valueChanges, {
    initialValue: this.rechargeForm.getRawValue(),
  });

  readonly previewSerial = computed(() => {
    const serial = (this.formValue().serialNumber ?? '').trim();
    return serial.length > 0 ? serial : '••••••••';
  });

  readonly previewScratchCode = computed(() => {
    const raw = (this.formValue().scratchCode ?? '').trim().toUpperCase();
    if (!raw) {
      return '••••••••••';
    }
    return this.showScratchCode() ? raw : '•'.repeat(raw.length);
  });

  readonly steps: readonly ActivationStep[] = [
    {
      number: 1,
      title: 'اكشط المنطقة الفضية خلف الكارت',
      description: 'تأكد من ظهور الكود المكون من 10 أحرف وأرقام بوضوح.',
    },
    {
      number: 2,
      title: 'أدخل الرقم التسلسلي وكود الخدش',
      description: 'أو استخدم زر المسح الضوئي لرمز QR لتعبئة الحقول تلقائياً.',
    },
    {
      number: 3,
      title: 'استلم النقاط الترحيبية واليومية',
      description: 'يُضاف الكارت إلى محفظتك وتبدأ النقاط اليومية في النزول تلقائياً.',
      isFinal: true,
    },
  ];

  toggleScratchCodeVisibility(): void {
    this.showScratchCode.update((visible) => !visible);
  }

  onScratchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = input.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10);
    if (cleaned !== input.value) {
      this.rechargeForm.controls.scratchCode.setValue(cleaned);
    }
  }

  onSerialInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = input.value.replace(/\D/g, '').slice(0, 8);
    if (cleaned !== input.value) {
      this.rechargeForm.controls.serialNumber.setValue(cleaned);
    }
  }

  openQrScanner(): void {
    this.qrError.set(null);
    this.qrManualInput.set('');
    this.qrModalOpen.set(true);
  }

  closeQrScanner(): void {
    this.qrModalOpen.set(false);
  }

  onQrInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.qrManualInput.set(input.value);
  }

  applyQrPayload(): void {
    const raw = this.qrManualInput().trim();
    if (!raw) {
      this.qrError.set('يرجى مسح رمز QR أو لصق محتواه لتعبئة الحقول.');
      return;
    }

    // Supports JSON payload { serialNumber, scratchCode } or delimited "SERIAL:CODE" / "SERIAL-CODE"
    try {
      if (raw.startsWith('{')) {
        const parsed = JSON.parse(raw) as { serialNumber?: string; scratchCode?: string };
        if (parsed.serialNumber && parsed.scratchCode) {
          this.fillFromQr(parsed.serialNumber, parsed.scratchCode);
          return;
        }
      }
    } catch {
      // Fallback to delimited parsing below
    }

    const parts = raw.split(/[:|,\s-]+/).filter(Boolean);
    if (parts.length >= 2 && /^\d{8}$/.test(parts[0]) && /^[A-Za-z0-9]{10}$/.test(parts[1])) {
      this.fillFromQr(parts[0], parts[1]);
      return;
    }

    this.qrError.set('تنسيق رمز QR غير مطابق. تأكد من مسح كارت ShopyLink Plus الصحيح.');
  }

  onSubmit(): void {
    this.submitted.set(true);
    this.errorMessage.set(null);
    this.activationResult.set(null);

    if (this.rechargeForm.invalid) {
      this.rechargeForm.markAllAsTouched();
      return;
    }

    const { serialNumber, scratchCode } = this.rechargeForm.getRawValue();

    this.cardsService
      .rechargeScratchCard({
        serialNumber: serialNumber.trim(),
        scratchCode: scratchCode.trim().toUpperCase(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.activationResult.set(response.data);
          this.rechargeForm.reset({ serialNumber: '', scratchCode: '' });
          this.submitted.set(false);
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) ||
                'تعذر تفعيل الكارت، يرجى التأكد من الرقم التسلسلي وكود الخدش.'
              : 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.';
          this.errorMessage.set(message);
        },
      });
  }

  private fillFromQr(serial: string, scratch: string): void {
    this.rechargeForm.patchValue({
      serialNumber: serial.replace(/\D/g, '').slice(0, 8),
      scratchCode: scratch.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10),
    });
    this.qrModalOpen.set(false);
    this.qrError.set(null);
  }
}
