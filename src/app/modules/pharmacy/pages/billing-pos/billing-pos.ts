import { Component, OnDestroy, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, map, switchMap } from 'rxjs/operators';
import { ApiEndpoints } from '../../../../shared/constants/api-endpoints';
import { SKIP_LOADER } from '../../../../shared/interceptors/loader.interceptor';
import { ToastService } from '../../../../shared/services/toast-service';
import { PharmacyMedicineSearch } from '../../components/pharmacy-medicine-search/pharmacy-medicine-search';
import {
  Bill,
  BillLinePreview,
  BillPreview,
  BillRequest,
  MedicineSearchResult,
  PAYMENT_MODES,
  StockShortage,
} from '../../models/pharmacy.models';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { PharmacyInvoiceService } from '../../services/pharmacy-invoice-service';
import { newIdempotencyKey, round2, textOrNull, toNumber } from '../../services/pharmacy-utils';

interface CartLine {
  medicine: MedicineSearchResult;
  unitId: number | null;
  quantity: number | null;
  discountPercent: number | null;
}

interface PaymentRow {
  paymentMode: string;
  amount: number | null;
  reference: string;
}

interface Customer {
  name: string;
  phone: string;
  prescriptionReference: string;
  notes: string;
}

interface PatientOption {
  userId: string;
  fullName: string;
  phone: string;
}

/**
 * Counter sale (route: /pharmacy/billing/new). The user builds a cart; the server chooses the batches
 * (first expiry first), prices, tax and totals, shown live from the preview endpoint. Posting the bill
 * deducts stock, and a retry of the same bill can never bill or deduct twice (idempotency key).
 */
