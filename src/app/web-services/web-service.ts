import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { throwError } from 'rxjs';

import { Auth } from '../services/auth';

/** Listing details accepted by the create-item endpoint. */
export interface CreateItemData {
  /** Human-readable name of the item or user. */
  name: string;
  /** Description of the listed item. */
  description: string;
  /** Category assigned to the listing. */
  category: string;
  /** Reported physical condition of the listed item. */
  condition: string;
  /** Refundable deposit amount associated with the listing. */
  deposit?: number;
}

/** Response confirming creation of a listing. */
interface CreateItemResponse {
  /** Indicates whether the backend operation succeeded. */
  success: boolean;
  /** Payload returned by the backend for a successful operation. */
  data: {
    item_id: string;
    name: string;
  };
  /** Optional feedback message returned after listing creation. */
  message?: string;
}

/** Item and date details submitted when requesting a loan. */
export interface BorrowRequestData {
  /** Backend identifier of the item. */
  item_id: string;
  /** Requested borrowing start date in ISO date format. */
  start_date: string;
  /** Requested return date in ISO date format. */
  return_date: string;
  /** Optional message from the borrower to the lender. */
  message?: string;
}

/** Borrowing request as returned by the backend. */
export interface BorrowRequestRecord {
  /** Backend identifier of the borrowing request. */
  request_id: string;
  /** Backend identifier of the item. */
  item_id: string;
  /** Requested borrowing start date in ISO date format. */
  start_date: string;
  /** Requested return date in ISO date format. */
  return_date: string;
  /** Current lifecycle status supplied by the backend. */
  status: string;
  /** Identifier of the associated transaction, if one has been created. */
  transaction_id?: string | null;
  /** Stored item details associated with the request. */
  item_snapshot?: {
    name?: string;
    deposit?: { amount: number; currency: string };
  };
}

/** Paginated borrowing requests returned by the API. */
interface BorrowRequestsResponse {
  /** Indicates whether the backend operation succeeded. */
  success: boolean;
  /** Payload returned by the backend for a successful operation. */
  data: BorrowRequestRecord[];
  /** Pagination metadata returned by the backend. */
  meta: {
    pages: number;
  };
}

/** Response containing a request after its status changes. */
interface BorrowRequestUpdateResponse {
  /** Indicates whether the backend operation succeeded. */
  success: boolean;
  /** Payload returned by the backend for a successful operation. */
  data: BorrowRequestRecord;
  /** Optional feedback message returned after the request update. */
  message?: string;
}

/** Transaction and simulated security deposit returned by the Flask API. */
export interface LoanTransaction {
  /** Unique transaction identifier. */
  transaction_id: string;
  /** Current loan status. */
  status: string;
  /** Item condition recorded at collection. */
  item_snapshot: { condition_at_pickup: string };
  /** Deposit ledger and deductions calculated by the backend. */
  payment: {
    currency: string;
    deposit: {
      amount: number;
      status: string;
      refunded_amount: number | null;
      deductions: { late_fee: number; damage_fee: number; total: number };
      events: { type: string; amount: number; reference: { provider: string; id: string } }[];
    };
  };
}

/** Response containing a single loan transaction. */
interface LoanTransactionResponse {
  /** Whether the API operation succeeded. */
  success: boolean;
  /** Transaction returned by the API. */
  data: LoanTransaction;
}

/** Provides HTTP access to the BorrowLoop catalogue and borrowing API. */
@Injectable({
  providedIn: 'root'
})
export class WebService {
  /** Maximum number of listings or requests requested per page. */
  pageSize: number = 12;

  /** Base URL for the local Flask API endpoints. */
  private readonly apiUrl = 'http://127.0.0.1:5000/api';

  /** Initialises the component or service with its injected Angular dependencies. */
  constructor(
    /** Angular HTTP client for contacting the API. */
    private http: HttpClient,
    /** Authentication service used to manage the current session. */
    private authService: Auth
  ) {}

