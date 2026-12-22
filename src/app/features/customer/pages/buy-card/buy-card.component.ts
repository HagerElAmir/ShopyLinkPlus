import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  BuyCardResponse,
  CardFormat,
  CardTier,
  OnlinePaymentMethod,
} from '../../../../core/models';
import { CardsService } from '../../../../core/services';
import { LoadingSpinnerComponent } from '../../../../shared/components';

interface PaymentMethodOption {
  value: OnlinePaymentMethod;
  label: string;
  icon: string;
  iconTone: string;
  badge: string;
}

@Component({
  selector: 'app-buy-card',
  standalone: true,
  imports: [RouterLink, DecimalPipe, LoadingSpinnerComponent],
  templateUrl: './buy-card.component.html',
  styleUrl: './buy-card.component.scss',
})
export class BuyCardComponent implements OnInit {
  private readonly cardsService = inject(CardsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tiers = this.cardsService.availableTiers;
  readonly isTiersLoading = this.cardsService.isTiersLoading;
  readonly tiersError = this.cardsService.tiersError;
  readonly isSubmitting = this.cardsService.isSubmittingPurchase;

  readonly selectedTierId = signal<string | null>(null);
  readonly cardFormat = signal<CardFormat>('DigitalInstant');
  readonly quantity = signal<number>(1);
  readonly paymentMethod = signal<OnlinePaymentMethod>('Visa');

  readonly errorMessage = signal<string | null>(null);
  readonly purchaseResult = signal<BuyCardResponse | null>(null);

  readonly paymentOptions: readonly PaymentMethodOption[] = [
    {
      value: 'Visa',
      label: 'بطاقة بنكية (فيزا / ماستركارد / ميزة)',
      icon: 'credit_card',
      iconTone: 'text-sapphire',
      badge: 'فوري',
    },
    {
      value: 'EWallet',
      label: 'محفظة إلكترونية (فودافون كاش / أورانج / اتصالات)',
      icon: 'smartphone',
      iconTone: 'text-coral',
      badge: 'فوري',
    },
    {
      value: 'InstaPay',
      label: 'تحويل انستاباي (InstaPay)',
      icon: 'account_balance',
      iconTone: 'text-sapphire',
      badge: 'بدون رسوم',
    },
  ];

  readonly selectedTier = computed<CardTier | null>(() => {
    const id = this.selectedTierId();
    const list = this.tiers();
    if (!id || list.length === 0) {
      return null;
    }
    return list.find((tier) => tier.id === id) ?? null;
  });

  readonly topStatusBadge = computed(() =>
    this.cardFormat() === 'DigitalInstant'
      ? 'تفعيل تلقائي بعد تأكيد الدفع'
      : 'شحن خلال 48 ساعة — يُفعّل عند إدخال الكود'
  );

  readonly subtotal = computed(() => {
    const tier = this.selectedTier();
    return tier ? tier.denominationEgp * this.quantity() : 0;
  });

  readonly totalWelcomePoints = computed(() => {
    const tier = this.selectedTier();
    return tier ? tier.welcomePoints * this.quantity() : 0;
  });

  readonly totalDailyYield = computed(() => {
    const tier = this.selectedTier();
    return tier ? tier.dailyYieldPoints * this.quantity() : 0;
  });

  readonly serviceFee = computed(() => 0);

  readonly finalTotal = computed(() => this.subtotal() + this.serviceFee());

  readonly canSubmit = computed(
    () => this.selectedTier() !== null && !this.isTiersLoading() && !this.isSubmitting()
  );

  ngOnInit(): void {
    this.loadTiers();
  }

  loadTiers(): void {
    this.cardsService
      .getAvailableCardTiers()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const active = (response.data ?? []).filter((tier) => tier.isActive);
          if (active.length > 0 && !this.selectedTierId()) {
            const preferred = active.find((tier) => tier.isPopular) ?? active[0];
            this.selectedTierId.set(preferred.id);
          }
        },
        error: () => {
          // Handled by CardsService.tiersError signal
        },
      });
  }

  selectTier(tierId: string): void {
    this.selectedTierId.set(tierId);
    this.purchaseResult.set(null);
    this.errorMessage.set(null);
  }

  setCardFormat(format: CardFormat): void {
    this.cardFormat.set(format);
  }

  setPaymentMethod(method: OnlinePaymentMethod): void {
    this.paymentMethod.set(method);
  }

  decrementQuantity(): void {
    this.quantity.update((q) => (q > 1 ? q - 1 : 1));
  }

  incrementQuantity(): void {
    this.quantity.update((q) => (q < 20 ? q + 1 : 20));
  }

  submitOrder(): void {
    const tier = this.selectedTier();
    if (!tier || this.isSubmitting()) {
      return;
    }

    this.errorMessage.set(null);
    this.purchaseResult.set(null);

    this.cardsService
      .buyCard({
        tierId: tier.id,
        cardFormat: this.cardFormat(),
        quantity: this.quantity(),
        paymentMethod: this.paymentMethod(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.purchaseResult.set(response.data);
        },
        error: (err: unknown) => {
          const message =
            err instanceof HttpErrorResponse
              ? (err.error?.message as string | undefined) ||
                'تعذر إتمام عملية الشراء حالياً، يرجى المحاولة مجدداً.'
              : 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.';
          this.errorMessage.set(message);
        },
      });
  }
}
