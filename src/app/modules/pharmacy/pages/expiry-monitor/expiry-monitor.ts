import { Component, OnInit, inject, signal } from '@angular/core';
import { ToastService } from '../../../../shared/services/toast-service';
import {
  BATCH_STATUSES,
  BatchStatus,
  ExpiryBatch,
  ExpiryFilterMode,
  ExpirySummary,
} from '../../models/pharmacy.models';
import { PagedList } from '../../services/paged-list';
import { PharmacyAccessService } from '../../services/pharmacy-access-service';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { statusBadge } from '../../services/pharmacy-utils';

interface StatusAdjustForm {
  batch: ExpiryBatch;
  newStatus: BatchStatus;
  reason: string;
}

/** Cross-location Recent & Upcoming Expiry Monitor (route: /pharmacy/expiry). */
@Component({
  selector: 'app-pharmacy-expiry-monitor',
  standalone: false,
  templateUrl: './expiry-monitor.html',
})
export class ExpiryMonitor implements OnInit {
  private readonly api = inject(PharmacyApiService);
  private readonly toast = inject(ToastService);
  readonly ctx = inject(PharmacyContextService);
  readonly access = inject(PharmacyAccessService);
  readonly badge = statusBadge;
  readonly batchStatuses = BATCH_STATUSES;

  readonly locationId = signal<number | null>(null);
  readonly mode = signal<ExpiryFilterMode>('ExpiringAndRecentlyExpired');
  readonly pastDays = signal(30);
  readonly upcomingDays = signal(90);
  readonly includeOutOfStock = signal(false);
  readonly term = signal('');

  readonly summary = signal<ExpirySummary | null>(null);
  readonly summaryLoading = signal(false);
  readonly summaryError = signal<PharmacyError | null>(null);

  readonly adjusting = signal<StatusAdjustForm | null>(null);
  readonly adjustSaving = signal(false);
  readonly adjustError = signal<PharmacyError | null>(null);

  readonly list = new PagedList<ExpiryBatch>((page, pageSize) =>
    this.api.getExpiryBatches({
      locationId: this.locationId(),
      mode: this.mode(),
      pastDays: this.pastDays(),
      upcomingDays: this.upcomingDays(),
      includeOutOfStock: this.includeOutOfStock(),
      term: this.term().trim() || undefined,
      page,
      pageSize,
    }),
  );

  ngOnInit(): void {
    this.reloadAll();
  }

  onLocationChange(value: string): void {
    this.locationId.set(value ? Number(value) : null);
    this.reloadAll();
  }

  setMode(mode: ExpiryFilterMode): void {
    this.mode.set(mode);
    this.adjusting.set(null);
    this.list.load(1);
  }

  pickBucket(mode: ExpiryFilterMode, upcoming?: number): void {
    if (upcoming !== undefined) {
      this.upcomingDays.set(upcoming);
    }
    this.mode.set(mode);
    this.adjusting.set(null);
    this.reloadAll();
  }

  reloadAll(): void {
    this.loadSummary();
    this.list.load(1);
  }

  loadSummary(): void {
    this.summaryLoading.set(true);
    this.summaryError.set(null);
    this.api
      .getExpirySummary({
        locationId: this.locationId(),
        pastDays: this.pastDays(),
        upcomingDays: this.upcomingDays(),
      })
      .subscribe({
        next: (s) => {
          this.summary.set(s);
          this.summaryLoading.set(false);
        },
        error: (err) => {
          this.summaryError.set(toPharmacyError(err));
          this.summaryLoading.set(false);
        },
      });
  }

  openStatusAdjust(batch: ExpiryBatch): void {
    this.adjustError.set(null);
    const suggested: BatchStatus = batch.expiryState === 'EXPIRED' ? 'Damaged' : 'Quarantined';
    this.adjusting.set({
      batch,
      newStatus: batch.batchStatus === suggested ? 'Blocked' : suggested,
      reason: batch.expiryState === 'EXPIRED' ? 'Expired stock' : '',
    });
  }

  saveStatusAdjustment(): void {
    const form = this.adjusting();
    if (!form || this.adjustSaving()) return;
    if (form.newStatus === form.batch.batchStatus) {
      this.toast.error('Choose a different batch status.');
      return;
    }
    this.adjustSaving.set(true);
    this.adjustError.set(null);
    this.api
      .adjustStock({
        pharmacyLocationId: form.batch.pharmacyLocationId,
        batchId: form.batch.batchId,
        adjustmentType: 'Status',
        quantityBaseUnits: null,
        newStatus: form.newStatus,
        reason: form.reason.trim(),
      })
      .subscribe({
        next: () => {
          this.adjustSaving.set(false);
          this.adjusting.set(null);
          this.toast.success('Batch status updated.');
          this.loadSummary();
          this.list.reload();
        },
        error: (err) => {
          this.adjustSaving.set(false);
          this.adjustError.set(toPharmacyError(err));
        },
      });
  }

  expiryBadgeText(days: number): string {
    if (days < 0) return `Expired ${-days}d ago`;
    if (days === 0) return 'Expires today';
    return `Expires in ${days}d`;
  }
}
