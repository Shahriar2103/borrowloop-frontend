import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

/** Credentials sent to the authentication login endpoint. */
export interface LoginRequest {
  /** Email address used for authentication or account creation. */
  email: string;
  /** Password entered by the user for authentication. */
  password: string;
}

/** Account details sent to the registration endpoint. */
export interface RegisterRequest {
  /** Name supplied when creating the account. */
  name: string;
  /** Email address used for authentication or account creation. */
  email: string;
  /** Password entered by the user for authentication. */
  password: string;
}

/** User identity and role returned by the authentication API. */
export interface AuthUser {
  /** Backend identifier of the authenticated account. */
  user_id: string;
  /** Display name of the authenticated user. */
  name: string;
  /** Email address used for authentication or account creation. */
  email: string;
  /** Role assigned to the authenticated user. */
  role: string;
}

/** Authentication response containing the user and optional session details. */
export interface AuthResponse {
  /** Indicates whether the backend operation succeeded. */
  success: boolean;
  /** Optional feedback message returned by the authentication API. */
  message?: string;
  /** Payload returned by the backend for a successful operation. */
  data?: {
    user: AuthUser;
    access_token: string;
    token_type: string;
    expires_in: number;
  };
}

/** Manages authentication API calls and browser session storage. */
@Injectable({
  providedIn: 'root'
})
export class Auth {
  /** Angular HTTP client for contacting the API. */
  private readonly http = inject(HttpClient);

  /** Base URL for the local Flask API endpoints. */
  private readonly apiUrl = 'http://127.0.0.1:5000/api/auth';

  /** Session storage key for the access token. */
  private readonly tokenKey = 'borrowloop_token';
  /** Session storage key for the authenticated user. */
  private readonly userKey = 'borrowloop_user';
  /** Session storage key for the token expiration timestamp. */
  private readonly expiryKey = 'borrowloop_token_expiry';

  /** Submits login credentials and handles the authentication response. */
  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(
      `${this.apiUrl}/login`,
      credentials
    ).pipe(
      tap(response => {
        if (response.success && response.data?.access_token) {
          this.saveSession(response.data);
        }
      })
    );
  }

  /** Submits registration details and handles the account creation response. */
  register(details: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(
      `${this.apiUrl}/register`,
      details
    ).pipe(
      tap(response => {
        if (response.success && response.data?.access_token) {
          this.saveSession(response.data);
        }
      })
    );
  }

  /** Stores the access token, user and calculated expiration time in browser session storage. */
  private saveSession(
    data: NonNullable<AuthResponse['data']>
  ): void {
    if (typeof window === 'undefined') {
      return;
    }

    const expiresAt = Date.now() + data.expires_in * 1000;

    sessionStorage.setItem(this.tokenKey, data.access_token);
    sessionStorage.setItem(this.userKey, JSON.stringify(data.user));
    sessionStorage.setItem(this.expiryKey, expiresAt.toString());
  }

  /** Returns a valid unexpired token or clears the expired session. */
  getToken(): string | null {
    if (typeof window === 'undefined') {
      return null;
    }

    const token = sessionStorage.getItem(this.tokenKey);
    const expiresAt = Number(
      sessionStorage.getItem(this.expiryKey)
    );

    if (
      !token ||
      !Number.isFinite(expiresAt) ||
      Date.now() >= expiresAt
    ) {
      this.logout();
      return null;
    }

    return token;
  }

  /** Reads and validates the stored user when a valid session exists. */
  getUser(): AuthUser | null {
    if (!this.getToken()) {
      return null;
    }

    const storedUser = sessionStorage.getItem(this.userKey);

    if (!storedUser) {
      this.logout();
      return null;
    }

    try {
      const user = JSON.parse(storedUser);

      if (
        !user ||
        typeof user.user_id !== 'string' ||
        typeof user.name !== 'string' ||
        typeof user.email !== 'string' ||
        typeof user.role !== 'string'
      ) {
        this.logout();
        return null;
      }

      return user;
    } catch {
      this.logout();
      return null;
    }
  }

  /** Checks whether the browser has a valid access token. */
  isLoggedIn(): boolean {
    return this.getToken() !== null;
  }

  /** Clears the current session and signs the user out. */
  logout(): void {
    if (typeof window === 'undefined') {
      return;
    }

    sessionStorage.removeItem(this.tokenKey);
    sessionStorage.removeItem(this.userKey);
    sessionStorage.removeItem(this.expiryKey);
  }
}