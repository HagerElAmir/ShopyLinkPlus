import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CardStatus, PaymentChannel, UserCard } from '../../../../core/models';
import { CardsService } from '../../../../core/services';
import { LoadingSpinnerComponent } from '../../../../shared/components';

type CardFilter = 'All' | CardStatus;

@Component({
  selector: 'app-my-cards',
  standalone: true,
  imports: [RouterLink, DecimalPipe, LoadingSpinnerComponent],
  templateUrl: './my-cards.component.html',
  styleUrl: './my-cards.component.scss',
})
export class MyCardsComponent implements OnInit {
  private readonly cardsService = inject(CardsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly cards = this.cardsService.cards;
  readonly orders = this.cardsService.orders;
  readonly summary = this.cardsService.summary;
  readonly pendingOrdersCount = this.cardsService.pendingOrdersCount;
  readonly isLoading = this.cardsService.isLoading;
  readonly error = this.cardsService.error;

  readonly activeFilter = signal<CardFilter>('All');

  readonly filteredCards = computed<UserCard[]>(() => {
    const filter = this.activeFilter();
    const allCards = this.cards();
    if (filter === 'All') {
      return allCards;
    }
    return allCards.filter((card) => card.status === filter);
  });

  ngOnInit(): void {
    this.reloadCards();
  }

  reloadCards(): void {
    this.cardsService
      .loadMyCards()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Error state is handled by CardsService.error signal
        },
      });
  }

  setFilter(filter: CardFilter): void {
    this.activeFilter.set(filter);
  }

  recheckPayment(orderId: string): void {
    if (this.cardsService.isRecheckingOrder(orderId)) {
      return;
    }

    this.cardsService
      .recheckPaymentStatus(orderId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Toast notification is dispatched by CardsService
        },
      });
  }

  isRechecking(orderId: string): boolean {
    return this.cardsService.isRecheckingOrder(orderId);
  }

  isDarkCardSurface(card: UserCard): boolean {
    if (card.status === 'PendingPaymentVerification') {
      return false;
    }
    if (card.tierStyle === 'sapphire-diamond' || card.tierStyle === 'sapphire-gold') {
      return true;
    }
    return card.denominationEgp >= 100 && card.tierStyle !== 'coral-silver' && card.tierStyle !== 'pearl-starter';
  }

  cardContainerClasses(card: UserCard): string {
    if (card.status === 'PendingPaymentVerification') {
      return 'bg-surface-card border border-coral/35 text-on-surface';
    }
    if (card.tierStyle === 'sapphire-diamond' || (!card.tierStyle && card.denominationEgp >= 200)) {
      return 'bg-sapphire text-white';
    }
    if (card.tierStyle === 'sapphire-gold' || (!card.tierStyle && card.denominationEgp >= 100)) {
      return 'bg-sapphire-light text-white';
    }
    return 'bg-surface-card border border-outline-variant text-on-surface';
  }

  paymentChannelLabel(channel: PaymentChannel): string {
    switch (channel) {
      case 'ScratchCard':
        return 'كارت خدش';
      case 'Visa':
        return 'فيزا';
      case 'EWallet':
        return 'محفظة إلكترونية';
      case 'InstaPay':
        return 'InstaPay';
    }
  }

  formatDate(isoDate: string): string {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) {
      return isoDate;
    }
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed);
  }
}
