import { Component, OnInit, inject, signal } from '@angular/core';
import {
  BillPaymentStatus,
  BillStatus,
  MedicineSaleHistory,
  MedicineSalesBreakdown,
  MedicineSalesSummary,
} from '../../models/pharmacy.models';
import { PagedList } from '../../services/paged-list';
import { PharmacyAccessService } from '../../services/pharmacy-access-service';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { daysAgo, statusBadge, today } from '../../services/pharmacy-utils';

type SummaryTab = 'medicine' | 'location' | 'daily';

/** Medicine sales history & breakdown report (route: /pharmacy/reports/medicine-sales). */
@Component({
  selector: 'app-pharmacy-medicine-sales-report',
  standalone: false,
  templateUrl: './medicine-sales-report.html',
})
export class MedicineSalesReport implements OnInit {
  private readonly api = inject(PharmacyApiService);
  readonly ctx = inject(PharmacyContextService);
  readonly access = inject(PharmacyAccessService);
  readonly badge = statusBadge;

  readonly locationId = signal<number | null>(null);
  readonly from = signal(daysAgo(30));
  readonly to = signal(today());
  readonly billStatus = signal<BillStatus | ''>('');
  readonly paymentStatus = signal<BillPaymentStatus | ''>('');
  readonly includeCancelled = signal(false);
  readonly term = signal('');
  readonly selectedMedicine = signal<{ id: number; name: string } | null>(null);

  readonly summaryTab = signal<SummaryTab>('medicine');
  readonly summary = signal<MedicineSalesSummary | null>(null);
  readonly summaryLoading = signal(false);
  readonly summaryError = signal<PharmacyError | null>(null);

  readonly list = new PagedList<MedicineSaleHistory>((page, pageSize) =>
    this.api.getMedicineSales({
      locationId: this.locationId(),
      medicineId: this.selectedMedicine()?.id ?? null,
      billStatus: this.billStatus() || null,
      paymentStatus: this.paymentStatus() || null,
      includeCancelled: this.includeCancelled(),
      from: this.from() || null,
      to: this.to() || null,
      term: this.term().trim() || undefined,
      page,
      pageSize,
    }),
  );

  ngOnInit(): void {
    this.search();
  }

  onLocationChange(value: string): void {
    this.locationId.set(value ? Number(value) : null);
    this.search();
  }

  search(): void {
    this.loadSummary();
    this.list.load(1);
  }

  loadSummary(): void {
    this.summaryLoading.set(true);
    this.summaryError.set(null);
    this.api
      .getMedicineSalesSummary({
        locationId: this.locationId(),
        medicineId: this.selectedMedicine()?.id ?? null,
        from: this.from() || null,
        to: this.to() || null,
        top: 20,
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

  filterByMedicine(m: MedicineSalesBreakdown): void {
    this.selectedMedicine.set({ id: m.medicineId, name: m.medicineName });
    this.search();
  }

  clearMedicineFilter(): void {
    this.selectedMedicine.set(null);
    this.search();
  }
}