@Component({
  selector: 'app-pharmacy-billing-pos',
  standalone: false,
  templateUrl: './billing-pos.html',
})
export class BillingPos implements OnDestroy {
  private readonly api = inject(PharmacyApiService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly invoices = inject(PharmacyInvoiceService);
  readonly ctx = inject(PharmacyContextService);
  readonly paymentModes = PAYMENT_MODES;

  private readonly searchBox = viewChild(PharmacyMedicineSearch);

  readonly cart = signal<CartLine[]>([]);
  readonly customer = signal<Customer>({ name: '', phone: '', prescriptionReference: '', notes: '' });
  readonly patient = signal<PatientOption | null>(null);
  readonly payments = signal<PaymentRow[]>([{ paymentMode: 'CASH', amount: null, reference: '' }]);
  /** Until the user edits a payment, the single payment row follows the bill total. */
  private paymentsEdited = false;

  readonly preview = signal<BillPreview | null>(null);
  readonly previewing = signal(false);
  readonly previewError = signal<PharmacyError | null>(null);

  readonly submitting = signal(false);
  readonly submitError = signal<PharmacyError | null>(null);
  readonly completed = signal<Bill | null>(null);
  readonly printing = signal(false);

  // Patient lookup
  readonly patientTerm = signal('');
  readonly patientResults = signal<PatientOption[]>([]);
  readonly patientOpen = signal(false);

  /** Key of the bill being created, with the request it belongs to: an identical retry reuses the key. */
  private attempt: { body: string; key: string } | null = null;

  private readonly previewRequests = new Subject<BillRequest | null>();
  private readonly previewSubscription = this.previewRequests
    .pipe(
      debounceTime(300),
      switchMap((request) =>
        request
          ? this.api.previewBill(request).pipe(
              map((preview) => ({ preview, error: null as PharmacyError | null })),
              catchError((error) => of({ preview: null as BillPreview | null, error: toPharmacyError(error) })),
            )
          : of({ preview: null as BillPreview | null, error: null as PharmacyError | null }),
      ),
    )
    .subscribe(({ preview, error }) => {
      this.preview.set(preview);
      this.previewError.set(error);
      this.previewing.set(false);
      this.syncPayment();
    });

  private readonly patientTerms = new Subject<string>();
  private readonly patientSubscription = this.patientTerms
    .pipe(
      debounceTime(300),
      switchMap((term) =>
        term.length < 2
          ? of([] as PatientOption[])
          : this.http
              .get<any>(ApiEndpoints.PATIENT.GET(1, 8, encodeURIComponent(term)), { context: new HttpContext().set(SKIP_LOADER, true) })
              .pipe(
                map((response) =>
                  ((response?.dataList ?? []) as any[]).map((p) => ({ userId: String(p.userId ?? ''), fullName: String(p.fullName ?? ''), phone: String(p.phone ?? '') })),
                ),
                catchError(() => of([] as PatientOption[])),
              ),
      ),
    )
    .subscribe((results) => {
      this.patientResults.set(results.filter((p) => p.userId));
      this.patientOpen.set(this.patientTerm().trim().length >= 2);
    });

  constructor() {
    // Stock and prices belong to a location, so a cart cannot be carried to another one.
    let first = true;
    effect(() => {
      this.ctx.locationId();
      untracked(() => {
        if (!first && this.cart().length > 0) {
          this.cart.set([]);
          this.toast.info('The cart was cleared because the location changed.');
        }
        first = false;
        this.refresh();
      });
    });
  }

  ngOnDestroy(): void {
    this.previewSubscription.unsubscribe();
    this.patientSubscription.unsubscribe();
  }

  // ------------------------------------------------------------------ cart

  add(medicine: MedicineSearchResult): void {
    if (!medicine.hasSellableStock) {
      this.toast.warning(`${medicine.medicineName} is out of stock at this location.`);
      return;
    }
    const existing = this.cart().find((line) => line.medicine.medicineId === medicine.medicineId);
    if (existing) {
      existing.quantity = (toNumber(existing.quantity) ?? 0) + 1;
      this.cart.update((lines) => [...lines]);
    } else {
      const units = medicine.sellableUnits ?? [];
      const unit = units.find((u) => u.isBaseUnit) ?? units[0];
      this.cart.update((lines) => [...lines, { medicine, unitId: unit?.id ?? null, quantity: 1, discountPercent: null }]);
    }
    this.refresh();
  }

  remove(index: number): void {
    this.cart.update((lines) => lines.filter((_, i) => i !== index));
    this.refresh();
  }

  /** True when every line has a usable quantity, so the cart can be priced. */
  cartValid(): boolean {
    return this.cart().length > 0 && this.cart().every((line) => (toNumber(line.quantity) ?? 0) > 0);
  }

  /** Asks the server to price the cart again. Called after every change to it. */
  refresh(): void {
    this.submitError.set(null);
    const request = this.cartValid() ? this.buildRequest() : null;
    this.previewing.set(request !== null);
    if (!request) {
      this.preview.set(null);
      this.previewError.set(null);
    }
    this.previewRequests.next(request);
  }

  /** The server's pricing of cart line `index`, when the preview on screen belongs to the current cart. */
  linePreview(index: number): BillLinePreview | null {
    const preview = this.preview();
    if (!preview || this.previewing() || preview.lines.length !== this.cart().length) return null;
    return preview.lines[index] ?? null;
  }

  needsPrescription(): boolean {
    return this.cart().some((line) => line.medicine.requiresPrescription) && !this.customer().prescriptionReference.trim();
  }

  // ------------------------------------------------------------------ customer

  onPatientInput(value: string): void {
    this.patientTerm.set(value);
    this.patientTerms.next(value.trim());
  }

  pickPatient(patient: PatientOption): void {
    this.patient.set(patient);
    this.customer.update((c) => ({ ...c, name: patient.fullName, phone: patient.phone }));
    this.patientTerm.set('');
    this.patientResults.set([]);
    this.patientOpen.set(false);
  }

  clearPatient(): void {
    this.patient.set(null);
  }

  // ------------------------------------------------------------------ payments

  private syncPayment(): void {
    const total = this.preview()?.totals.grandTotal;
    if (this.paymentsEdited || total === undefined) return;
    const rows = this.payments();
    this.payments.set([{ paymentMode: rows[0]?.paymentMode ?? 'CASH', amount: total, reference: rows[0]?.reference ?? '' }]);
  }

  paymentEdited(): void {
    this.paymentsEdited = true;
  }

  addPayment(): void {
    this.paymentsEdited = true;
    const balance = this.balance();
    this.payments.update((rows) => [...rows, { paymentMode: 'UPI', amount: balance > 0 ? balance : null, reference: '' }]);
  }

  removePayment(index: number): void {
    this.payments.update((rows) => rows.filter((_, i) => i !== index));
    if (this.payments().length === 0) {
      this.paymentsEdited = false;
      this.payments.set([{ paymentMode: 'CASH', amount: null, reference: '' }]);
      this.syncPayment();
    }
  }

  paid(): number {
    return round2(this.payments().reduce((sum, row) => sum + (toNumber(row.amount) ?? 0), 0));
  }

  /** Amount still to be collected (negative when the payments exceed the total). */
  balance(): number {
    return round2((this.preview()?.totals.grandTotal ?? 0) - this.paid());
  }

  // ------------------------------------------------------------------ bill

  private buildRequest(): BillRequest {
    const customer = this.customer();
    return {
      pharmacyLocationId: this.ctx.locationId() ?? 0,
      patientId: this.patient()?.userId ?? null,
      customerName: textOrNull(customer.name),
      customerPhone: textOrNull(customer.phone),
      prescriptionReference: textOrNull(customer.prescriptionReference),
      notes: textOrNull(customer.notes),
      items: this.cart().map((line) => ({
        medicineId: line.medicine.medicineId,
        quantity: toNumber(line.quantity) ?? 0,
        unitId: line.unitId ? Number(line.unitId) : null,
        discountPercent: toNumber(line.discountPercent),
      })),
      payments: [],
    };
  }

  canSubmit(): boolean {
    const preview = this.preview();
    return !!preview && preview.isFulfillable && !this.previewing() && !this.submitting() && this.cartValid() && this.balance() >= 0;
  }

  submit(): void {
    if (!this.canSubmit()) return;
    const request = this.buildRequest();
    request.payments = this.payments()
      .filter((row) => (toNumber(row.amount) ?? 0) > 0)
      .map((row) => ({ paymentMode: row.paymentMode, amount: round2(toNumber(row.amount) ?? 0), reference: textOrNull(row.reference) }));

    // Same bill sent again (double click, timeout, retry) keeps its key; any change gets a new one.
    const body = JSON.stringify(request);
    if (this.attempt?.body !== body) this.attempt = { body, key: newIdempotencyKey() };
    request.idempotencyKey = this.attempt.key;

    this.submitting.set(true);
    this.submitError.set(null);
    this.api.createBill(request).subscribe({
      next: (bill) => {
        this.submitting.set(false);
        this.completed.set(bill);
        this.toast.success(`Bill ${bill.billNumber} created.`);
      },
      error: (raw) => {
        const error = toPharmacyError(raw);
        this.submitting.set(false);
        this.submitError.set(error);
        // Someone else sold the stock meanwhile: show what is available now.
        if (error.is('INSUFFICIENT_STOCK')) this.refresh();
      },
    });
  }

  shortages(): StockShortage[] {
    const fromPreview = this.preview()?.shortages ?? [];
    if (fromPreview.length) return fromPreview;
    const details = this.submitError()?.details as { shortages?: StockShortage[] } | null;
    return details?.shortages ?? [];
  }

  print(bill: Bill): void {
    if (this.printing()) return;
    this.printing.set(true);
    this.invoices.print(bill.id).subscribe({
      next: () => this.printing.set(false),
      error: (error) => {
        this.printing.set(false);
        this.toast.error(toPharmacyError(error).fullMessage);
      },
    });
  }

  newSale(): void {
    this.completed.set(null);
    this.attempt = null;
    this.cart.set([]);
    this.customer.set({ name: '', phone: '', prescriptionReference: '', notes: '' });
    this.patient.set(null);
    this.paymentsEdited = false;
    this.payments.set([{ paymentMode: 'CASH', amount: null, reference: '' }]);
    this.refresh();
    setTimeout(() => this.searchBox()?.focus());
  }
}
