import {
  Component,
  ElementRef,
  QueryList,
  ViewChildren,
  forwardRef,
  input,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Component({
  selector: 'app-otp-input',
  standalone: true,
  templateUrl: './otp-input.component.html',
  styleUrl: './otp-input.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => OtpInputComponent),
      multi: true,
    },
  ],
})
export class OtpInputComponent implements ControlValueAccessor {
  @ViewChildren('otpBox') private readonly otpBoxes!: QueryList<ElementRef<HTMLInputElement>>;

  readonly length = input<number>(6);
  readonly hasError = input<boolean>(false);
  readonly completed = output<string>();

  readonly digits = signal<string[]>(['', '', '', '', '', '']);
  readonly isDisabled = signal<boolean>(false);
  readonly activeIndex = signal<number | null>(null);

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: string | null): void {
    const clean = this.normalizeDigits(value ?? '').slice(0, this.length());
    const nextDigits = Array.from({ length: this.length() }, (_, idx) => clean[idx] ?? '');
    this.digits.set(nextDigits);
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  onInput(index: number, event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const normalized = this.normalizeDigits(inputEl.value);

    if (normalized.length > 1) {
      this.applyPastedDigits(normalized, index);
      return;
    }

    const digit = normalized.slice(-1);
    inputEl.value = digit;

    this.updateDigitAt(index, digit);

    if (digit && index < this.length() - 1) {
      this.focusBox(index + 1);
    }
  }

  onKeyDown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace') {
      const current = this.digits()[index];
      if (current) {
        this.updateDigitAt(index, '');
        return;
      }
      if (index > 0) {
        this.updateDigitAt(index - 1, '');
        this.focusBox(index - 1);
      }
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focusBox(index - 1);
    } else if (event.key === 'ArrowRight' && index < this.length() - 1) {
      event.preventDefault();
      this.focusBox(index + 1);
    }
  }

  onPaste(index: number, event: ClipboardEvent): void {
    event.preventDefault();
    const pastedText = event.clipboardData?.getData('text') ?? '';
    const normalized = this.normalizeDigits(pastedText);
    if (!normalized) {
      return;
    }
    this.applyPastedDigits(normalized, index);
  }

  onFocus(index: number, event: FocusEvent): void {
    this.activeIndex.set(index);
    const target = event.target as HTMLInputElement;
    target.select();
  }

  onBlur(): void {
    this.activeIndex.set(null);
    this.onTouched();
  }

  private applyPastedDigits(normalized: string, startIndex: number): void {
    const maxLen = this.length();
    const next = [...this.digits()];
    const chars = normalized.split('');

    // If user pasted a full OTP starting at any box, fill from index 0; otherwise fill from startIndex
    const offset = chars.length >= maxLen ? 0 : startIndex;
    for (let i = 0; i < chars.length && offset + i < maxLen; i++) {
      next[offset + i] = chars[i];
    }

    this.digits.set(next);
    this.syncInputElements(next);
    this.emitValue(next);

    const nextEmpty = next.findIndex((d) => d === '');
    this.focusBox(nextEmpty === -1 ? maxLen - 1 : nextEmpty);
  }

  private updateDigitAt(index: number, digit: string): void {
    const next = [...this.digits()];
    next[index] = digit;
    this.digits.set(next);
    this.emitValue(next);
  }

  private emitValue(next: string[]): void {
    const joined = next.join('');
    this.onChange(joined);
    if (joined.length === this.length() && !next.includes('')) {
      this.completed.emit(joined);
    }
  }

  private focusBox(index: number): void {
    const box = this.otpBoxes?.get(index)?.nativeElement;
    if (box) {
      box.focus();
      box.select();
    }
  }

  private syncInputElements(values: string[]): void {
    this.otpBoxes?.forEach((boxRef, idx) => {
      boxRef.nativeElement.value = values[idx] ?? '';
    });
  }

  private normalizeDigits(raw: string): string {
    const arabicZero = '٠'.charCodeAt(0);
    const persianZero = '۰'.charCodeAt(0);

    return raw
      .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - arabicZero))
      .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - persianZero))
      .replace(/\D/g, '');
  }
}
