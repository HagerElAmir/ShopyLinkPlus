import { Component, effect, input, signal } from '@angular/core';
import { AbstractControl, ValidationErrors } from '@angular/forms';
import { StrongPasswordErrorDetails } from '../../validators';

@Component({
  selector: 'app-form-error',
  standalone: true,
  templateUrl: './form-error.component.html',
  styleUrl: './form-error.component.scss',
})
export class FormErrorComponent {
  readonly control = input<AbstractControl | null>(null);
  readonly fieldLabel = input<string>('هذا الحقل');
  readonly submitted = input<boolean>(false);
  readonly customMessages = input<Record<string, string>>({});

  readonly errorMessage = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      const ctrl = this.control();
      const isSubmitted = this.submitted();
      const label = this.fieldLabel();
      const overrides = this.customMessages();

      const updateError = (): void => {
        this.errorMessage.set(this.resolveError(ctrl, isSubmitted, label, overrides));
      };

      updateError();

      if (!ctrl) {
        return;
      }

      const subscription = ctrl.events.subscribe(() => {
        updateError();
      });

      onCleanup(() => subscription.unsubscribe());
    });
  }

  private resolveError(
    ctrl: AbstractControl | null,
    isSubmitted: boolean,
    label: string,
    overrides: Record<string, string>
  ): string | null {
    if (!ctrl || ctrl.valid || (!ctrl.touched && !ctrl.dirty && !isSubmitted)) {
      return null;
    }

    const errors: ValidationErrors | null = ctrl.errors;
    if (!errors) {
      return null;
    }

    const firstKey = Object.keys(errors)[0];
    if (!firstKey) {
      return null;
    }

    if (overrides[firstKey]) {
      return overrides[firstKey];
    }

    switch (firstKey) {
      case 'required':
        return `${label} مطلوب`;
      case 'email':
        return 'صيغة البريد الإلكتروني غير صحيحة';
      case 'egyptianPhone':
        return 'رقم الموبايل المصري غير صحيح (يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015 ويتكون من 11 رقماً)';
      case 'phoneOrEmail':
        return 'يرجى إدخال رقم موبايل مصري صحيح أو بريد إلكتروني صالح';
      case 'passwordMismatch':
        return 'كلمتا المرور غير متطابقتين';
      case 'minlength': {
        const reqLen = errors['minlength']?.['requiredLength'] as number | undefined;
        return reqLen
          ? `${label} يجب ألا يقل عن ${reqLen} أحرف`
          : `${label} أقصر من الحد الأدنى المسموح`;
      }
      case 'maxlength': {
        const maxLen = errors['maxlength']?.['requiredLength'] as number | undefined;
        return maxLen
          ? `${label} يجب ألا يتجاوز ${maxLen} حرفاً`
          : `${label} يتجاوز الحد الأقصى المسموح`;
      }
      case 'strongPassword':
        return this.formatStrongPasswordMessage(
          errors['strongPassword'] as StrongPasswordErrorDetails
        );
      default:
        return `${label} غير صحيح`;
    }
  }

  private formatStrongPasswordMessage(details: StrongPasswordErrorDetails): string {
    if (!details.minLength) {
      return 'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل';
    }
    if (!details.hasUpperCase) {
      return 'كلمة المرور يجب أن تحتوي على حرف إنجليزي كبير واحد على الأقل (A-Z)';
    }
    if (!details.hasLowerCase) {
      return 'كلمة المرور يجب أن تحتوي على حرف إنجليزي صغير واحد على الأقل (a-z)';
    }
    if (!details.hasNumber) {
      return 'كلمة المرور يجب أن تحتوي على رقم واحد على الأقل (0-9)';
    }
    return 'كلمة المرور ضعيفة، يرجى اختيار كلمة مرور أقوى';
  }
}
