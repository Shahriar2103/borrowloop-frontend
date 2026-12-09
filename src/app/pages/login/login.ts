import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { Auth } from '../../services/auth';

/** Validates sign-in credentials and opens an authenticated session. */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  /** Authentication service used to manage the current session. */
  private readonly authService = inject(Auth);
  /** Angular router used to navigate between pages. */
  private readonly router = inject(Router);

  /** Email address used for authentication or account creation. */
  email: string = '';
  /** Password entered by the user for authentication. */
  password: string = '';

  /** Controls whether the password field is visible. */
  showPassword: boolean = false;
  /** Indicates whether a request to the backend is in progress. */
  isLoading: boolean = false;

  /** Error feedback displayed to the user. */
  errorMessage: string = '';
  /** Success feedback displayed to the user. */
  successMessage: string = '';

  /** Toggles visibility of the password field. */
  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  /** Validates the sign-in form, authenticates the user and navigates to the catalogue on success. */
  login(): void {
    if (this.isLoading) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';

    const email = this.email.trim().toLowerCase();

    if (!email || !this.password) {
      this.errorMessage = 'Please enter your email and password.';
      return;
    }

    if (!this.isValidEmail(email)) {
      this.errorMessage = 'Please enter a valid email address.';
      return;
    }

    this.isLoading = true;

    this.authService.login({
      email,
      password: this.password
    }).subscribe({
      next: (response) => {
        this.isLoading = false;

        if (
          response.success &&
          response.data?.user &&
          this.authService.isLoggedIn()
        ) {
          this.password = '';
          this.router.navigate(['/items']);
        } else {
          this.errorMessage = 'Login failed. Please try again.';
        }
      },

      error: (error: HttpErrorResponse) => {
        this.isLoading = false;

        if (error.status === 401) {
          this.errorMessage =
            'Incorrect email or password. Please try again.';
        } else if (error.status === 403) {
          this.errorMessage =
            'This account cannot sign in. Please contact support.';
        } else if (error.status === 0) {
          this.errorMessage =
            'Cannot connect to BorrowLoop. Check that the backend is running.';
        } else {
          this.errorMessage =
            'Unable to sign in right now. Please try again.';
        }
      }
    });
  }

  /** Checks the email address against the supported format. */
  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  /** Navigates to the account registration page. */
  goToRegister(): void {
    this.router.navigate(['/register']);
  }
}