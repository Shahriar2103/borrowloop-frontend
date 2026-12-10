import { CurrencyPipe, DatePipe, TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { Auth } from '../../services/auth';
import {
  BorrowRequestRecord,
  LoanTransaction,
  WebService
} from '../../web-services/web-service';

/** Supported decisions that change a borrowing request status. */
type RequestAction = 'accepted' | 'rejected' | 'cancelled';

/** Stores the request and decision shown in the confirmation dialog. */
interface RequestConfirmation {
  /** Identifier of the borrowing request being confirmed. */
  requestId: string;
  /** Display name of the selected or newly created listing. */
  itemName: string;
  /** Decision selected for the borrowing request. */
  action: RequestAction;
  /** Heading displayed in the request confirmation dialog. */
  title: string;
  /** Explanation of the consequences of the selected request action. */
  message: string;
}

/** Displays outgoing borrow requests and incoming requests for the user’s listings. */
@Component({
  selector: 'app-my-requests',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe, TitleCasePipe],
  template: `
    <main class="requests">
      <a class="back-link" routerLink="/items">← Browse items</a>
      <h1>{{ isIncoming ? 'Incoming Requests' : 'My Requests' }}</h1>

      @if (errorMessage) {
        <p role="alert">{{ errorMessage }}</p>
      }

      @if (notice) {
        <p role="status">{{ notice }}</p>
      }

      @if (loading) {
        <p role="status">Loading requests…</p>
      } @else if (loadFailed) {
        <button type="button" (click)="load(page)">Try again</button>
      } @else if (requests.length === 0) {
        <p>
          {{ isIncoming
            ? 'You haven’t received any requests for your listings yet.'
            : 'You haven’t made any borrow requests yet.' }}
        </p>
      } @else {
        @for (request of requests; track request.request_id) {
          <article>
            <div>
              <p class="reference">{{ request.request_id }}</p>
              <h2>{{ request.item_snapshot?.name || request.item_id }}</h2>
              <p>
                {{ request.start_date | date:'d MMM yyyy' }} –
                {{ request.return_date | date:'d MMM yyyy' }}
              </p>
            </div>

            <div class="actions">
              <span class="status">{{ request.status | titlecase }}</span>

              @if (isIncoming && request.status === 'pending') {
                <button
                  class="primary"
                  type="button"
                  [disabled]="updatingId !== null"
                  (click)="openConfirmation(request, 'accepted', requestDialog)"
                >
                  Accept
                </button>
                <button
                  type="button"
                  [disabled]="updatingId !== null"
                  (click)="openConfirmation(request, 'rejected', requestDialog)"
                >
                  Reject
                </button>
              }

              @if (!isIncoming && canCancel(request)) {
                <button
                  type="button"
                  [disabled]="updatingId !== null"
                  (click)="openConfirmation(request, 'cancelled', requestDialog)"
                >
                  Cancel request
                </button>
              }

              @if (request.status === 'accepted' || request.transaction_id) {
                <button
                  type="button"
                  [disabled]="updatingId !== null || paymentBusy"
                  (click)="openPayment(request, paymentDialog)"
                >
                  {{ request.transaction_id ? 'View deposit' : 'Collection & deposit' }}
                </button>
              }

              @if (updatingId === request.request_id) {
                <span role="status">Updating…</span>
              }
            </div>
          </article>
        }

        @if (totalPages > 1) {
          <nav class="pagination" aria-label="Request pages">
            <button
              type="button"
              [disabled]="page <= 1 || updatingId !== null"
              (click)="load(page - 1)"
            >
              Previous
            </button>
            <span>Page {{ page }} of {{ totalPages }}</span>
            <button
              type="button"
              [disabled]="page >= totalPages || updatingId !== null"
              (click)="load(page + 1)"
            >
              Next
            </button>
          </nav>
        }
      }

      <dialog
        #requestDialog
        aria-labelledby="request-dialog-title"
        aria-describedby="request-dialog-description"
        (close)="confirmation = null"
      >
        <h2 id="request-dialog-title">{{ confirmation?.title }}</h2>

        <div id="request-dialog-description">
          <p class="dialog-item">{{ confirmation?.itemName }}</p>
          <p class="reference">{{ confirmation?.requestId }}</p>
          <p>{{ confirmation?.message }}</p>
        </div>

        <div class="dialog-actions">
          <button type="button" autofocus (click)="requestDialog.close()">
            Go back
          </button>
          <button
            class="primary"
            type="button"
            (click)="confirmAction(requestDialog)"
          >
            Confirm
          </button>
        </div>
      </dialog>
      <dialog #paymentDialog aria-labelledby="payment-title">
        <p class="demo-label">DEMONSTRATION · NO REAL MONEY</p>
        <h2 id="payment-title">Security deposit</h2>
        <p>{{ paymentRequest?.item_snapshot?.name || paymentRequest?.item_id }}</p>
        @if (paymentError) {
          <p role="alert">{{ paymentError }}</p>
        }
        @if (paymentBusy) {
          <p role="status">Updating transaction…</p>
        } @else if (transaction; as loan) {
          <p class="reference">{{ loan.transaction_id }}</p>
          <dl class="deposit-summary">
            <dt>Deposit</dt>
            <dd>{{ loan.payment.deposit.amount | currency:loan.payment.currency }}</dd>
            <dt>Status</dt>
            <dd>{{ loan.payment.deposit.status.replaceAll('_', ' ') | titlecase }}</dd>
            <dt>Late fee</dt>
            <dd>{{ loan.payment.deposit.deductions.late_fee | currency:loan.payment.currency }}</dd>
            <dt>Damage fee</dt>
            <dd>{{ loan.payment.deposit.deductions.damage_fee | currency:loan.payment.currency }}</dd>
            <dt>Total deducted</dt>
            <dd>{{ loan.payment.deposit.deductions.total | currency:loan.payment.currency }}</dd>
            @if (loan.payment.deposit.refunded_amount !== null) {
              <dt>Refund</dt>
              <dd>{{ loan.payment.deposit.refunded_amount | currency:loan.payment.currency }}</dd>
            }
          </dl>
          @for (event of loan.payment.deposit.events; track event.reference.id) {
            <p class="reference">{{ event.type | titlecase }} · {{ event.amount | currency:loan.payment.currency }} · {{ event.reference.id }}</p>
          }
          @if (isIncoming && loan.status === 'active') {
            <label class="payment-field">
              Return condition
              <select #condition>
                @for (grade of ['new', 'like_new', 'good', 'fair', 'poor']; track grade) {
                  <option [value]="grade" [selected]="grade === loan.item_snapshot.condition_at_pickup">{{ grade.replaceAll('_', ' ') | titlecase }}</option>
                }
              </select>
            </label>
            <label class="payment-field">
              Damage assessment
              <select #severity>
                <option value="">Calculate from condition</option>
                <option value="none">None</option>
                <option value="minor">Minor</option>
                <option value="major">Major</option>
              </select>
            </label>
            <button type="button" class="primary" (click)="finishReturn(condition.value, severity.value)">Confirm return & calculate refund</button>
          }
        } @else if (paymentRequest?.transaction_id) {
          <button type="button" (click)="fetchTransaction(paymentRequest!.transaction_id!)">Retry deposit lookup</button>
        } @else if (paymentRequest) {
          <p class="deposit-amount">
            @if (paymentRequest.item_snapshot?.deposit; as deposit) {
              {{ deposit.amount | currency:deposit.currency }}
            } @else {
              Deposit calculated by the backend
            }
          </p>
          <p>Stripe simulation. Confirm only when the item has actually been collected. The API will record the deposit hold and start the loan.</p>
          <button class="primary" type="button" (click)="confirmCollection()">Confirm collection & simulated hold</button>
        }
        <div class="dialog-actions">
          <button type="button" [disabled]="paymentBusy" (click)="paymentDialog.close()">Close</button>
        </div>
      </dialog>
    </main>
  `,
  styles: `
    .requests {
      width: min(900px, calc(100% - 2rem));
      margin: 3rem auto;
    }

    .back-link {
      color: var(--color-bronze, #80664b);
    }

    h1 {
      font: 500 clamp(2.5rem, 6vw, 4.5rem) var(--font-heading, Georgia);
      margin: 1.25rem 0;
    }

    h2 {
      font: 500 1.75rem var(--font-heading, Georgia);
      margin: .25rem 0;
    }

    article {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1.25rem;
      margin-bottom: 1rem;
      background: var(--color-surface, #fcfaf7);
      border: 1px solid var(--color-border, #dcd5cb);
      border-radius: var(--radius-small, 4px);
    }

    .reference {
      color: var(--color-muted, #69645d);
      font-size: .875rem;
    }

    .actions, .pagination, .dialog-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: .75rem;
    }

    .pagination {
      justify-content: center;
      margin-top: 1.5rem;
    }

    .status, button {
      padding: .5rem .75rem;
      border: 1px solid var(--color-border, #dcd5cb);
      border-radius: var(--radius-small, 4px);
    }

    button {
      color: var(--color-charcoal, #242424);
      background: var(--color-surface, #fcfaf7);
      font: inherit;
      cursor: pointer;
    }

    button.primary {
      color: var(--color-white, #fff);
      background: var(--color-charcoal, #242424);
      border-color: var(--color-charcoal, #242424);
    }

    button:not(:disabled):hover {
      color: var(--color-charcoal, #242424);
      background: var(--color-sand, #d8cbb9);
      border-color: var(--color-bronze, #80664b);
    }

    button.primary:not(:disabled):hover {
      color: var(--color-white, #fff);
      background: #70563e;
      border-color: #70563e;
    }

    button:focus-visible {
      outline: 2px solid var(--color-bronze, #80664b);
      outline-offset: 3px;
    }

    button:disabled {
      opacity: .55;
      cursor: default;
    }

    @media (prefers-reduced-motion: no-preference) {
      button {
        transition: background-color 150ms ease, border-color 150ms ease,
          color 150ms ease;
      }
    }

    [role="alert"] {
      color: var(--color-error, #a34343);
    }

    dialog {
      box-sizing: border-box;
      width: min(30rem, calc(100% - 2rem));
      padding: clamp(1.25rem, 5vw, 2rem);
      color: var(--color-charcoal, #242424);
      background: var(--color-surface, #fcfaf7);
      border: 1px solid var(--color-border, #dcd5cb);
      border-radius: var(--radius-small, 4px);
      box-shadow: 0 1rem 3rem rgb(36 36 36 / 18%);
    }

    dialog::backdrop {
      background: rgb(36 36 36 / 48%);
    }

    dialog h2 {
      font-size: clamp(2rem, 5vw, 2.75rem);
    }

    .dialog-item {
      margin-bottom: .25rem;
    }

    .dialog-item + .reference {
      margin-top: 0;
    }

    .demo-label {
      color: var(--color-bronze, #80664b);
      font-size: .75rem;
      letter-spacing: .12em;
    }

    .deposit-summary {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: .65rem 1rem;
      padding: 1rem 0;
      border-top: 1px solid var(--color-border, #dcd5cb);
      border-bottom: 1px solid var(--color-border, #dcd5cb);
    }

    .deposit-summary dd {
      margin: 0;
      text-align: right;
    }

    .deposit-amount {
      font-size: 2rem;
      font-weight: 500;
    }

    .payment-field {
      display: grid;
      gap: .4rem;
      margin-bottom: 1rem;
    }

    .payment-field select {
      padding: .6rem;
      font: inherit;
      color: inherit;
      background: var(--color-surface, #fcfaf7);
      border: 1px solid var(--color-border, #dcd5cb);
    }

    .dialog-actions {
      justify-content: flex-end;
      margin-top: 1.5rem;
    }
  `
})
export class MyRequests implements OnInit {
  /** Authentication service used to check or clear the session. */
  private readonly auth = inject(Auth);
  /** Angular router used to navigate between pages. */
  private readonly router = inject(Router);
  /** Active route providing page parameters and configuration. */
  private readonly route = inject(ActivatedRoute);
  /** HTTP service used to access the BorrowLoop backend. */
  private readonly webService = inject(WebService);

