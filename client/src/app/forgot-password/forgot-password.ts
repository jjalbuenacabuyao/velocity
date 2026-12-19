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
  required,
} from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { toast } from '@spartan-ng/brain/sonner';
import { authErrorMessage, Session } from '@core/auth';

@Component({
  selector: 'vel-forgot-password',
  imports: [
    HlmCardImports,
    HlmFieldImports,
    HlmInputImports,
    HlmButtonImports,
    RouterLink,
    FormField,
  ],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPassword {
  private readonly session = inject(Session);

  readonly requestModel = signal({ email: '' });

  requestForm = form(this.requestModel, (schemaPath) => {
    required(schemaPath.email, {
      message: 'Email is required',
    });
    email(schemaPath.email, {
      message: 'Please enter a valid email address',
    });
    disabled(schemaPath.email, {
      when: () => this.isSubmitting(),
    });
  });

  readonly isSubmitting = signal(false);
  readonly sentTo = signal('');

  async requestLink(event: SubmitEvent) {
    event.preventDefault();

    if (this.requestForm().invalid() || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    const { email } = this.requestModel();

    try {
      await this.session.requestPasswordReset(email);
      this.sentTo.set(email);
    } catch (error) {
      toast.error(
        authErrorMessage(error, 'Could not send the link. Please try again.'),
      );
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
