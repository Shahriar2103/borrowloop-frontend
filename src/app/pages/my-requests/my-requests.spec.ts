import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { Auth } from '../../services/auth';
import {
  BorrowRequestRecord,
  LoanTransaction,
  WebService
} from '../../web-services/web-service';
import { MyRequests } from './my-requests';

describe('MyRequests', () => {
  let fixture: ComponentFixture<MyRequests>;
  let service: jasmine.SpyObj<WebService>;

  const request: BorrowRequestRecord = {
    request_id: 'REQ-00001',
    item_id: 'ITM-00011',
    item_snapshot: { name: 'Pop-Up Gazebo' },
    start_date: '2027-01-10',
    return_date: '2027-01-12',
    status: 'pending',
    transaction_id: null
  };

  async function render(role: 'borrower' | 'lender', record = request): Promise<void> {
    service = jasmine.createSpyObj<WebService>('WebService', [
      'getBorrowRequests',
      'cancelBorrowRequest',
      'decideBorrowRequest',
      'recordCollection',
      'getTransaction',
      'recordReturn'
    ]);

    service.getBorrowRequests.and.returnValue(of({
      success: true,
      data: [record],
      meta: { pages: 1 }
    }));

    await TestBed.configureTestingModule({
      imports: [MyRequests],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: { isLoggedIn: () => true } },
        { provide: WebService, useValue: service },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { data: { requestRole: role } } }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(MyRequests);
    fixture.detectChanges();
  }

  function clickButton(label: string): void {
    const page: HTMLElement = fixture.nativeElement;
    const button = Array.from(page.querySelectorAll('button')).find(
      candidate => candidate.textContent?.trim() === label
    );

    if (!button) {
      throw new Error(`Could not find the "${label}" button.`);
    }

    button.click();
    fixture.detectChanges();
  }

  it('lets the borrower dismiss cancellation without updating the request', async () => {
    await render('borrower');

    expect(service.getBorrowRequests).toHaveBeenCalledWith(1, 'borrower');

    clickButton('Cancel request');

    const dialog: HTMLDialogElement =
      fixture.nativeElement.querySelector('dialog');

    expect(dialog.open).toBeTrue();
    expect(dialog.textContent).toContain(request.request_id);

    clickButton('Go back');

    expect(dialog.open).toBeFalse();
    expect(service.cancelBorrowRequest).not.toHaveBeenCalled();
  });

  it('cancels a borrower request after confirmation', async () => {
    await render('borrower');

    service.cancelBorrowRequest.and.returnValue(of({
      success: true,
      data: { ...request, status: 'cancelled' }
    }));

    clickButton('Cancel request');
    expect(service.cancelBorrowRequest).not.toHaveBeenCalled();

    clickButton('Confirm');

    expect(service.cancelBorrowRequest).toHaveBeenCalledOnceWith(
      request.request_id
    );
  });

  for (const decision of [
    { button: 'Accept', status: 'accepted' },
    { button: 'Reject', status: 'rejected' }
  ] as const) {
    it(`lets the lender ${decision.button.toLowerCase()} after confirmation`, async () => {
      await render('lender');

      service.decideBorrowRequest.and.returnValue(of({
        success: true,
        data: { ...request, status: decision.status }
      }));

      expect(service.getBorrowRequests).toHaveBeenCalledWith(1, 'lender');

      clickButton(decision.button);
      expect(service.decideBorrowRequest).not.toHaveBeenCalled();

      clickButton('Confirm');

      expect(service.decideBorrowRequest).toHaveBeenCalledOnceWith(
        request.request_id,
        decision.status
      );
      expect(service.getBorrowRequests).toHaveBeenCalledTimes(2);
    });
  }

  const loan: LoanTransaction = {
    transaction_id: 'TXN-00001',
    status: 'active',
    item_snapshot: { condition_at_pickup: 'good' },
    payment: {
      currency: 'GBP',
      deposit: {
        amount: 25,
        status: 'held',
        refunded_amount: null,
        deductions: { late_fee: 0, damage_fee: 0, total: 0 },
        events: []
      }
    }
  };

  it('records a simulated deposit only after collection is confirmed', async () => {
    await render('borrower', { ...request, status: 'accepted' });
    service.recordCollection.and.returnValue(of({ success: true, data: loan }));

    clickButton('Collection & deposit');
    expect(service.recordCollection).not.toHaveBeenCalled();

    clickButton('Confirm collection & simulated hold');
    expect(service.recordCollection).toHaveBeenCalledOnceWith(request.request_id);
    expect(fixture.componentInstance.transaction?.payment.deposit.status).toBe('held');
  });

  it('lets the lender record a return and display the calculated refund', async () => {
    await render('lender', { ...request, status: 'accepted', transaction_id: loan.transaction_id });
    service.getTransaction.and.returnValue(of({ success: true, data: loan }));
    service.recordReturn.and.returnValue(of({
      success: true,
      data: {
        ...loan,
        status: 'completed',
        payment: {
          ...loan.payment,
          deposit: { ...loan.payment.deposit, status: 'refunded', refunded_amount: 25 }
        }
      }
    }));

    clickButton('View deposit');
    expect(service.getTransaction).toHaveBeenCalledOnceWith(loan.transaction_id);
    fixture.componentInstance.finishReturn('good', '');
    expect(service.recordReturn).toHaveBeenCalledOnceWith(loan.transaction_id, 'good', '');
    expect(fixture.componentInstance.transaction?.payment.deposit.refunded_amount).toBe(25);
  });
});