  /** Whether the active route displays lender requests. */
  readonly isIncoming = this.route.snapshot.data['requestRole'] === 'lender';

  /** Borrowing requests returned for the current page and role. */
  requests: BorrowRequestRecord[] = [];
  /** Current one-based page number. */
  page = 1;
  /** Number of available pages, with a minimum of one. */
  totalPages = 1;
  /** Indicates whether the request list is being fetched. */
  loading = false;
  /** Tracks whether the last attempt to fetch requests failed. */
  loadFailed = false;
  /** Identifier of the request being updated, or null when idle. */
  updatingId: string | null = null;
  /** Pending confirmation details, or null when no dialog is active. */
  confirmation: RequestConfirmation | null = null;
  /** Error feedback displayed to the user. */
  errorMessage = '';
  /** Status feedback shown after a successful request update. */
  notice = '';

  /** Request selected in the simulated payment dialog. */
  paymentRequest: BorrowRequestRecord | null = null;
  /** Latest transaction returned by the API. */
  transaction: LoanTransaction | null = null;
  /** Prevents duplicate transactions and overlapping payment operations. */
  paymentBusy = false;
  /** Payment operation error shown inside the dialog. */
  paymentError = '';

  /** Loads the first page when the component opens. */
  ngOnInit(): void {
    this.load(1);
  }

