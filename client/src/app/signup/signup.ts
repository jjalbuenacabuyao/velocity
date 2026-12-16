import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import {
  disabled,
  email,
  form,
  FormField,
  minLength,
  required,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { whitespace } from '@_shared/validators';
import { toast } from '@spartan-ng/brain/sonner';
import { authErrorMessage, Session } from '@core/auth';

@Component({
  selector: 'vel-signup',
  imports: [
    HlmCardImports,
    HlmFieldImports,
    HlmInputImports,
    HlmButtonImports,
    RouterLink,
    FormField,
  ],
  templateUrl: './signup.html',
  styleUrl: './signup.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Signup {
  private readonly router = inject(Router);
  private readonly session = inject(Session);

  readonly registrationModel = signal({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  registrationForm = form(this.registrationModel, (schemaPath) => {
    required(schemaPath.firstName, {
      message: 'First name is required',
    });
    whitespace(schemaPath.firstName, {
      message: 'First name must not be a whitespace',
    });
    disabled(schemaPath.firstName, {
      when: () => this.isSubmitting(),
    });

    required(schemaPath.lastName, {
      message: 'Last name is required',
    });
    whitespace(schemaPath.lastName, {
      message: 'Last name must not be a whitespace',
    });
    disabled(schemaPath.lastName, {
      when: () => this.isSubmitting(),
    });

    required(schemaPath.email, {
      message: 'Email is required',
    });
    email(schemaPath.email, {
      message: 'Please enter a valid email',
    });
    disabled(schemaPath.email, {
      when: () => this.isSubmitting(),
    });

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
    whitespace(schemaPath.confirmPassword, {
      message: 'Password must not be a whitespace',
    });
    disabled(schemaPath.confirmPassword, {
      when: () => this.isSubmitting(),
    });
    validate(schemaPath.confirmPassword, ({ value, valueOf }) => {
      const confirmPassword = value();
      const password = valueOf(schemaPath.password);

      if (confirmPassword !== password) {
        return {
          kind: 'passwordMismatch',
          message: 'Passwords do not match',
        };
      }

      return null;
    });
  });

  readonly isSubmitting = signal(false);

  async signup(event: SubmitEvent) {
    event.preventDefault();

    if (this.registrationForm().invalid() || this.isSubmitting()) return;

    this.isSubmitting.set(true);

    const { confirmPassword, ...account } = this.registrationModel();

    try {
      await this.session.register({
        ...account,
        password_confirmation: confirmPassword,
      });
    } catch (error) {
      this.isSubmitting.set(false);

      toast.error(
        authErrorMessage(
          error,
          'Could not create your account. Please try again.',
        ),
      );
      return;
    }

    this.router.navigate(['/workspaces']);
  }
}
