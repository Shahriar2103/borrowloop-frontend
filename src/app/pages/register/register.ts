import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { Auth } from '../../services/auth';

/** Validates account details and submits registration. */
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class Register {
  /** Authentication service used to manage the current session. */
  private readonly authService = inject(Auth);
  /** Angular router used to navigate between pages. */
  private readonly router = inject(Router);

  /** Full name entered when creating an account. */
  fullName: string = '';
  /** Email address used for authentication or account creation. */
  email: string = '';
  /** Password entered by the user for authentication. */
  password: string = '';
  /** Repeated password used to verify the registration password. */
  confirmPassword: string = '';

  /** Controls whether the password field is visible. */
  showPassword: boolean = false;
  /** Controls visibility of the repeated password field. */
  showConfirmPassword: boolean = false;
  /** Indicates whether a request to the backend is in progress. */
  isLoading: boolean = false;
  /** Indicates successful registration and prevents repeated submission. */
  accountCreated: boolean = false;

  /** Error feedback displayed to the user. */
  errorMessage: string = '';
  /** Success feedback displayed to the user. */
  successMessage: string = '';

  /** Toggles visibility of the password field. */
  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  /** Toggles visibility of the password confirmation field. */
  toggleConfirmPassword(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  /** Validates the registration form, creates the account and navigates according to session status. */
  register(): void {
    if (this.isLoading || this.accountCreated) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';

    const name = this.fullName.trim();
    const email = this.email.trim().toLowerCase();

    if (!name || !email || !this.password || !this.confirmPassword) {
      this.errorMessage = 'Please complete all fields.';
      return;
    }

    if (name.length < 2 || name.length > 80) {
      this.errorMessage = 'Your name must contain 2 to 80 characters.';
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.errorMessage = 'Please enter a valid email address.';
      return;
    }

    if (
      this.password.length < 8 ||
      !/[A-Za-z]/.test(this.password) ||
      !/\d/.test(this.password)
    ) {
      this.errorMessage =
        'Use at least 8 characters, including a letter and a number.';
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }

    this.isLoading = true;

    this.authService.register({
      name,
      email,
      password: this.password
    }).subscribe({
      next: (response) => {
        this.isLoading = false;

        if (!response.success || !response.data?.user) {
          this.errorMessage =
            'Unexpected response. Try signing in before registering again.';
          return;
        }

        this.accountCreated = true;
        this.password = '';
        this.confirmPassword = '';

        if (this.authService.isLoggedIn()) {
          this.router.navigate(['/items']);
        } else {
          this.router.navigate(['/login']);
        }
      },

      error: (error: HttpErrorResponse) => {
        this.isLoading = false;

        if (error.status === 409) {
          this.errorMessage =
            'An account with this email already exists. Please sign in.';
        } else if (error.status === 0) {
          this.errorMessage =
            'Unable to confirm registration. Check your connection and try signing in before registering again.';
        } else {
          this.errorMessage =
            error.error?.error?.message ||
            'Unable to create your account. Please try again.';
        }
      }
    });
  }

  /** Navigates to the login page. */
  goToLogin(): void {
    this.router.navigate(['/login']);
  }
}