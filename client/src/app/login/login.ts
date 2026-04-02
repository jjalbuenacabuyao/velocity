import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { email, form, FormField, maxLength, minLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import supabase from '@core/auth/supabase';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'vel-login',
  imports: [MatInputModule, MatButtonModule, MatFormFieldModule, RouterLink, FormField],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly router = inject(Router);
  private readonly snackbar = inject(MatSnackBar);

  readonly loginModel = signal({
    email: '',
    password: '',
  });

  readonly loginForm = form(this.loginModel, (schemaPath) => {
    required(schemaPath.email, { message: 'Email is required' });
    required(schemaPath.password, { message: 'Password is required' });
    email(schemaPath.email, { message: 'Invalid email format' });
    minLength(schemaPath.password, 8, { message: 'Password must be at least 8 characters' });
    maxLength(schemaPath.password, 100, { message: 'Password is too long' });
  });

  readonly isLoading = signal(false);

  async login(event: SubmitEvent) {
    event.preventDefault();
    this.isLoading.set(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: this.loginModel().email,
      password: this.loginModel().password,
    });

    if (error) {
      this.isLoading.set(false);
      this.snackbar.open('Log in failed, please try again', undefined, {
        horizontalPosition: 'center',
        verticalPosition: 'bottom',
        duration: 5000,
      });
      return;
    }

    this.router.navigate(['/home/scrumsheet']); // TODO: redirect to user dashboard
  }
}
