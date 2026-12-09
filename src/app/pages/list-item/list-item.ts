import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { Auth } from '../../services/auth';
import { WebService } from '../../web-services/web-service';

/** Validates and publishes a new listing for an authenticated lender. */
@Component({
  selector: 'app-list-item',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="listing-page">
      <a routerLink="/items" class="back-link">← Browse items</a>
      <h1>Start lending</h1>

      @if (itemId) {
        <section class="panel">
          <h2>Your item is listed</h2>
          <p role="status">{{ itemName }} · {{ itemId }}</p>
          <a class="button" [routerLink]="['/items', itemId]">View your listing</a>
        </section>
      } @else if (!auth.isLoggedIn()) {
        <section class="panel">
          <p>Log in to list an item for your community.</p>
          <a class="button" routerLink="/login">Log in</a>
          <a class="signup-link" routerLink="/register">Create an account</a>
        </section>
      } @else {
        <form class="panel" [formGroup]="form" (ngSubmit)="submit()">
          <fieldset [disabled]="saving">
            <legend>Listing details</legend>

            <label for="listing-name">Item name</label>
            <input
              id="listing-name"
              formControlName="name"
              minlength="2"
              maxlength="120"
              required
            >

            <label for="listing-description">Description</label>
            <textarea
              id="listing-description"
              formControlName="description"
              rows="4"
              minlength="10"
              maxlength="2000"
              required
            ></textarea>

            <div class="form-row">
              <div>
                <label for="listing-category">Category</label>
                <select id="listing-category" formControlName="category" required>
                  <option value="">Choose a category</option>
                  @for (category of categories; track category.value) {
                    <option [value]="category.value">{{ category.label }}</option>
                  }
                </select>
              </div>

              <div>
                <label for="listing-condition">Condition</label>
                <select id="listing-condition" formControlName="condition" required>
                  <option value="">Choose a condition</option>
                  <option value="new">New</option>
                  <option value="like_new">Like new</option>
                  <option value="good">Good</option>
                  <option value="fair">Fair</option>
                  <option value="poor">Poor</option>
                </select>
              </div>
            </div>

            <label for="listing-deposit">Security deposit (£)</label>
            <input
              id="listing-deposit"
              type="number"
              formControlName="deposit"
              min="0"
              max="5000"
              step="0.01"
            >

            @if (errorMessage) {
              <p class="error" role="alert">{{ errorMessage }}</p>
            }

            <button class="button" type="submit">
              {{ saving ? 'Publishing…' : 'Publish listing' }}
            </button>
          </fieldset>
        </form>
      }
    </main>
  `,
  styles: `
    .listing-page {
      width: min(44rem, calc(100% - 2rem));
      margin: 3rem auto;
    }

    .back-link, .signup-link {
      color: var(--color-bronze, #80664b);
    }

    h1 {
      margin: 1rem 0 1.5rem;
      font: 500 clamp(2.75rem, 7vw, 4.5rem) var(--font-heading, Georgia);
    }

    h2 {
      margin-top: 0;
      font: 500 2rem var(--font-heading, Georgia);
    }

    .panel {
      padding: clamp(1rem, 4vw, 2rem);
      background: var(--color-surface, #fcfaf7);
      border: 1px solid var(--color-border, #dcd5cb);
      border-radius: var(--radius-small, 4px);
    }

    fieldset {
      min-width: 0;
      padding: 0;
      margin: 0;
      border: 0;
    }

    legend {
      padding: 0;
      font: 500 1.75rem var(--font-heading, Georgia);
    }

    label {
      display: block;
      margin: 1rem 0 .375rem;
    }

    input, textarea, select {
      box-sizing: border-box;
      width: 100%;
      padding: .75rem;
      border: 1px solid var(--color-border, #dcd5cb);
      border-radius: var(--radius-small, 4px);
      color: var(--color-charcoal, #242424);
      background: var(--color-background, #f5f2ed);
      font: inherit;
    }

    .form-row {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }

    .button {
      display: inline-block;
      margin-top: 1rem;
      padding: .75rem 1.25rem;
      border: 0;
      border-radius: var(--radius-small, 4px);
      color: #fff;
      background: var(--color-charcoal, #242424);
      font: inherit;
      text-decoration: none;
      cursor: pointer;
    }

    .button:not(:disabled):hover {
      background: #70563e;
    }

    .button:disabled {
      opacity: .65;
      cursor: default;
    }

    :focus-visible {
      outline: 2px solid var(--color-bronze, #80664b);
      outline-offset: 2px;
    }

    .signup-link {
      margin-left: 1rem;
    }

    .error {
      color: var(--color-error, #a34343);
    }

    @media (max-width: 520px) {
      .form-row {
        grid-template-columns: 1fr;
        gap: 0;
      }
    }
  `
})
export class ListItem {
  /** Authentication service used to check or clear the session. */
  protected readonly auth = inject(Auth);
  /** HTTP service used to access the BorrowLoop backend. */
  private readonly webService = inject(WebService);
  /** Angular form builder used to configure validated listing fields. */
  private readonly formBuilder = inject(FormBuilder);

  /** Supported item categories submitted as backend category codes. */
  readonly categories = [
    { value: 'baby_kids', label: 'Baby & Kids' },
    { value: 'books', label: 'Books' },
    { value: 'electronics', label: 'Electronics' },
    { value: 'gaming', label: 'Gaming' },
    { value: 'garden', label: 'Garden' },
    { value: 'kitchen', label: 'Kitchen' },
    { value: 'music', label: 'Music' },
    { value: 'party_events', label: 'Party & Events' },
    { value: 'sports_outdoor', label: 'Sports & Outdoor' },
    { value: 'tools', label: 'Tools & DIY' }
  ];

  /** Reactive listing form with required field, length and deposit validation. */
  readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(2000)]],
    category: ['', Validators.required],
    condition: ['', Validators.required],
    deposit: this.formBuilder.control<number | null>(
      0,
      [Validators.min(0), Validators.max(5000)]
    )
  });

  /** Indicates that a new listing is being submitted. */
  saving = false;
  /** Error feedback displayed to the user. */
  errorMessage = '';
  /** Identifier returned for the newly created listing. */
  itemId = '';
  /** Display name of the selected or newly created listing. */
  itemName = '';

  /** Validates the listing form and submits it to the authenticated API. */
  submit(): void {
    if (this.saving || this.itemId) {
      return;
    }

    this.errorMessage = '';

    const formValue = this.form.getRawValue();
    const name = formValue.name.trim();
    const description = formValue.description.trim();

    if (this.form.invalid || name.length < 2 || description.length < 10) {
      this.errorMessage =
        'Enter an item name and a description of at least 10 characters, choose a category and condition, and keep the deposit between £0 and £5,000.';
      return;
    }

    this.saving = true;

    this.webService.createItem({
      name,
      description,
      category: formValue.category,
      condition: formValue.condition,
      deposit: formValue.deposit ?? 0
    }).pipe(
      finalize(() => {
        this.saving = false;
      })
    ).subscribe({
      next: response => {
        this.itemId = response.data.item_id;
        this.itemName = response.data.name;
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.auth.logout();
          return;
        }

        const message = error instanceof HttpErrorResponse
          ? error.error?.message
          : undefined;

        this.errorMessage = typeof message === 'string'
          ? message
          : 'Unable to publish your listing. Please try again.';
      }
    });
  }
}