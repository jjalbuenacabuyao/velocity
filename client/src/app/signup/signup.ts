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
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { queryParams } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { whitespace } from '@_shared/validators';
import { toast } from '@spartan-ng/brain/sonner';
import { authErrorMessage, Session } from '@core/auth';
import { InvitationQuery } from '@core/queries';
import { invitationDestination } from '@_shared/utils';
import { PasswordToggle } from '@_shared/ui-widgets/password-toggle/password-toggle';

@Component({
  selector: 'vel-signup',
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
  templateUrl: './signup.html',
  styleUrl: './signup.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Signup {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly invitationQuery = inject(InvitationQuery);

  private readonly routeQueryParams = queryParams<{
    invitation?: string | string[];
  }>();
  readonly invitationToken = computed(() => {
    const value = this.routeQueryParams().invitation;

    return (Array.isArray(value) ? value[0] : value) ?? '';
  });

  private readonly previewQuery = injectQuery(() => ({
    ...this.invitationQuery.preview(this.invitationToken()),
    enabled: this.invitationToken() !== '',
  }));
  readonly preview = this.previewQuery.data;

  readonly invitationState = computed<
    'none' | 'loading' | 'usable' | 'hasAccount' | 'invalid'
  >(() => {
    if (this.invitationToken() === '') return 'none';
    if (this.previewQuery.isError()) return 'invalid';

    const preview = this.preview();
    if (!preview) return 'loading';
    if (preview.status !== 'pending') return 'invalid';

    return preview.hasAccount ? 'hasAccount' : 'usable';
  });

  readonly description = computed(() => {
    const preview = this.preview();

    return this.invitationState() === 'usable' && preview
      ? `Create your account to join ${preview.workspaceName}`
      : 'Enter your information below to create your account';
  });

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
    // An invitation was sent to one address, so the account has to use it.
    disabled(schemaPath.email, {
      when: () => this.isSubmitting() || this.invitationToken() !== '',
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
  protected readonly showPassword = signal(false);
  protected readonly showConfirmPassword = signal(false);

  private readonly fillInvitedEmail = effect(() => {
    const preview = this.preview();
    if (!preview) return;

    this.registrationModel.update((model) => ({
      ...model,
      email: preview.email,
    }));
  });

  async signup(event: SubmitEvent) {
    event.preventDefault();

    if (this.registrationForm().invalid() || this.isSubmitting()) return;

    this.isSubmitting.set(true);

    const { confirmPassword, ...account } = this.registrationModel();
    const token = this.invitationToken();
    const preview = this.preview();
    // Registering drops every cached query, the invitation's among them.
    const destination = preview
      ? invitationDestination(preview)
      : ['/workspaces'];

    try {
      await this.session.register({
        ...account,
        password_confirmation: confirmPassword,
        ...(token && { invitation: token }),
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

    this.router.navigate(destination);
  }
}
