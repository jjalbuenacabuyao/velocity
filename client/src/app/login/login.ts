import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { email, form, FormField, maxLength, minLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import supabase from '@core/auth/supabase';

@Component({
  selector: 'vel-login',
  imports: [MatInputModule, MatButtonModule, MatFormFieldModule, RouterLink, FormField],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly router = inject(Router);
  readonly loginModel = signal({
    email: '',
    password: '',
  });

  loginForm = form(this.loginModel, (schemaPath) => {
    required(schemaPath.email, { message: 'Email is required' });
    required(schemaPath.password, { message: 'Password is required' });
    email(schemaPath.email, { message: 'Invalid email format' });
    minLength(schemaPath.password, 8, { message: 'Password must be at least 8 characters' });
    maxLength(schemaPath.password, 100, { message: 'Password is too long' });
  });

  async login(event: SubmitEvent) {
    event.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({
      email: this.loginModel().email,
      password: this.loginModel().password,
    });

    if (error) {
      return;
    }

    this.router.navigate(['/home/scrumsheet']); // TODO: redirect to user dashboard
  }
}
