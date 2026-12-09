import { Component, effect, inject, signal, untracked } from '@angular/core';
import { Purchase, PurchaseStatus, Supplier } from '../../models/pharmacy.models';
import { PagedList } from '../../services/paged-list';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { statusBadge } from '../../services/pharmacy-utils';

/** Purchases / stock inward of the selected location (route: /pharmacy/purchases). */
@Component({
  selector: 'app-pharmacy-purchase-list',
  standalone: false,
  templateUrl: './purchase-list.html',
})
export class PurchaseList {
  private readonly api = inject(PharmacyApiService);
  readonly ctx = inject(PharmacyContextService);
  readonly badge = statusBadge;

  readonly term = signal('');
  readonly status = signal<PurchaseStatus | ''>('');
  readonly supplierId = signal('');
  readonly from = signal('');
  readonly to = signal('');
  readonly suppliers = signal<Supplier[]>([]);

  readonly list = new PagedList<Purchase>((page, pageSize) => {
    const locationId = this.ctx.locationId();
    if (!locationId) return null;
    return this.api.getPurchases({
      locationId, term: this.term().trim(), status: this.status() || null, supplierId: Number(this.supplierId()) || null,
      from: this.from() || null, to: this.to() || null, page, pageSize,
    });
  });

  constructor() {
    effect(() => {
      this.ctx.locationId();
      untracked(() => this.list.load(1));
    });
    this.api.getSuppliers({ page: 1, pageSize: 200 }).subscribe({
      next: (result) => this.suppliers.set(result.items),
      error: () => this.suppliers.set([]), // the filter is optional; the list still works without it
    });
  }

  search(): void {
    this.list.load(1);
  }
}
