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
import { AuthProvisioning, supabase } from '@core/auth';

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

    const { error } = await supabase.auth.signInWithPassword({
      email: this.loginModel().email,
      password: this.loginModel().password,
    });

    if (error) {
      this.isSubmitting.set(false);

      // Deliberately generic: never reveal whether the email exists or which
      // credential was wrong.
      toast.error('Email or password was incorrect');
      return;
    }

    // Self-healing: if the account exists in Supabase but was never provisioned
    // in the app DB (e.g. an interrupted signup), create the DB row now.
    await this.authProvisioning.ensureCurrentUserProvisioned();

    this.router.navigate(['/workspaces']);
  }
}