  /**
   * Loads one page of requests for the borrower or lender view.
   * @param page The one-based page number to load.
   * @param notice Optional feedback to display after a request update.
   */
  load(page: number, notice = ''): void {
    if (!this.auth.isLoggedIn()) {
      void this.router.navigate(['/login']);
      return;
    }

    this.page = page;
    this.loading = true;
    this.loadFailed = false;
    this.errorMessage = '';
    this.notice = notice;

    this.webService.getBorrowRequests(
      page,
      this.isIncoming ? 'lender' : 'borrower'
    ).pipe(
      finalize(() => {
        this.loading = false;
      })
    ).subscribe({
      next: response => {
        this.requests = response.data;
        this.totalPages = Math.max(1, response.meta.pages);
      },
      error: (error: unknown) => {
        this.loadFailed = true;
        this.showError(error, 'Unable to load requests. Please try again.');
      }
    });
  }

  /** Checks whether a pending or accepted request can still be cancelled. */
  canCancel(request: BorrowRequestRecord): boolean {
    return !request.transaction_id &&
      (request.status === 'pending' || request.status === 'accepted');
  }

  /** Opens the confirmation dialog when the action is allowed for this view. */
  openConfirmation(
    request: BorrowRequestRecord,
    action: RequestAction,
    dialog: HTMLDialogElement
  ): void {
    const allowed = this.isIncoming
      ? action !== 'cancelled' && request.status === 'pending'
      : action === 'cancelled' && this.canCancel(request);

    if (!allowed || this.updatingId !== null || dialog.open) {
      return;
    }

    const titles: Record<RequestAction, string> = {
      accepted: 'Accept request?',
      rejected: 'Reject request?',
      cancelled: 'Cancel request?'
    };

    const messages: Record<RequestAction, string> = {
      accepted: 'Accepting this request may also decline overlapping pending bookings.',
      rejected: 'The borrower will see this request marked as Rejected.',
      cancelled: request.status === 'accepted'
        ? 'Cancelling an accepted request may affect your trust score.'
        : 'The request will be marked as Cancelled.'
    };

    this.confirmation = {
      requestId: request.request_id,
      itemName: request.item_snapshot?.name || request.item_id,
      action,
      title: titles[action],
      message: messages[action]
    };

    dialog.showModal();
  }

