import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { email, form, FormField, required, validate } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import supabase from '../core/auth/supabase';
import { UserRepo } from '../core/services';
import { injectMutation } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-signup',
  imports: [
    FormField,
    MatFormFieldModule,
    MatButtonModule,
    MatInputModule,
    MatIconModule,
    RouterLink,
  ],
  templateUrl: './signup.html',
  styleUrl: './signup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Signup {
  private readonly router = inject(Router);
  private readonly userRepo = inject(UserRepo);

  readonly signupModel = signal({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    passwordConfirmation: '',
  });

  signupForm = form(this.signupModel, (schemaPath) => {
    required(schemaPath.firstName, { message: 'First name is required' });
    required(schemaPath.lastName, { message: 'Last name is required' });
    required(schemaPath.email, { message: 'Email is required' });
    email(schemaPath.email, { message: 'Email is invalid' });
    required(schemaPath.password, { message: 'Password is required' });
    required(schemaPath.passwordConfirmation, {
      message: 'Password confirmation is required',
    });
    validate(schemaPath.passwordConfirmation, ({ value, valueOf }) => {
      const password = valueOf(schemaPath.password);
      if (value() !== password) {
        return {
          kind: 'passwordMismatch',
          message: 'Passwords do not match',
        };
      }
      return null;
    });
  });

  mutation = injectMutation(() => ({
    mutationFn: () =>
      this.userRepo.createUser(
        this.signupModel().email,
        this.signupModel().firstName,
        this.signupModel().lastName,
      ),
  }));

  async signup(event: SubmitEvent) {
    event.preventDefault();
    const { error } = await supabase.auth.signUp({
      email: this.signupModel().email,
      password: this.signupModel().password,
      options: {
        data: {
          full_name: this.signupModel().firstName + ' ' + this.signupModel().lastName,
        },
      },
    });

    if (error) return;

    this.mutation.mutate()
    if (this.mutation.error()) return;

    this.router.navigate(['/login']);
  }
}
