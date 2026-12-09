import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { WebService } from '../../web-services/web-service';
import { Auth } from '../../services/auth';
import { getProductPhoto } from '../../data/product-photos';

/** Represents the listing details displayed on the borrowing page. */
interface ItemDetailsData {
  /** Identifier of the item or display listing. */
  id: string;
  /** Human-readable name of the item or user. */
  name: string;
  /** Description of the listed item. */
  description: string;
  /** Category assigned to the listing. */
  category: string;
  /** Reported physical condition of the listed item. */
  condition: string;
  /** Refundable deposit amount associated with the listing. */
  deposit: number;
  /** Whether the listing is currently available to borrow. */
  available: boolean;
  /** Bundled photo URL, or null if no photo is available. */
  imageUrl: string | null;
  /** Fallback icon displayed when a product photo is unavailable. */
  icon: string;
}

/** Displays a selected listing and handles borrowing requests. */
@Component({
  selector: 'app-item-details',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './item-details.html',
  styleUrl: './item-details.css'
})
export class ItemDetails implements OnInit {
  /** Selected listing details, populated after loading the API response. */
  item: ItemDetailsData | undefined;

  /** Indicates whether the selected listing is being fetched. */
  isLoading: boolean = true;
  /** Error feedback displayed to the user. */
  errorMessage: string = '';

  /** User-selected borrowing start date. */
  startDate: string = '';
  /** User-selected planned return date. */
  returnDate: string = '';
  /** Optional message associated with the request or API response. */
  message: string = '';

  /** Indicates whether a borrowing request is being submitted. */
  isSubmitting: boolean = false;
  /** Tracks whether the request was already submitted to prevent duplicate submissions. */
  requestSubmitted: boolean = false;
  /** Error feedback for the borrowing form. */
  requestError: string = '';
  /** Success feedback for the borrowing form. */
  requestSuccess: string = '';

  /** Local date used as the earliest permitted borrowing start date. */
  readonly today: string = this.getToday();

  /** Initialises the component or service with its injected Angular dependencies. */
  constructor(
    /** Active route providing page parameters and configuration. */
    private route: ActivatedRoute,
    /** Angular router used to navigate between pages. */
    private router: Router,
    /** HTTP service used to access the BorrowLoop backend. */
    private webService: WebService,
    /** Authentication service used to manage the current session. */
    private authService: Auth
  ) {}

  /** Reads the item ID from the route and loads its details from the API. */
  ngOnInit(): void {
    const itemId = this.route.snapshot.paramMap.get('id');

    if (!itemId) {
      this.errorMessage = 'No item was selected.';
      this.isLoading = false;
      return;
    }

    this.webService.getItem(itemId).subscribe({
      next: (response: any) => {
        const data = response.data;

        this.item = {
          id: data.item_id,
          name: data.name,
          description: data.description,
          category: this.formatLabel(data.category),
          condition: this.formatLabel(data.condition),
          deposit: data.deposit,
          available: data.availability,
          imageUrl: getProductPhoto(data.name),
          icon: '📦'
        };

        this.isLoading = false;
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.status === 404
          ? 'This item could not be found.'
          : 'Unable to load this item. Please try again.';

        this.isLoading = false;
      }
    });
  }

  /** Clears the failed photo URL so a fallback can be displayed. */
  onImageError(): void {
    if (this.item) {
      this.item.imageUrl = null;
    }
  }

  /** Returns to the browse items page. */
  goBack(): void {
    this.router.navigate(['/items']);
  }

  /** Validates dates, availability and authentication before submitting a loan request. */
  requestBorrow(): void {
    if (
      !this.item ||
      !this.item.available ||
      this.isSubmitting ||
      this.requestSubmitted
    ) {
      return;
    }

    this.requestError = '';
    this.requestSuccess = '';

    if (!this.authService.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }

    if (!this.startDate || !this.returnDate) {
      this.requestError = 'Please select both borrowing dates.';
      return;
    }

    if (this.startDate < this.getToday()) {
      this.requestError = 'The start date cannot be in the past.';
      return;
    }

    if (this.returnDate <= this.startDate) {
      this.requestError =
        'The return date must be after the start date.';
      return;
    }

    if (this.message.trim().length > 1000) {
      this.requestError =
        'Your message must be 1,000 characters or fewer.';
      return;
    }

    this.isSubmitting = true;

    this.webService.createBorrowRequest({
      item_id: this.item.id,
      start_date: this.startDate,
      return_date: this.returnDate,
      message: this.message.trim()
    }).subscribe({
      next: (response: any) => {
        this.isSubmitting = false;

        if (!response.success || !response.data?.request_id) {
          this.requestError =
            'Unexpected response. Check your requests before retrying.';
          return;
        }

        this.requestSubmitted = true;

        const requestId = response.data.request_id;

        if (response.data.status === 'rejected') {
          this.requestError =
            `Request ${requestId} was automatically declined by the lender’s rules.`;
        } else {
          this.requestSuccess =
            `Request ${requestId} sent. Status: ${response.data.status}.`;
        }
      },

      error: (error: HttpErrorResponse) => {
        this.isSubmitting = false;

        if (error.status === 401) {
          this.authService.logout();
          this.router.navigate(['/login']);
          return;
        }

        this.requestError = error.status === 0
          ? 'The request could not be confirmed. Check your requests before retrying.'
          : error.error?.error?.message ||
            'Unable to send your borrowing request. Please try again.';
      }
    });
  }

  /** Formats the current local date as YYYY-MM-DD. */
  private getToday(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  /** Converts underscored or hyphenated labels into title case. */
  private formatLabel(value: string): string {
    return value
      .replace(/[_-]/g, ' ')
      .replace(/\b\w/g, letter => letter.toUpperCase());
  }
}