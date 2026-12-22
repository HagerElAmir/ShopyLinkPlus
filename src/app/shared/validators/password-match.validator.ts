import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export function passwordMatchValidator(
  passwordControlName = 'password',
  confirmPasswordControlName = 'confirmPassword'
): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const passwordControl = group.get(passwordControlName);
    const confirmControl = group.get(confirmPasswordControlName);

    if (!passwordControl || !confirmControl) {
      return null;
    }

    const password = passwordControl.value ?? '';
    const confirmPassword = confirmControl.value ?? '';

    if (confirmPassword === '') {
      if (confirmControl.errors?.['passwordMismatch']) {
        const { passwordMismatch: _removed, ...rest } = confirmControl.errors;
        confirmControl.setErrors(Object.keys(rest).length > 0 ? rest : null);
      }
      return null;
    }

    if (password !== confirmPassword) {
      confirmControl.setErrors({
        ...(confirmControl.errors ?? {}),
        passwordMismatch: true,
      });
      return { passwordMismatch: true };
    }

    if (confirmControl.errors?.['passwordMismatch']) {
      const { passwordMismatch: _removed, ...rest } = confirmControl.errors;
      confirmControl.setErrors(Object.keys(rest).length > 0 ? rest : null);
    }

    return null;
  };
}
