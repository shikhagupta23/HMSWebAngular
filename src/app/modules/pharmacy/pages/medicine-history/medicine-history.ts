import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import {
  Batch,
  BillPaymentStatus,
  BillStatus,
  MEDICINE_HISTORY_EVENT_TYPES,
  MedicineHistoryEvent,
  MedicineHistoryEventType,
  MedicineOverview,
  MedicineSaleHistory,
} from '../../models/pharmacy.models';
import { PagedList } from '../../services/paged-list';
import { PharmacyAccessService } from '../../services/pharmacy-access-service';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { statusBadge } from '../../services/pharmacy-utils';

type Tab = 'timeline' | 'sales' | 'batches';

/** Medicine 360° overview, full chronological history, sales history and batches (route: /pharmacy/medicines/:id/history). */
@Component({
  selector: 'app-pharmacy-medicine-history',
  standalone: false,
  templateUrl: './medicine-history.html',
})
export class MedicineHistory implements OnInit {
  private readonly api = inject(PharmacyApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  readonly ctx = inject(PharmacyContextService);
  readonly access = inject(PharmacyAccessService);
  readonly badge = statusBadge;
  readonly eventTypes = MEDICINE_HISTORY_EVENT_TYPES;

  readonly medicineId = signal<number | null>(null);
  readonly tab = signal<Tab>('timeline');

  // Shared overview & filter state
  readonly locationId = signal<number | null>(null);
  readonly from = signal('');
  readonly to = signal('');

  readonly overview = signal<MedicineOverview | null>(null);
  readonly overviewLoading = signal(false);
  readonly overviewError = signal<PharmacyError | null>(null);

  // Timeline filters
  readonly eventType = signal<MedicineHistoryEventType | ''>('');
  readonly batchFilter = signal<{ id: number; label: string } | null>(null);
  readonly historyTerm = signal('');

  readonly history = new PagedList<MedicineHistoryEvent>((page, pageSize) => {
    const id = this.medicineId();
    if (!id) return null;
    return this.api.getMedicineHistory(id, {
      locationId: this.locationId(),
      batchId: this.batchFilter()?.id ?? null,
      eventType: this.eventType() || null,
      from: this.from() || null,
      to: this.to() || null,
      term: this.historyTerm().trim() || undefined,
      page,
      pageSize,
    });
  }, 25);

  // Sales tab filters
  readonly billStatus = signal<BillStatus | ''>('');
  readonly paymentStatus = signal<BillPaymentStatus | ''>('');
  readonly includeCancelled = signal(false);
  readonly salesTerm = signal('');

  readonly sales = new PagedList<MedicineSaleHistory>((page, pageSize) => {
    const id = this.medicineId();
    if (!id) return null;
    return this.api.getMedicineSalesByMedicine(id, {
      locationId: this.locationId(),
      billStatus: this.billStatus() || null,
      paymentStatus: this.paymentStatus() || null,
      includeCancelled: this.includeCancelled(),
      from: this.from() || null,
      to: this.to() || null,
      term: this.salesTerm().trim() || undefined,
      page,
      pageSize,
    });
  }, 25);

  // Batches tab
  readonly batchLocationId = signal<number | null>(null);
  readonly includeEmptyBatches = signal(false);
  readonly batches = signal<Batch[]>([]);
  readonly batchesLoading = signal(false);
  readonly batchesError = signal<PharmacyError | null>(null);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = Number(params.get('id'));
      this.medicineId.set(Number.isFinite(id) && id > 0 ? id : null);
      this.batchFilter.set(null);
      if (this.medicineId()) {
        this.applyGlobalFilters();
      }
    });
  }

  onLocationChange(value: string): void {
    this.locationId.set(value ? Number(value) : null);
    this.applyGlobalFilters();
  }

  selectLocation(locationId: number | null): void {
    this.locationId.set(locationId);
    this.applyGlobalFilters();
  }

  applyGlobalFilters(): void {
    this.loadOverview();
    this.loadActiveTab();
  }

  showTab(tab: Tab): void {
    this.tab.set(tab);
    this.loadActiveTab();
  }

  loadActiveTab(): void {
    switch (this.tab()) {
      case 'timeline':
        this.history.load(1);
        break;
      case 'sales':
        this.sales.load(1);
        break;
      case 'batches':
        this.loadBatches();
        break;
    }
  }

  loadOverview(): void {
    const id = this.medicineId();
    if (!id) return;
    this.overviewLoading.set(true);
    this.overviewError.set(null);
    this.api
      .getMedicineOverview(id, {
        locationId: this.locationId(),
        from: this.from() || null,
        to: this.to() || null,
      })
      .subscribe({
        next: (data) => {
          this.overview.set(data);
          this.overviewLoading.set(false);
        },
        error: (err) => {
          this.overviewError.set(toPharmacyError(err));
          this.overviewLoading.set(false);
        },
      });
  }

  loadBatches(): void {
    const id = this.medicineId();
    const loc = this.locationId() ?? this.batchLocationId() ?? this.ctx.locationId();
    if (!id || !loc) {
      this.batches.set([]);
      return;
    }
    this.batchLocationId.set(loc);
    this.batchesLoading.set(true);
    this.batchesError.set(null);
    this.api.getBatches(id, loc, this.includeEmptyBatches()).subscribe({
      next: (rows) => {
        this.batches.set(rows);
        this.batchesLoading.set(false);
      },
      error: (err) => {
        this.batchesError.set(toPharmacyError(err));
        this.batchesLoading.set(false);
      },
    });
  }

  filterTimelineByBatch(batch: Batch): void {
    this.batchFilter.set({ id: batch.batchId, label: `Batch ${batch.batchNumber}` });
    this.showTab('timeline');
  }

  clearBatchFilter(): void {
    this.batchFilter.set(null);
    this.history.load(1);
  }

  referenceRoute(e: MedicineHistoryEvent): string[] | null {
    if (!e.referenceId) return null;
    if (e.referenceType === 'Bill' && this.access.can('Pharmacy.Billing.View')) {
      return ['/pharmacy/billing', String(e.referenceId)];
    }
    if (e.referenceType === 'Purchase' && this.access.can('Pharmacy.Purchases.Manage')) {
      return ['/pharmacy/purchases', String(e.referenceId)];
    }
    return null;
  }
}
