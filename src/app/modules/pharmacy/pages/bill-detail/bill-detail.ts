import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ToastService } from '../../../../shared/services/toast-service';
import {
  Bill,
  BillItem,
  DISPOSITION_LABELS,
  PAYMENT_MODES,
  Refund,
  RefundRequest,
  StockDisposition,
} from '../../models/pharmacy.models';
import { PharmacyAccessService } from '../../services/pharmacy-access-service';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { PharmacyInvoiceService } from '../../services/pharmacy-invoice-service';
import { newIdempotencyKey, round2, statusBadge, textOrNull, toNumber } from '../../services/pharmacy-utils';

type Panel = 'payment' | 'cancel' | 'refund' | null;

interface RefundLine {
  item: BillItem;
  quantity: number | null;
  disposition: StockDisposition;
  remarks: string;
}

/**
 * One bill (route: /pharmacy/billing/:id): items with the batches they were sold from, payments,
 * refunds, invoice printing, and the follow-up actions: collect a payment, cancel the bill, refund items.
 */
@Component({
  selector: 'app-pharmacy-bill-detail',
  standalone: false,
  templateUrl: './bill-detail.html',
})
export class BillDetail implements OnInit {
  private readonly api = inject(PharmacyApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly invoices = inject(PharmacyInvoiceService);
  readonly access = inject(PharmacyAccessService);
  readonly badge = statusBadge;
  readonly paymentModes = PAYMENT_MODES;
  readonly dispositions = Object.entries(DISPOSITION_LABELS) as [StockDisposition, string][];
  readonly dispositionLabels = DISPOSITION_LABELS;

  private id = 0;
  readonly bill = signal<Bill | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<PharmacyError | null>(null);

  readonly refunds = signal<Refund[]>([]);
  /** Refund whose items are shown, loaded from the refund details endpoint. */
  readonly openRefund = signal<Refund | null>(null);

  readonly panel = signal<Panel>(null);
  readonly busy = signal(false);
  readonly error = signal<PharmacyError | null>(null);
  readonly printing = signal(false);

  readonly payment = signal({ paymentMode: 'CASH', amount: null as number | null, reference: '' });
  readonly cancellation = signal({ reason: '', stockDisposition: 'ReturnToSaleable' as StockDisposition });
  readonly refund = signal({ reason: '', refundMode: 'CASH', refundReference: '', lines: [] as RefundLine[] });
  /** Key of the refund being created, with the request it belongs to: an identical retry reuses the key. */
  private refundAttempt: { body: string; key: string } | null = null;

  readonly isCancelled = computed(() => this.bill()?.status === 'Cancelled');
  readonly canCollect = computed(() => {
    const bill = this.bill();
    return !!bill && bill.status !== 'Cancelled' && bill.balanceAmount > 0 && this.access.can('Pharmacy.Billing.Create');
  });
  /** A bill can be cancelled as a whole only while nothing on it has been refunded. */
  readonly canCancel = computed(() => this.bill()?.status === 'Posted' && this.access.can('Pharmacy.Billing.Cancel'));
  readonly canRefund = computed(() => {
    const bill = this.bill();
    return (
      !!bill && bill.status !== 'Cancelled' && this.access.can('Pharmacy.Refunds.Manage') && (bill.items ?? []).some((i) => i.refundableQtyBaseUnits > 0)
    );
  });

  ngOnInit(): void {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.getBill(this.id).subscribe({
      next: (bill) => {
        this.bill.set(bill);
        this.loading.set(false);
        this.loadRefunds();
      },
      error: (error) => {
        this.loadError.set(toPharmacyError(error));
        this.loading.set(false);
      },
    });
  }

  private loadRefunds(): void {
    if (!this.access.can('Pharmacy.Refunds.Manage') || (this.bill()?.refundedAmount ?? 0) <= 0) {
      this.refunds.set([]);
      return;
    }
    this.api.getRefunds({ billId: this.id, page: 1, pageSize: 100 }).subscribe({
      next: (result) => this.refunds.set(result.items),
      error: () => this.refunds.set([]),
    });
  }

  toggleRefund(refund: Refund): void {
    if (this.openRefund()?.id === refund.id) {
      this.openRefund.set(null);
      return;
    }
    this.api.getRefund(refund.id).subscribe({
      next: (details) => this.openRefund.set(details),
      error: (error) => this.toast.error(toPharmacyError(error).fullMessage),
    });
  }

  print(): void {
    if (this.printing()) return;
    this.printing.set(true);
    this.invoices.print(this.id).subscribe({
      next: () => this.printing.set(false),
      error: (error) => {
        this.printing.set(false);
        this.toast.error(toPharmacyError(error).fullMessage);
      },
    });
  }

  open(panel: Panel): void {
    const bill = this.bill();
    if (!bill) return;
    this.error.set(null);
    if (panel === 'payment') this.payment.set({ paymentMode: 'CASH', amount: bill.balanceAmount, reference: '' });
    if (panel === 'cancel') this.cancellation.set({ reason: '', stockDisposition: 'ReturnToSaleable' });
    if (panel === 'refund') {
      this.refundAttempt = null;
      this.refund.set({
        reason: '', refundMode: 'CASH', refundReference: '',
        lines: (bill.items ?? [])
          .filter((item) => item.refundableQtyBaseUnits > 0)
          .map((item) => ({ item, quantity: null, disposition: 'ReturnToSaleable', remarks: '' })),
      });
    }
    this.panel.set(panel);
  }

  // ------------------------------------------------------------------ payment

  savePayment(): void {
    const form = this.payment();
    const amount = toNumber(form.amount) ?? 0;
    if (this.busy() || amount <= 0) return;
    this.start();
    this.api.addPayment(this.id, { paymentMode: form.paymentMode, amount: round2(amount), reference: textOrNull(form.reference) }).subscribe({
      next: () => this.done('Payment recorded.'),
      error: (error) => this.fail(error),
    });
  }

  // ------------------------------------------------------------------ cancel

  saveCancellation(): void {
    const form = this.cancellation();
    if (this.busy() || !form.reason.trim()) return;
    if (!window.confirm('Cancel this bill? Its payments are reversed and the stock is handled as selected. This cannot be undone.')) return;
    this.start();
    this.api.cancelBill(this.id, { reason: form.reason.trim(), stockDisposition: form.stockDisposition }).subscribe({
      next: () => this.done('Bill cancelled.'),
      error: (error) => this.fail(error),
    });
  }

  // ------------------------------------------------------------------ refund

  /** Value of the quantity being refunded on a line, in proportion to what was charged for it. */
  refundAmount(line: RefundLine): number {
    const quantity = toNumber(line.quantity) ?? 0;
    if (quantity <= 0 || line.item.quantityBaseUnits <= 0) return 0;
    return round2((line.item.lineTotal / line.item.quantityBaseUnits) * quantity);
  }

  refundTotal(): number {
    return round2(this.refund().lines.reduce((sum, line) => sum + this.refundAmount(line), 0));
  }

  refundAll(): void {
    for (const line of this.refund().lines) line.quantity = line.item.refundableQtyBaseUnits;
    this.refund.update((r) => ({ ...r }));
  }

  saveRefund(): void {
    const form = this.refund();
    if (this.busy()) return;
    const lines = form.lines.filter((line) => (toNumber(line.quantity) ?? 0) > 0);
    if (lines.length === 0) {
      this.toast.error('Enter the quantity to refund for at least one item.');
      return;
    }
    const over = lines.find((line) => (toNumber(line.quantity) ?? 0) > line.item.refundableQtyBaseUnits);
    if (over) {
      this.toast.error(`${over.item.medicineName}: at most ${over.item.refundableQtyBaseUnits} can be refunded.`);
      return;
    }

    const request: RefundRequest = {
      billId: this.id,
      reason: form.reason.trim(),
      refundMode: form.refundMode,
      refundReference: textOrNull(form.refundReference),
      items: lines.map((line) => ({
        billItemId: line.item.id,
        quantityBaseUnits: toNumber(line.quantity) ?? 0,
        stockDisposition: line.disposition,
        remarks: textOrNull(line.remarks),
      })),
    };
    const body = JSON.stringify(request);
    if (this.refundAttempt?.body !== body) this.refundAttempt = { body, key: newIdempotencyKey() };
    request.idempotencyKey = this.refundAttempt.key;

    this.start();
    this.api.createRefund(request).subscribe({
      next: (refund) => this.done(`Refund ${refund.refundNumber} of ₹${refund.totalAmount.toFixed(2)} recorded.`),
      error: (error) => this.fail(error),
    });
  }

  // ------------------------------------------------------------------ plumbing

  private start(): void {
    this.busy.set(true);
    this.error.set(null);
  }

  private done(message: string): void {
    this.busy.set(false);
    this.panel.set(null);
    this.openRefund.set(null);
    this.toast.success(message);
    this.load();
  }

  private fail(error: unknown): void {
    this.busy.set(false);
    this.error.set(toPharmacyError(error));
  }
}
