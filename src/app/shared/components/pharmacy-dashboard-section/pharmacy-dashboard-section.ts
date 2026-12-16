import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { PharmacyDashboard } from '../../../modules/pharmacy/models/pharmacy.models';
import { PharmacyAccessService } from '../../../modules/pharmacy/services/pharmacy-access-service';
import { PharmacyApiService } from '../../../modules/pharmacy/services/pharmacy-api-service';
import { PharmacyContextService } from '../../../modules/pharmacy/services/pharmacy-context-service';
import { PharmacyError, toPharmacyError } from '../../../modules/pharmacy/services/pharmacy-error';
import { daysAgo, statusBadge, today } from '../../../modules/pharmacy/services/pharmacy-utils';

/**
 * Pharmacy overview section embedded in the main dashboard.
 * Renders only when the server reports the Pharmacy feature enabled for the logged-in user
 * and the user holds at least one dashboard-eligible Pharmacy permission.
 */
@Component({
  selector: 'app-pharmacy-dashboard-section',
  standalone: false,
  templateUrl: './pharmacy-dashboard-section.html',
  styleUrl: './pharmacy-dashboard-section.scss',
})
export class PharmacyDashboardSection {
  private readonly api = inject(PharmacyApiService);
  readonly access = inject(PharmacyAccessService);
  readonly ctx = inject(PharmacyContextService);
  readonly badge = statusBadge;

  readonly period = input<'today' | 'overall'>('today');

  readonly locationId = signal<number | null>(null);
  readonly from = signal(today());
  readonly to = signal(today());
  readonly nearExpiryDays = signal(90);
  readonly recentExpiredDays = signal(30);

  readonly eligible = computed(
    () =>
      this.access.isEnabled() &&
      this.access.canAny('Pharmacy.Reports.View', 'Pharmacy.Inventory.View', 'Pharmacy.Billing.View'),
  );

  readonly data = signal<PharmacyDashboard | null>(null);
  readonly loading = signal(false);
  readonly error = signal<PharmacyError | null>(null);

  constructor() {
    effect(() => {
      const p = this.period();
      untracked(() => {
        this.from.set(p === 'today' ? today() : daysAgo(30));
        this.to.set(today());
        this.loadIfEnabled();
      });
    });
  }

  onLocationChange(value: string): void {
    this.locationId.set(value ? Number(value) : null);
    this.loadDashboard();
  }

  loadIfEnabled(): void {
    this.access.load().subscribe((result) => {
      const canView =
        result.isEnabled &&
        this.access.canAny('Pharmacy.Reports.View', 'Pharmacy.Inventory.View', 'Pharmacy.Billing.View');
      if (!canView) {
        this.data.set(null);
        return;
      }
      this.ctx.load().subscribe();
      this.loadDashboard();
    });
  }

  loadDashboard(): void {
    if (!this.eligible()) return;
    this.loading.set(true);
    this.error.set(null);
    this.api
      .getDashboard({
        locationId: this.locationId(),
        from: this.from() || null,
        to: this.to() || null,
        nearExpiryDays: this.nearExpiryDays(),
        recentExpiredDays: this.recentExpiredDays(),
      })
      .subscribe({
        next: (dashboard) => {
          this.data.set(dashboard);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(toPharmacyError(err));
          this.loading.set(false);
        },
      });
  }

  expiryLabel(daysToExpiry: number): string {
    if (daysToExpiry < 0) return `Expired ${-daysToExpiry}d ago`;
    if (daysToExpiry === 0) return 'Expires today';
    return `In ${daysToExpiry}d`;
  }
}
