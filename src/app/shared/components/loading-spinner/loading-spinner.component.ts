import { Component, computed, input } from '@angular/core';

export type SpinnerSize = 'sm' | 'md' | 'lg';
export type SpinnerTone = 'light' | 'sapphire' | 'coral';

@Component({
  selector: 'app-loading-spinner',
  standalone: true,
  templateUrl: './loading-spinner.component.html',
  styleUrl: './loading-spinner.component.scss',
})
export class LoadingSpinnerComponent {
  readonly size = input<SpinnerSize>('sm');
  readonly tone = input<SpinnerTone>('light');
  readonly label = input<string>('جاري التحميل...');

  readonly sizeClass = computed(() => {
    switch (this.size()) {
      case 'lg':
        return 'w-8 h-8 border-[3px]';
      case 'md':
        return 'w-6 h-6 border-2';
      default:
        return 'w-4 h-4 border-2';
    }
  });

  readonly toneClass = computed(() => {
    switch (this.tone()) {
      case 'sapphire':
        return 'border-sapphire/25 border-t-sapphire';
      case 'coral':
        return 'border-coral/25 border-t-coral';
      default:
        return 'border-white/30 border-t-white';
    }
  });
}
