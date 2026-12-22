import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export interface StrongPasswordErrorDetails {
  minLength: boolean;
  hasUpperCase: boolean;
  hasLowerCase: boolean;
  hasNumber: boolean;
}

export function strongPasswordValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (raw === null || raw === undefined || String(raw) === '') {
      return null;
    }

    const value = String(raw);
    const minLength = value.length >= 8;
    const hasUpperCase = /[A-Z]/.test(value);
    const hasLowerCase = /[a-z]/.test(value);
    const hasNumber = /\d/.test(value);

    if (minLength && hasUpperCase && hasLowerCase && hasNumber) {
      return null;
    }

    const details: StrongPasswordErrorDetails = {
      minLength,
      hasUpperCase,
      hasLowerCase,
      hasNumber,
    };

    return { strongPassword: details };
  };
}
