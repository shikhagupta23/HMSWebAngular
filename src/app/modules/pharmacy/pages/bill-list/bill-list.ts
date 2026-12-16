import { Component, effect, inject, signal, untracked } from '@angular/core';
import { Bill, BillPaymentStatus, BillStatus, PAYMENT_MODES } from '../../models/pharmacy.models';
import { PagedList } from '../../services/paged-list';
import { PharmacyAccessService } from '../../services/pharmacy-access-service';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { statusBadge, today } from '../../services/pharmacy-utils';

/** Bills of the selected location (route: /pharmacy/billing). Opens on today's bills. */
@Component({
  selector: 'app-pharmacy-bill-list',
  standalone: false,
  templateUrl: './bill-list.html',
})
export class BillList {
  private readonly api = inject(PharmacyApiService);
  readonly ctx = inject(PharmacyContextService);
  readonly access = inject(PharmacyAccessService);
  readonly badge = statusBadge;
  readonly paymentModes = PAYMENT_MODES;

  readonly term = signal('');
  readonly status = signal<BillStatus | ''>('');
  readonly paymentStatus = signal<BillPaymentStatus | ''>('');
  readonly paymentMode = signal('');
  readonly from = signal(today());
  readonly to = signal(today());
  readonly includeDetails = signal(false);
  readonly expandedId = signal<number | null>(null);

  readonly list = new PagedList<Bill>((page, pageSize) => {
    const locationId = this.ctx.locationId();
    if (!locationId) return null;
    return this.api.getBills({
      locationId,
      term: this.term().trim(),
      status: this.status() || null,
      paymentStatus: this.paymentStatus() || null,
      paymentMode: this.paymentMode() || null,
      from: this.from() || null,
      to: this.to() || null,
      includeDetails: this.includeDetails(),
      page,
      pageSize,
    });
  });

  constructor() {
    effect(() => {
      this.ctx.locationId();
      untracked(() => this.list.load(1));
    });
  }

  search(): void {
    this.expandedId.set(null);
    this.list.load(1);
  }

  toggleDetails(bill: Bill): void {
    this.expandedId.set(this.expandedId() === bill.id ? null : bill.id);
  }
}
