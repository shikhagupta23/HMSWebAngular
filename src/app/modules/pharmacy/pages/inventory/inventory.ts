import { Component, effect, inject, signal, untracked } from '@angular/core';
import { ToastService } from '../../../../shared/services/toast-service';
import {
  AdjustmentType,
  BATCH_STATUSES,
  Batch,
  BatchStatus,
  InventorySummary,
  LedgerEntry,
  MOVEMENT_TYPES,
  StockMovementType,
} from '../../models/pharmacy.models';
import { PagedList } from '../../services/paged-list';
import { PharmacyAccessService } from '../../services/pharmacy-access-service';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { statusBadge, toNumber } from '../../services/pharmacy-utils';

type Tab = 'stock' | 'low' | 'near' | 'expired' | 'ledger';

interface AdjustmentForm {
  batch: Batch;
  type: AdjustmentType;
  quantity: number | null;
  newStatus: BatchStatus;
  reason: string;
}

/**
 * Stock of the selected location (route: /pharmacy/inventory): summary per medicine with its batches,
 * low stock, near-expiry and expired batches, the stock ledger, and stock adjustments.
 */
@Component({
  selector: 'app-pharmacy-inventory',
  standalone: false,
  templateUrl: './inventory.html',
})
export class Inventory {
  private readonly api = inject(PharmacyApiService);
  private readonly toast = inject(ToastService);
  readonly ctx = inject(PharmacyContextService);
  readonly access = inject(PharmacyAccessService);
  readonly badge = statusBadge;
  readonly batchStatuses = BATCH_STATUSES;
  readonly movementTypes = MOVEMENT_TYPES;

  readonly tab = signal<Tab>('stock');

  // Stock summary
  readonly term = signal('');
  readonly inStockOnly = signal(false);
  readonly stock = new PagedList<InventorySummary>((page, pageSize) => {
    const locationId = this.ctx.locationId();
    return locationId ? this.api.getInventory({ locationId, term: this.term().trim(), inStockOnly: this.inStockOnly(), page, pageSize }) : null;
  });

  // Batches of the expanded medicine
  readonly expandedId = signal<number | null>(null);
  readonly includeEmpty = signal(false);
  readonly batches = signal<Batch[]>([]);
  readonly batchesLoading = signal(false);
  readonly batchesError = signal<string | null>(null);

  readonly lowStock = new PagedList<InventorySummary>((page, pageSize) => {
    const locationId = this.ctx.locationId();
    return locationId ? this.api.getLowStock(locationId, { page, pageSize }) : null;
  });

  readonly nearDays = signal(90);
  readonly nearExpiry = new PagedList<Batch>((page, pageSize) => {
    const locationId = this.ctx.locationId();
    return locationId ? this.api.getNearExpiry(locationId, this.nearDays(), { page, pageSize }) : null;
  });

  readonly expired = new PagedList<Batch>((page, pageSize) => {
    const locationId = this.ctx.locationId();
    return locationId ? this.api.getExpired(locationId, { page, pageSize }) : null;
  });

  // Ledger
  readonly movementType = signal<StockMovementType | ''>('');
  readonly ledgerFrom = signal('');
  readonly ledgerTo = signal('');
  /** Optional narrowing of the ledger to one medicine or one batch (set from the stock tab). */
  readonly ledgerScope = signal<{ medicineId?: number; batchId?: number; label: string } | null>(null);
  readonly ledger = new PagedList<LedgerEntry>((page, pageSize) => {
    const locationId = this.ctx.locationId();
    if (!locationId) return null;
    const scope = this.ledgerScope();
    return this.api.getLedger({
      locationId, medicineId: scope?.medicineId ?? null, batchId: scope?.batchId ?? null, movementType: this.movementType() || null,
      from: this.ledgerFrom() || null,
      // The server compares with a timestamp, so include the whole "to" day.
      to: this.ledgerTo() ? `${this.ledgerTo()}T23:59:59` : null,
      page, pageSize,
    });
  }, 50);

