import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { debounceTime, distinctUntilChanged, filter } from 'rxjs';
import { ConfirmTransferResponse, RecipientLookupType } from '../../../../core/models';
import { AuthService, TransferService, WalletService } from '../../../../core/services';
import {
  FormErrorComponent,
  LoadingSpinnerComponent,
  OtpInputComponent,
} from '../../../../shared/components';
import { egyptianPhoneValidator } from '../../../../shared/validators';

const SLP_ACCOUNT_REGEX = /^SLP-\d{4,}$/i;

function slpAccountValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return null;
    }
    return SLP_ACCOUNT_REGEX.test(String(raw).trim()) ? null : { slpAccount: true };
  };
}

@Component({
  selector: 'app-point-transfer',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    FormErrorComponent,
    LoadingSpinnerComponent,
    OtpInputComponent,
  ],
  templateUrl: './point-transfer.component.html',
  styleUrl: './point-transfer.component.scss',
})
export class PointTransferComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly walletService = inject(WalletService);
  private readonly transferService = inject(TransferService);
  private readonly destroyRef = inject(DestroyRef);

  readonly quickAmounts: readonly number[] = [500, 1500, 3000];

  readonly lookupType = signal<RecipientLookupType>('Phone');
  readonly submitted = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly transferResult = signal<ConfirmTransferResponse | null>(null);

  readonly otpModalOpen = signal<boolean>(false);
  readonly otpSubmitted = signal<boolean>(false);
  readonly otpError = signal<string | null>(null);

  readonly walletSummary = this.walletService.walletSummary;
  readonly isWalletLoading = this.walletService.isLoading;

  readonly verifiedRecipient = this.transferService.verifiedRecipient;
  readonly isLookingUp = this.transferService.isLookingUp;
  readonly lookupError = this.transferService.lookupError;
  readonly isRequestingOtp = this.transferService.isRequestingOtp;
  readonly isConfirmingTransfer = this.transferService.isConfirmingTransfer;
  readonly otpDeliveryHint = this.transferService.otpDeliveryHint;

  readonly senderAccountNumber = computed(
    () =>
      this.authService.currentUser()?.accountNumber ??
      this.walletSummary().accountNumber ??
      'SLP-0001042'
  );

  readonly transferForm = this.fb.group({
    recipientValue: ['', [Validators.required, egyptianPhoneValidator()]],
    points: [500, [Validators.required, Validators.min(50)]],
    giftNote: ['', [Validators.maxLength(160)]],
  });

  readonly otpForm = this.fb.group({
    otpCode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  private readonly formValue = toSignal(this.transferForm.valueChanges, {
    initialValue: this.transferForm.getRawValue(),
  });

  readonly currentBalance = computed(() => this.walletSummary().pointsBalance);

  readonly parsedPoints = computed(() => {
    const raw = Number(this.formValue().points ?? 0);
    if (!Number.isFinite(raw) || raw < 0) {
      return 0;
    }
    return Math.floor(raw);
  });

  readonly exceedsBalance = computed(() => this.parsedPoints() > this.currentBalance());

  readonly deductedPoints = computed(() => {
    const pts = this.parsedPoints();
    return pts <= this.currentBalance() ? pts : 0;
  });

  readonly transferFee = computed(() => 0);

  readonly remainingBalance = computed(() =>
    Math.max(0, this.currentBalance() - this.deductedPoints())
  );

  readonly canRequestOtp = computed(
    () =>
      this.verifiedRecipient() !== null &&
      this.parsedPoints() >= 50 &&
      !this.exceedsBalance() &&
      !this.isLookingUp() &&
      !this.isRequestingOtp()
  );

  private lastLookedUpKey = '';

  ngOnInit(): void {
    this.transferService.clearRecipient();

    this.walletService
      .loadDashboard()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Managed by WalletService
        },
      });

    this.transferForm.controls.recipientValue.valueChanges
      .pipe(
        debounceTime(450),
        distinctUntilChanged(),
        filter((val) => {
          const trimmed = val.trim();
          if (!trimmed) {
            this.lastLookedUpKey = '';
            this.transferService.clearRecipient();
            return false;
          }
          return this.transferForm.controls.recipientValue.valid;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((val) => {
        this.performLookup(val);
      });
  }

  setLookupType(type: RecipientLookupType): void {
    if (this.lookupType() === type) {
      return;
    }

    this.lookupType.set(type);
    this.lastLookedUpKey = '';
    this.transferService.clearRecipient();
    this.errorMessage.set(null);

    const ctrl = this.transferForm.controls.recipientValue;
    ctrl.setValue('');
    ctrl.markAsPristine();
    ctrl.markAsUntouched();

    ctrl.setValidators(
      type === 'Phone'
        ? [Validators.required, egyptianPhoneValidator()]
        : [Validators.required, slpAccountValidator()]
    );
    ctrl.updateValueAndValidity();
  }

  onRecipientBlur(): void {
    const ctrl = this.transferForm.controls.recipientValue;
    const trimmed = ctrl.value.trim();
    if (!trimmed || ctrl.invalid) {
      return;
    }
    this.performLookup(trimmed);
  }

  selectQuickAmount(amount: number): void {
    this.transferForm.controls.points.setValue(amount);
    this.transferForm.controls.points.markAsTouched();
  }

  onSubmitRequestOtp(): void {
    this.submitted.set(true);
    this.errorMessage.set(null);
    this.transferResult.set(null);

    if (this.transferForm.invalid) {
      this.transferForm.markAllAsTouched();
      return;
    }

    const recipient = this.verifiedRecipient();
    if (!recipient) {
      this.errorMessage.set('يرجى إدخال بيانات المستلم والتحقق من الحساب قبل إرسال التحويل.');
      return;
    }

    if (this.exceedsBalance()) {
      this.errorMessage.set('رصيدك الحالي غير كافٍ لإتمام هذا التحويل.');
      return;
    }

    const raw = this.transferForm.getRawValue();
    this.transferService
      .requestTransferOtp({
        recipientUserId: recipient.recipientUserId,
        recipientAccountNumber: recipient.accountNumber,
        points: this.parsedPoints(),
        giftNote: raw.giftNote.trim() || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.otpForm.reset({ otpCode: '' });
          this.otpSubmitted.set(false);
          this.otpError.set(null);
          this.otpModalOpen.set(true);
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) ||
                'تعذر إرسال رمز التحقق لإتمام التحويل.'
              : 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.';
          this.errorMessage.set(message);
        },
      });
  }

  closeOtpModal(): void {
    if (this.isConfirmingTransfer()) {
      return;
    }
    this.otpModalOpen.set(false);
  }

  onConfirmOtp(): void {
    this.otpSubmitted.set(true);
    this.otpError.set(null);

    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }

    const recipient = this.verifiedRecipient();
    const token = this.transferService.pendingTransferToken();
    if (!recipient || !token) {
      this.otpError.set('انتهت جلسة التحويل، يرجى إعادة طلب رمز التحقق.');
      return;
    }

    const { otpCode } = this.otpForm.getRawValue();
    const giftNote = this.transferForm.controls.giftNote.value.trim();

    this.transferService
      .confirmTransfer({
        transferToken: token,
        recipientUserId: recipient.recipientUserId,
        points: this.parsedPoints(),
        otpCode: otpCode.trim(),
        giftNote: giftNote || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.otpModalOpen.set(false);
          this.transferResult.set(response.data);
          this.transferForm.reset({ recipientValue: '', points: 500, giftNote: '' });
          this.submitted.set(false);
          this.lastLookedUpKey = '';
          this.transferService.clearRecipient();
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) ||
                'رمز التحقق غير صحيح أو منتهي الصلاحية.'
              : 'تعذر إتمام التحويل، يرجى المحاولة مجدداً.';
          this.otpError.set(message);
        },
      });
  }

  private performLookup(rawValue: string): void {
    const type = this.lookupType();
    const key = `${type}:${rawValue.trim().toUpperCase()}`;
    if (key === this.lastLookedUpKey) {
      return;
    }
    this.lastLookedUpKey = key;

    this.transferService
      .lookupRecipient(type, rawValue)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Error signal handled by TransferService.lookupError
        },
      });
  }
}