  /** Submits the confirmed action and refreshes the current page on success. */
  confirmAction(dialog: HTMLDialogElement): void {
    const confirmation = this.confirmation;

    if (!confirmation || this.updatingId !== null) {
      return;
    }

    const { requestId, action } = confirmation;
    dialog.close();

    this.updatingId = requestId;
    this.errorMessage = '';
    this.notice = '';

    const update$ = action === 'cancelled'
      ? this.webService.cancelBorrowRequest(requestId)
      : this.webService.decideBorrowRequest(requestId, action);

    update$.pipe(
      finalize(() => {
        this.updatingId = null;
      })
    ).subscribe({
      next: () => {
        this.load(this.page, `Request ${requestId} ${action}.`);
      },
      error: (error: unknown) => {
        this.showError(error, 'Unable to update this request. Please try again.');
      }
    });
  }

  /** Opens the payment dialog and retrieves an existing transaction when available. */
  openPayment(request: BorrowRequestRecord, dialog: HTMLDialogElement): void {
    if (this.paymentBusy || dialog.open) {
      return;
    }
    this.paymentRequest = request;
    this.transaction = null;
    this.paymentError = '';
    dialog.showModal();
    if (request.transaction_id) {
      this.fetchTransaction(request.transaction_id);
    }
  }

