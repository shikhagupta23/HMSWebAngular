import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { ToastService } from '../../../../shared/services/toast-service';
import { Medicine, MedicineSearchResult, MedicineUnit, Purchase, PurchaseSaveRequest, PurchaseSchemeRequest, Supplier } from '../../models/pharmacy.models';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { round2, statusBadge, textOrNull, toNumber, today } from '../../services/pharmacy-utils';

interface Line {
  medicineId: number;
  medicineName: string;
  baseUnit: string;
  /** Units the line can be invoiced in (the base unit and the medicine's pack units). */
  units: MedicineUnit[];
  unitId: number | null;
  batchNumber: string;
  expiryDate: string;
  quantity: number | null;
  freeQuantity: number | null;
  purchaseRate: number | null;
  mrp: number | null;
  saleRate: number | null;
  taxPercent: number | null;
}

interface Header {
  supplierId: number | null;
  supplierInvoiceNumber: string;
  invoiceDate: string;
  scheme: string;
  updateSupplierScheme: boolean;
  notes: string;
}

/**
 * One purchase (routes: /pharmacy/purchases/new and /pharmacy/purchases/:id). A draft can be edited,
 * received into stock or cancelled; a received or cancelled purchase is read-only.
 */
@Component({
  selector: 'app-pharmacy-purchase-editor',
  standalone: false,
  templateUrl: './purchase-editor.html',
})
export class PurchaseEditor implements OnInit {
  private readonly api = inject(PharmacyApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  readonly ctx = inject(PharmacyContextService);
  readonly badge = statusBadge;

  readonly id = signal<number | null>(null);
  readonly purchase = signal<Purchase | null>(null);
  readonly suppliers = signal<Supplier[]>([]);
  readonly header = signal<Header>({
    supplierId: null,
    supplierInvoiceNumber: '',
    invoiceDate: today(),
    scheme: '',
    updateSupplierScheme: false,
    notes: '',
  });
  readonly supplierDefaultScheme = computed(() => {
    const supplierId = this.header().supplierId;
    if (!supplierId) return null;
    const selected = this.suppliers().find((s) => s.id === Number(supplierId));
    if (selected) return selected.scheme ?? null;
    const p = this.purchase();
    return p && p.supplierId === Number(supplierId) ? (p.supplierScheme ?? null) : null;
  });
  readonly lines = signal<Line[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal<PharmacyError | null>(null);
  readonly busy = signal(false);
  readonly error = signal<PharmacyError | null>(null);

  readonly isDraft = computed(() => this.id() === null || this.purchase()?.status === 'Draft');
  readonly canEditScheme = computed(() => this.purchase()?.status !== 'Cancelled');
  /** A saved purchase keeps its own location; a new one is created in the selected location. */
  readonly locationId = computed(() => this.purchase()?.pharmacyLocationId ?? this.ctx.locationId());
  readonly locationName = computed(() => this.ctx.allLocations().find((l) => l.id === this.locationId())?.name ?? '');

  ngOnInit(): void {
    this.api.getSuppliers({ isActive: true, page: 1, pageSize: 200 }).subscribe({
      next: (result) => this.suppliers.set(result.items),
      error: (error) => this.error.set(toPharmacyError(error)),
    });
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (Number.isFinite(id) && id > 0) {
      this.id.set(id);
      this.load();
    }
  }

  load(): void {
    const id = this.id();
    if (id === null) return;
    this.loading.set(true);
    this.loadError.set(null);
    this.api
      .getPurchase(id)
      .pipe(
        switchMap((purchase) => {
          // The unit lists are only needed to edit a draft.
          const ids = purchase.status === 'Draft' ? [...new Set((purchase.items ?? []).map((i) => i.medicineId))] : [];
          const medicines: Observable<(Medicine | null)[]> = ids.length
            ? forkJoin(ids.map((medicineId) => this.api.getMedicine(medicineId).pipe(catchError(() => of(null)))))
            : of([]);
          return forkJoin({ purchase: of(purchase), medicines });
        }),
      )
      .subscribe({
        next: ({ purchase, medicines }) => {
          this.show(purchase, medicines.filter((m): m is Medicine => m !== null));
          this.loading.set(false);
        },
        error: (error) => {
          this.loadError.set(toPharmacyError(error));
          this.loading.set(false);
        },
      });
  }

  onSupplierChange(supplierId: number | null): void {
    const selected = supplierId ? this.suppliers().find((s) => s.id === Number(supplierId)) : undefined;
    this.header.update((h) => ({
      ...h,
      supplierId,
      scheme: selected?.scheme ?? '',
    }));
  }

  private show(purchase: Purchase, medicines: Medicine[]): void {
    this.purchase.set(purchase);
    this.header.set({
      supplierId: purchase.supplierId,
      supplierInvoiceNumber: purchase.supplierInvoiceNumber ?? '',
      invoiceDate: (purchase.invoiceDate ?? '').slice(0, 10),
      scheme: purchase.scheme ?? '',
      updateSupplierScheme: false,
      notes: purchase.notes ?? '',
    });
    this.lines.set(
      (purchase.items ?? []).map((item) => {
        const units = unitsOf(medicines.find((m) => m.id === item.medicineId));
        return {
          medicineId: item.medicineId, medicineName: item.medicineName, baseUnit: item.baseUnit,
          // Without the medicine's unit list, keep the saved unit as the only choice.
          units: units.length ? units : [{ id: item.unitId, unitName: item.unitName, baseUnitQuantity: item.baseUnitsPerUnit, isSellable: true, isBaseUnit: item.baseUnitsPerUnit === 1, isActive: true }],
          unitId: item.unitId, batchNumber: item.batchNumber, expiryDate: (item.expiryDate ?? '').slice(0, 10),
          quantity: item.quantity, freeQuantity: item.freeQuantity, purchaseRate: item.purchaseRate, mrp: item.mrp,
          saleRate: item.saleRate, taxPercent: item.taxPercent,
        };
      }),
    );
  }

  /** Adds a line for the picked medicine, after loading the units it can be invoiced in. */
  addMedicine(result: MedicineSearchResult): void {
    this.api.getMedicine(result.medicineId).subscribe({
      next: (medicine) => {
        const units = unitsOf(medicine);
        // Default to the largest pack, which is how suppliers usually invoice.
        const preferred = [...units].sort((a, b) => b.baseUnitQuantity - a.baseUnitQuantity)[0];
        this.lines.update((lines) => [
          ...lines,
          {
            medicineId: medicine.id, medicineName: [medicine.name, medicine.strength].filter(Boolean).join(' '), baseUnit: medicine.baseUnit,
            units, unitId: preferred?.id ?? null, batchNumber: '', expiryDate: '', quantity: null, freeQuantity: 0,
            purchaseRate: null, mrp: null, saleRate: null, taxPercent: medicine.taxPercent,
          },
        ]);
      },
      error: (error) => this.toast.error(toPharmacyError(error).fullMessage),
    });
  }

  removeLine(index: number): void {
    this.lines.update((lines) => lines.filter((_, i) => i !== index));
  }

  /** Line value before tax, for a running check against the supplier invoice. The server computes the real totals. */
  amount(line: Line): number {
    return round2((toNumber(line.quantity) ?? 0) * (toNumber(line.purchaseRate) ?? 0));
  }

  estimatedTotal(): number {
    return round2(this.lines().reduce((sum, line) => sum + this.amount(line), 0));
  }

  baseUnitsText(line: Line): string {
    const unit = line.units.find((u) => u.id === Number(line.unitId));
    const quantity = (toNumber(line.quantity) ?? 0) + (toNumber(line.freeQuantity) ?? 0);
    if (!unit || unit.baseUnitQuantity === 1 || quantity <= 0) return '';
    return `= ${round2(quantity * unit.baseUnitQuantity)} ${line.baseUnit}`;
  }

  private request(): PurchaseSaveRequest | null {
    const locationId = this.locationId();
    const header = this.header();
    if (!locationId) {
      this.toast.error('Select a pharmacy location first.');
      return null;
    }
    if (!header.supplierId) {
      this.toast.error('Select the supplier.');
      return null;
    }
    if (this.lines().length === 0) {
      this.toast.error('Add at least one medicine.');
      return null;
    }
    return {
      pharmacyLocationId: locationId,
      supplierId: Number(header.supplierId),
      supplierInvoiceNumber: textOrNull(header.supplierInvoiceNumber),
      invoiceDate: header.invoiceDate || null,
      scheme: textOrNull(header.scheme),
      updateSupplierScheme: header.updateSupplierScheme,
      notes: textOrNull(header.notes),
      items: this.lines().map((line) => ({
        medicineId: line.medicineId,
        batchNumber: line.batchNumber.trim(),
        expiryDate: line.expiryDate,
        unitId: line.unitId ? Number(line.unitId) : null,
        quantity: toNumber(line.quantity) ?? 0,
        freeQuantity: toNumber(line.freeQuantity) ?? 0,
        purchaseRate: toNumber(line.purchaseRate) ?? 0,
        mrp: toNumber(line.mrp) ?? 0,
        saleRate: toNumber(line.saleRate),
        taxPercent: toNumber(line.taxPercent),
      })),
    };
  }

  private saveRequest(request: PurchaseSaveRequest): Observable<Purchase> {
    const id = this.id();
    return id === null ? this.api.createPurchase(request) : this.api.updatePurchase(id, request);
  }

  saveDraft(): void {
    const request = this.request();
    if (!request || this.busy()) return;
    this.run(this.saveRequest(request), (purchase) => {
      this.toast.success('Draft saved. Stock is not changed until you receive it.');
      this.afterSave(purchase);
    });
  }

  /** Saves the draft as shown, then receives it, so what is received is always what is on screen. */
  receive(): void {
    const request = this.request();
    if (!request || this.busy()) return;
    if (!window.confirm('Receive this purchase into stock? Batches are created and the purchase can no longer be edited.')) return;
    let saved: Purchase | null = null;
    this.run(
      this.saveRequest(request).pipe(
        switchMap((purchase) => {
          saved = purchase;
          return this.api.receivePurchase(purchase.id);
        }),
      ),
      (purchase) => {
        this.toast.success(`Purchase ${purchase.purchaseNumber} received into stock.`);
        this.afterSave(purchase);
      },
      // The draft was saved but receiving failed: show the saved draft so nothing is entered twice.
      (error) => {
        if (!saved) return;
        this.toast.error(`The draft was saved, but it was not received: ${error.fullMessage}`);
        this.afterSave(saved);
      },
    );
  }

  /** Predicate for "is this supplier in the list", used to keep an inactive supplier selectable on its own draft. */
  hasId(id: number): (supplier: Supplier) => boolean {
    return (supplier) => supplier.id === id;
  }

  cancelPurchase(): void {
    const id = this.id();
    if (id === null || this.busy()) return;
    if (!window.confirm('Cancel this draft purchase? This cannot be undone.')) return;
    this.run(this.api.cancelPurchase(id), (purchase) => {
      this.toast.success('Purchase cancelled.');
      this.afterSave(purchase);
    });
  }

  saveScheme(): void {
    const id = this.id();
    if (id === null || this.busy() || this.purchase()?.status !== 'Received') return;
    const header = this.header();
    const request: PurchaseSchemeRequest = {
      scheme: textOrNull(header.scheme),
      updateSupplierScheme: header.updateSupplierScheme,
    };
    this.run(this.api.updatePurchaseScheme(id, request), (purchase) => {
      this.toast.success('Scheme updated.');
      this.syncPurchaseScheme(purchase);
    });
  }

  private syncPurchaseScheme(purchase: Purchase): void {
    this.purchase.update((prev) => ({
      ...purchase,
      items: purchase.items ?? prev?.items,
    }));
    if (purchase.supplierScheme !== undefined) {
      this.suppliers.update((list) =>
        list.map((s) => (s.id === purchase.supplierId ? { ...s, scheme: purchase.supplierScheme ?? null } : s)),
      );
    }
    this.header.update((h) => ({
      ...h,
      scheme: purchase.scheme ?? '',
      updateSupplierScheme: false,
    }));
  }

  private afterSave(purchase: Purchase): void {
    if (this.id() === null) {
      this.router.navigate(['/pharmacy/purchases', purchase.id], { replaceUrl: true });
      this.id.set(purchase.id);
    }
    if (purchase.supplierScheme !== undefined) {
      this.suppliers.update((list) =>
        list.map((s) => (s.id === purchase.supplierId ? { ...s, scheme: purchase.supplierScheme ?? null } : s)),
      );
    }
    if (purchase.status === 'Draft' && purchase.items) {
      // Keep the unit lists already on screen; only the server-computed values change.
      this.syncPurchaseScheme(purchase);
    } else {
      this.load();
    }
  }

  private run(request: Observable<Purchase>, done: (purchase: Purchase) => void, failed?: (error: PharmacyError) => void): void {
    this.busy.set(true);
    this.error.set(null);
    request.subscribe({
      next: (purchase) => {
        this.busy.set(false);
        done(purchase);
      },
      error: (raw) => {
        const error = toPharmacyError(raw);
        this.busy.set(false);
        this.error.set(error);
        failed?.(error);
      },
    });
  }
}

function unitsOf(medicine: Medicine | undefined): MedicineUnit[] {
  return (medicine?.units ?? []).filter((u) => u.isActive);
}
