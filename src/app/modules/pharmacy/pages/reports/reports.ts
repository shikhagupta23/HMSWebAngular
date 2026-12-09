import { Component, effect, inject, signal, untracked } from '@angular/core';
import { SalesSummary, StockValuation } from '../../models/pharmacy.models';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { today } from '../../services/pharmacy-utils';

/** Sales summary for a period and current stock valuation of the selected location (route: /pharmacy/reports). */
@Component({
  selector: 'app-pharmacy-reports',
  standalone: false,
  templateUrl: './reports.html',
})
export class Reports {
  private readonly api = inject(PharmacyApiService);
  readonly ctx = inject(PharmacyContextService);

  readonly from = signal(today());
  readonly to = signal(today());

  readonly sales = signal<SalesSummary | null>(null);
  readonly salesLoading = signal(false);
  readonly salesError = signal<PharmacyError | null>(null);

  readonly valuation = signal<StockValuation | null>(null);
  readonly valuationLoading = signal(false);
  readonly valuationError = signal<PharmacyError | null>(null);

  constructor() {
    effect(() => {
      this.ctx.locationId();
      untracked(() => {
        this.loadSales();
        this.loadValuation();
      });
    });
  }

  loadSales(): void {
    const locationId = this.ctx.locationId();
    if (!locationId) {
      this.sales.set(null);
      return;
    }
    this.salesLoading.set(true);
    this.salesError.set(null);
    this.api.getSalesSummary({ locationId, from: this.from() || null, to: this.to() || null }).subscribe({
      next: (sales) => {
        if (this.ctx.locationId() !== locationId) return; // the location changed while loading
        this.sales.set(sales);
        this.salesLoading.set(false);
      },
      error: (error) => {
        this.sales.set(null);
        this.salesError.set(toPharmacyError(error));
        this.salesLoading.set(false);
      },
    });
  }

  loadValuation(): void {
    const locationId = this.ctx.locationId();
    if (!locationId) {
      this.valuation.set(null);
      return;
    }
    this.valuationLoading.set(true);
    this.valuationError.set(null);
    this.api.getStockValuation(locationId).subscribe({
      next: (valuation) => {
        if (this.ctx.locationId() !== locationId) return;
        this.valuation.set(valuation);
        this.valuationLoading.set(false);
      },
      error: (error) => {
        this.valuation.set(null);
        this.valuationError.set(toPharmacyError(error));
        this.valuationLoading.set(false);
      },
    });
  }
}
