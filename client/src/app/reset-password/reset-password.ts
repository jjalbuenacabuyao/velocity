import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  disabled,
  form,
  FormField,
  minLength,
  required,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { params, queryParams } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { toast } from '@spartan-ng/brain/sonner';
import { authErrorMessage, Session } from '@core/auth';
import { PasswordResetQuery } from '@core/queries';
import { whitespace } from '@_shared/validators';
import { PasswordToggle } from '@_shared/ui-widgets/password-toggle/password-toggle';

@Component({
  selector: 'vel-reset-password',
  imports: [
    HlmCardImports,
    HlmFieldImports,
    HlmInputImports,
    HlmInputGroupImports,
    HlmButtonImports,
    PasswordToggle,
    RouterLink,
    FormField,
  ],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPassword {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly passwordResetQuery = inject(PasswordResetQuery);

  private readonly routeParams = params<{ token: string }>();
  private readonly routeQueryParams = queryParams<{
    email?: string | string[];
  }>();

  private readonly token = computed(() => this.routeParams().token);
  readonly email = computed(() => {
    const value = this.routeQueryParams().email;

    return (Array.isArray(value) ? value[0] : value) ?? '';
  });

  private readonly linkQuery = injectQuery(() =>
    this.passwordResetQuery.link(this.token(), this.email()),
  );

  // Only a 404 says the link is dead. After any other failure the form is
  // still offered, and submitting it checks the link again.
  readonly linkState = computed<'checking' | 'usable' | 'invalid'>(() => {
    if (this.linkQuery.isPending()) return 'checking';

    const error = this.linkQuery.error();

    return error instanceof HttpErrorResponse && error.status === 404
      ? 'invalid'
      : 'usable';
  });

  readonly passwordModel = signal({
    password: '',
    confirmPassword: '',
  });

  passwordForm = form(this.passwordModel, (schemaPath) => {
    required(schemaPath.password, {
      message: 'Password is required',
    });
    minLength(schemaPath.password, 8, {
      message: 'Password must be at least 8 characters',
    });
    whitespace(schemaPath.password, {
      message: 'Password must not be a whitespace',
    });
    disabled(schemaPath.password, {
      when: () => this.isSubmitting(),
    });

    required(schemaPath.confirmPassword, {
      message: 'Password confirmation is required',
    });
    validate(schemaPath.confirmPassword, ({ value, valueOf }) =>
      value() === valueOf(schemaPath.password)
        ? null
        : { kind: 'passwordMismatch', message: 'Passwords do not match' },
    );
    disabled(schemaPath.confirmPassword, {
      when: () => this.isSubmitting(),
    });
  });

  readonly isSubmitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly showConfirmPassword = signal(false);

  async resetPassword(event: SubmitEvent) {
    event.preventDefault();

    if (this.passwordForm().invalid() || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    const { password, confirmPassword } = this.passwordModel();

    try {
      await this.session.resetPassword({
        token: this.token(),
        email: this.email(),
        password,
        password_confirmation: confirmPassword,
      });
    } catch (error) {
      this.isSubmitting.set(false);

      toast.error(
        authErrorMessage(
          error,
          'Could not reset your password. Please try again.',
        ),
      );
      return;
    }

    toast.success('Your password has been reset. Sign in with the new one.');
    this.router.navigate(['/login']);
  }
}