  // Adjustment
  readonly adjusting = signal<AdjustmentForm | null>(null);
  readonly adjustSaving = signal(false);
  readonly adjustError = signal<PharmacyError | null>(null);

  constructor() {
    effect(() => {
      this.ctx.locationId();
      untracked(() => {
        this.expandedId.set(null);
        this.adjusting.set(null);
        this.ledgerScope.set(null);
        this.loadTab();
      });
    });
  }

  show(tab: Tab): void {
    this.tab.set(tab);
    this.adjusting.set(null);
    this.loadTab();
  }

  loadTab(): void {
    switch (this.tab()) {
      case 'stock': return this.stock.load(1);
      case 'low': return this.lowStock.load(1);
      case 'near': return this.nearExpiry.load(1);
      case 'expired': return this.expired.load(1);
      case 'ledger': return this.ledger.load(1);
    }
  }

  toggleBatches(row: InventorySummary): void {
    if (this.expandedId() === row.medicineId) {
      this.expandedId.set(null);
      return;
    }
    this.expandedId.set(row.medicineId);
    this.loadBatches();
  }

  loadBatches(): void {
    const medicineId = this.expandedId();
    const locationId = this.ctx.locationId();
    if (medicineId === null || !locationId) return;
    this.batchesLoading.set(true);
    this.batchesError.set(null);
    this.batches.set([]);
    this.api.getBatches(medicineId, locationId, this.includeEmpty()).subscribe({
      next: (batches) => {
        if (this.expandedId() !== medicineId) return; // another medicine was opened meanwhile
        this.batches.set(batches);
        this.batchesLoading.set(false);
      },
      error: (error) => {
        if (this.expandedId() !== medicineId) return;
        this.batchesError.set(toPharmacyError(error).message);
        this.batchesLoading.set(false);
      },
    });
  }

  showLedgerFor(scope: { medicineId?: number; batchId?: number; label: string }): void {
    this.ledgerScope.set(scope);
    this.show('ledger');
  }

  clearLedgerScope(): void {
    this.ledgerScope.set(null);
    this.ledger.load(1);
  }

  adjust(batch: Batch): void {
    this.adjustError.set(null);
    this.adjusting.set({ batch, type: 'Quantity', quantity: null, newStatus: batch.batchStatus, reason: '' });
  }

  saveAdjustment(): void {
    const form = this.adjusting();
    if (!form || this.adjustSaving()) return;
    const quantity = toNumber(form.quantity);
    if (form.type === 'Quantity' && (quantity === null || quantity === 0)) {
      this.toast.error('Enter the quantity to add (positive) or remove (negative).');
      return;
    }
    if (form.type === 'Status' && form.newStatus === form.batch.batchStatus) {
      this.toast.error('Choose a different status.');
      return;
    }
    this.adjustSaving.set(true);
    this.adjustError.set(null);
    this.api
      .adjustStock({
        pharmacyLocationId: form.batch.pharmacyLocationId,
        batchId: form.batch.batchId,
        adjustmentType: form.type,
        quantityBaseUnits: form.type === 'Quantity' ? quantity : null,
        newStatus: form.type === 'Status' ? form.newStatus : null,
        reason: form.reason.trim(),
      })
      .subscribe({
        next: () => {
          this.adjustSaving.set(false);
          this.adjusting.set(null);
          this.toast.success('Stock adjusted.');
          // Reload whatever is on screen: the figures of the batch and its medicine changed.
          switch (this.tab()) {
            case 'stock': this.stock.reload(); this.loadBatches(); break;
            case 'near': this.nearExpiry.reload(); break;
            case 'expired': this.expired.reload(); break;
            default: this.loadTab();
          }
        },
        error: (error) => {
          this.adjustSaving.set(false);
          this.adjustError.set(toPharmacyError(error));
        },
      });
  }
}
