import { Component, effect, inject, signal, untracked } from '@angular/core';
import { ToastService } from '../../../../shared/services/toast-service';
import { DISPOSITION_LABELS, Refund } from '../../models/pharmacy.models';
import { PagedList } from '../../services/paged-list';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { toPharmacyError } from '../../services/pharmacy-error';
import { daysAgo, today } from '../../services/pharmacy-utils';

/** Refunds of the selected location (route: /pharmacy/refunds). A refund is created from its bill. */
@Component({
  selector: 'app-pharmacy-refund-list',
  standalone: false,
  templateUrl: './refund-list.html',
})
export class RefundList {
  private readonly api = inject(PharmacyApiService);
  private readonly toast = inject(ToastService);
  readonly ctx = inject(PharmacyContextService);
  readonly dispositionLabels = DISPOSITION_LABELS;

  readonly term = signal('');
  readonly from = signal(daysAgo(30));
  readonly to = signal(today());
  /** Refund whose items are shown, loaded from the refund details endpoint. */
  readonly open = signal<Refund | null>(null);

  readonly list = new PagedList<Refund>((page, pageSize) => {
    const locationId = this.ctx.locationId();
    return locationId
      ? this.api.getRefunds({
          locationId,
          term: this.term().trim() || undefined,
          from: this.from() || null,
          to: this.to() || null,
          page,
          pageSize,
        })
      : null;
  });

  constructor() {
    effect(() => {
      this.ctx.locationId();
      untracked(() => this.search());
    });
  }

  search(): void {
    this.open.set(null);
    this.list.load(1);
  }

  toggle(refund: Refund): void {
    if (this.open()?.id === refund.id) {
      this.open.set(null);
      return;
    }
    this.api.getRefund(refund.id).subscribe({
      next: (details) => this.open.set(details),
      error: (error) => this.toast.error(toPharmacyError(error).fullMessage),
    });
  }
}
