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
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { toast } from '@spartan-ng/brain/sonner';
import { AuthProvisioning, supabase } from '../libs/auth';

@Component({
  selector: 'vel-login',
  imports: [
    HlmCardImports,
    HlmFieldImports,
    HlmInputImports,
    HlmButtonImports,
    RouterLink,
    FormField,
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private router = inject(Router);
  private readonly authProvisioning = inject(AuthProvisioning);

  readonly loginModel = signal({
    email: '',
    password: '',
  });

  // Set when Supabase rejects the sign-in because the email hasn't been
  // confirmed yet — the template then shows a specific message + resend button.
  readonly emailNotConfirmed = signal(false);
  readonly isResending = signal(false);

  loginForm = form(this.loginModel, (schemaPath) => {
    required(schemaPath.email, {
      message: 'Email is required',
    });
    email(schemaPath.email, {
      message: 'Please enter a valid email address',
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
    disabled(schemaPath.password, {
      when: () => this.isSubmitting(),
    });
  });

  readonly isSubmitting = signal(false);

  async login(event: SubmitEvent) {
    event.preventDefault();

    if (this.loginForm().invalid() || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.emailNotConfirmed.set(false);

    const { error } = await supabase.auth.signInWithPassword({
      email: this.loginModel().email,
      password: this.loginModel().password,
    });

    if (error) {
      this.isSubmitting.set(false);

      if (isEmailNotConfirmed(error)) {
        // Specific case: the account exists but the email link wasn't clicked.
        // This is safe to disclose — the user just told us this email/password.
        this.emailNotConfirmed.set(true);
        return;
      }

      // Deliberately generic: never reveal whether the email exists or which
      // credential was wrong.
      toast.error('Email or password was incorrect');
      return;
    }

    // Self-healing: if the account was confirmed but never provisioned (e.g. the
    // confirmation callback was interrupted), create the DB row now.
    await this.authProvisioning.ensureCurrentUserProvisioned();

    this.router.navigate(['/workspaces']);
  }

  async resendConfirmation() {
    const email = this.loginModel().email;
    if (!email || this.isResending()) return;

    this.isResending.set(true);
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    this.isResending.set(false);

    if (error) {
      toast.error('Could not resend the confirmation email. Please try again.');
      return;
    }

    toast.success('Confirmation email sent.');
  }
}

function isEmailNotConfirmed(error: { code?: string; message?: string }) {
  return (
    error.code === 'email_not_confirmed' ||
    /email not confirmed/i.test(error.message ?? '')
  );
}