  /** Retrieves existing deposit details without starting a new loan. */
  fetchTransaction(transactionId: string): void {
    if (this.paymentBusy) {
      return;
    }
    this.paymentBusy = true;
    this.paymentError = '';
    this.webService.getTransaction(transactionId).pipe(
      finalize(() => { this.paymentBusy = false; })
    ).subscribe({
      next: response => { this.transaction = response.data; },
      error: error => this.showPaymentError(error)
    });
  }

  /** Records actual collection and the backend’s simulated deposit hold. */
  confirmCollection(): void {
    const request = this.paymentRequest;
    if (this.paymentBusy || !request || request.status !== 'accepted' || request.transaction_id || this.transaction) {
      return;
    }
    this.paymentBusy = true;
    this.paymentError = '';
    this.webService.recordCollection(request.request_id).pipe(
      finalize(() => { this.paymentBusy = false; })
    ).subscribe({
      next: response => {
        this.transaction = response.data;
        this.paymentRequest = { ...request, transaction_id: response.data.transaction_id };
        this.load(this.page, 'Collection recorded. Simulated deposit status updated.');
      },
      error: error => {
        this.showPaymentError(error);
        this.paymentRequest = null;
        this.load(this.page);
      }
    });
  }

  /** Submits the lender’s return inspection and displays the backend-calculated refund. */
  finishReturn(condition: string, severity: string): void {
    const loan = this.transaction;
    if (!this.isIncoming || this.paymentBusy || !loan || loan.status !== 'active') {
      return;
    }
    this.paymentBusy = true;
    this.paymentError = '';
    this.webService.recordReturn(loan.transaction_id, condition, severity).pipe(
      finalize(() => { this.paymentBusy = false; })
    ).subscribe({
      next: response => {
        this.transaction = response.data;
        this.load(this.page, 'Return recorded. Simulated deposit refund calculated.');
      },
      error: error => this.showPaymentError(error)
    });
  }

  /** Displays backend payment feedback and redirects on an expired session. */
  private showPaymentError(error: unknown): void {
    this.showError(error, 'Unable to update the transaction. Please check its status before retrying.');
    const detail = error instanceof HttpErrorResponse
      ? error.error?.error?.message || error.error?.message
      : undefined;
    this.paymentError = typeof detail === 'string' ? detail : this.errorMessage;
  }

  /** Redirects unauthenticated users to login and displays other API errors. */
  private showError(error: unknown, fallback: string): void {
    if (
      !this.auth.isLoggedIn() ||
      (error instanceof HttpErrorResponse && error.status === 401)
    ) {
      this.auth.logout();
      void this.router.navigate(['/login']);
      return;
    }

    const message = error instanceof HttpErrorResponse
      ? error.error?.message
      : undefined;

    this.errorMessage = typeof message === 'string' ? message : fallback;
  }
}