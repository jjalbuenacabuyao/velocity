import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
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
import { queryParams } from '@signality/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { toast } from '@spartan-ng/brain/sonner';
import { authErrorMessage, Session } from '@core/auth';
import { InvitationMutation } from '@core/mutations';
import { InvitationQuery } from '@core/queries';
import { invitationDestination } from '@_shared/utils';
import { PasswordToggle } from '@_shared/ui-widgets/password-toggle/password-toggle';

@Component({
  selector: 'vel-login',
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
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private router = inject(Router);
  private readonly session = inject(Session);
  private readonly invitationQuery = inject(InvitationQuery);
  private readonly invitationMutation = inject(InvitationMutation);

  private readonly routeQueryParams = queryParams<{
    invitation?: string | string[];
    confirmEmail?: string | string[];
    returnUrl?: string | string[];
  }>();
  readonly invitationToken = computed(() => {
    const value = this.routeQueryParams().invitation;

    return (Array.isArray(value) ? value[0] : value) ?? '';
  });
  private readonly emailChangeToken = computed(() => {
    const value = this.routeQueryParams().confirmEmail;

    return (Array.isArray(value) ? value[0] : value) ?? '';
  });

  private readonly returnUrl = computed(() => {
    const value = this.routeQueryParams().returnUrl;

    return (Array.isArray(value) ? value[0] : value) ?? '';
  });

  private readonly previewQuery = injectQuery(() => ({
    ...this.invitationQuery.preview(this.invitationToken()),
    enabled: this.invitationToken() !== '',
  }));
  readonly preview = this.previewQuery.data;

  readonly needsAccount = computed(() => {
    const preview = this.preview();

    return preview?.status === 'pending' && !preview.hasAccount;
  });

  private readonly acceptMutation = injectMutation(() => ({
    ...this.invitationMutation.accept(),
  }));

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
  protected readonly showPassword = signal(false);

  // Offered, not forced: they may sign in with another address.
  private readonly fillInvitedEmail = effect(() => {
    const preview = this.preview();
    if (!preview) return;

    this.loginModel.update((model) => ({ ...model, email: preview.email }));
  });

  async login(event: SubmitEvent) {
    event.preventDefault();

    if (this.loginForm().invalid() || this.isSubmitting()) return;

    this.isSubmitting.set(true);

    try {
      await this.session.login(this.loginModel());
    } catch (error) {
      this.isSubmitting.set(false);

      toast.error(
        authErrorMessage(error, 'Could not sign you in. Please try again.'),
      );
      return;
    }

    const token = this.invitationToken();
    if (token) {
      await this.acceptInvitation(token);
      return;
    }

    const change = this.emailChangeToken();
    if (change) {
      this.router.navigate(['/confirm-email', change]);
      return;
    }

    this.router.navigateByUrl(this.returnUrl() || '/workspaces');
  }

  private async acceptInvitation(token: string) {
    try {
      const accepted = await this.acceptMutation.mutateAsync(token);
      await this.router.navigate(invitationDestination(accepted));
    } catch {
      await this.router.navigate(['/invitations', token]);
    }
  }
}