  /** Fetches a page of catalogue listings from the search endpoint. */
  getItems(page: number) {
    return this.http.get<any>(`${this.apiUrl}/items/search`, {
      params: {
        page: page.toString(),
        per_page: this.pageSize.toString()
      }
    });
  }

  /** Requests the backend health and database status. */
  getHealth() {
    return this.http.get<any>(`${this.apiUrl}/health`);
  }

  /** Fetches the details of the listing identified by itemId. */
  getItem(itemId: string) {
    return this.http.get<any>(
      `${this.apiUrl}/items/${encodeURIComponent(itemId)}`
    );
  }

  /** Posts a new listing using the authenticated user token. */
  createItem(data: CreateItemData) {
    const token = this.authService.getToken();

    if (!token) {
      return throwError(
        () => new Error('Please log in to list an item.')
      );
    }

    return this.http.post<CreateItemResponse>(
      `${this.apiUrl}/items`,
      data,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
  }

  /** Submits a borrowing request with the authenticated user token. */
  createBorrowRequest(data: BorrowRequestData) {
    const token = this.authService.getToken();

    if (!token) {
      return throwError(
        () => new Error('Please log in before requesting an item.')
      );
    }

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });

    return this.http.post<any>(
      `${this.apiUrl}/borrow-requests`,
      data,
      { headers }
    );
  }

  /** Retrieves a page of requests for the selected borrower or lender role. */
  getBorrowRequests(page: number, role: 'borrower' | 'lender' = 'borrower') {
    const token = this.authService.getToken();

    if (!token) {
      return throwError(
        () => new Error('Please log in to view your requests.')
      );
    }

    return this.http.get<BorrowRequestsResponse>(
      `${this.apiUrl}/borrow-requests`,
      {
        headers: { Authorization: `Bearer ${token}` },
        params: {
          role,
          page: page.toString(),
          per_page: this.pageSize.toString()
        }
      }
    );
  }

  /** Cancels the identified request through the authenticated API. */
  cancelBorrowRequest(requestId: string) {
    const token = this.authService.getToken();

    if (!token) {
      return throwError(
        () => new Error('Please log in to cancel this request.')
      );
    }

    return this.http.delete<BorrowRequestUpdateResponse>(
      `${this.apiUrl}/borrow-requests/${encodeURIComponent(requestId)}`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
  }

  /** Updates the identified request to accepted or rejected as a lender. */
  decideBorrowRequest(requestId: string, status: 'accepted' | 'rejected') {
    const token = this.authService.getToken();

    if (!token) {
      return throwError(
        () => new Error('Please log in to respond to this request.')
      );
    }

    return this.http.put<BorrowRequestUpdateResponse>(
      `${this.apiUrl}/borrow-requests/${encodeURIComponent(requestId)}`,
      { status },
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
  }

  /** Records collection and creates the simulated deposit ledger. */
  recordCollection(requestId: string) {
    const token = this.authService.getToken();
    if (!token) {
      return throwError(() => new Error('Please log in to record collection.'));
    }

    return this.http.post<LoanTransactionResponse>(
      `${this.apiUrl}/transactions`,
      { request_id: requestId },
      { headers: { Authorization: `Bearer ${token}` } }
    );
  }

  /** Retrieves the authoritative transaction and deposit status. */
  getTransaction(transactionId: string) {
    const token = this.authService.getToken();
    if (!token) {
      return throwError(() => new Error('Please log in to view this transaction.'));
    }

    return this.http.get<LoanTransactionResponse>(
      `${this.apiUrl}/transactions/${encodeURIComponent(transactionId)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
  }

  /** Records the lender’s return inspection and calculates the simulated refund. */
  recordReturn(transactionId: string, condition: string, severity: string) {
    const token = this.authService.getToken();
    if (!token) {
      return throwError(() => new Error('Please log in to record the return.'));
    }

    return this.http.put<LoanTransactionResponse>(
      `${this.apiUrl}/transactions/${encodeURIComponent(transactionId)}`,
      { return_condition: condition, ...(severity ? { damage_severity: severity } : {}) },
      { headers: { Authorization: `Bearer ${token}` } }
    );
  }
}