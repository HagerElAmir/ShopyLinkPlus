import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const EGYPTIAN_PHONE_REGEX = /^01[0125][0-9]{8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function egyptianPhoneValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return null;
    }

    const value = String(raw).trim();
    return EGYPTIAN_PHONE_REGEX.test(value) ? null : { egyptianPhone: true };
  };
}

export function phoneOrEmailValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return null;
    }

    const value = String(raw).trim();
    const isPhone = EGYPTIAN_PHONE_REGEX.test(value);
    const isEmail = EMAIL_REGEX.test(value);

    return isPhone || isEmail ? null : { phoneOrEmail: true };
  };
}
