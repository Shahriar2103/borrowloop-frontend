import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { Auth, AuthUser } from './services/auth';

/** Root component coordinating shared navigation and the current user session. */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  /** Reactive application title. */
  protected readonly title = signal('borrowloop-frontend');

  /** Authentication service used to manage the current session. */
  private readonly authService = inject(Auth);
  /** Angular router used to navigate between pages. */
  private readonly router = inject(Router);

  /** Returns the currently authenticated user, if available. */
  get currentUser(): AuthUser | null {
    return this.authService.getUser();
  }

  /** Determines whether shared navigation is displayed for the active route. */
  get showNavigation(): boolean {
    const path = this.router.url.split('?')[0].split('#')[0];

    return path !== '/login' && path !== '/register';
  }

  /** Clears the session and navigates to the login page. */
  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}