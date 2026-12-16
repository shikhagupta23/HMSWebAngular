import { Component, inject, Input, OnChanges, SimpleChanges, signal } from '@angular/core';
import { ToastService } from '../../../../../../shared/services/toast-service';
import {
  ClinicalFormSittingEntry,
  ClinicalFormSubmissionSittingsSummary,
  FormPackageTreatment,
  SubmissionPackageSelection,
} from '../../models/clinical-forms.models';
import { ClinicalFormSittingService } from '../../services/clinical-form-sitting.service';
import { toClinicalFormsError } from '../../services/clinical-forms-error';
import { APPOINTMENT_CANCELLED, ClinicalFormsAppointment, sameId } from '../../services/clinical-forms-context-service';

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

@Component({
  selector: 'app-clinical-form-sittings-panel',
  standalone: false,
  templateUrl: './clinical-form-sittings-panel.html',
})
export class ClinicalFormSittingsPanel implements OnChanges {
  private readonly sittingService = inject(ClinicalFormSittingService);
  private readonly toast = inject(ToastService, { optional: true });

  @Input({ required: true }) submissionId!: string;
  @Input() selectedPackage: SubmissionPackageSelection | null = null;
  @Input() appointments: ClinicalFormsAppointment[] = [];
  @Input() defaultAppointmentId: string | null = null;
  @Input() canEdit = false;
  @Input() contextBlocked = false;

  readonly summary = signal<ClinicalFormSubmissionSittingsSummary | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly showPaymentForm = signal(false);
  readonly deletingEntryId = signal<string | null>(null);
  deleteReason = '';

  readonly paymentModes = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

  // Add sitting form model
  sittingNumber = 1;
  treatmentDate = todayIsoDate();
  appointmentId = '';
  workDone = '';
  planItemKey = '';
  remarks = '';
  chargeAmount = 0;
  paidAmount = 0;
  paymentMode = 'Cash';

  // Balance installment payment model
  installmentAmount = 0;
  installmentMode = 'Cash';

  private loadedSubmissionId: string | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['submissionId'] && this.submissionId && this.submissionId !== this.loadedSubmissionId) {
      this.loadedSubmissionId = this.submissionId;
      this.load();
    }
    if (changes['defaultAppointmentId'] || changes['appointments']) {
      this.syncDefaultAppointment();
    }
    if (changes['selectedPackage'] && this.summary()) {
      this.applySummaryDefaults(this.summary()!);
    }
  }

  load(): void {
    if (!this.submissionId) return;
    this.loading.set(true);
    this.error.set(null);
    this.sittingService.getSubmissionSittings(this.submissionId).subscribe({
      next: (summary) => {
        this.loading.set(false);
        this.summary.set(summary);
        this.applySummaryDefaults(summary);
        this.syncDefaultAppointment();
      },
      error: (raw) => {
        this.loading.set(false);
        this.error.set(toClinicalFormsError(raw).message);
      },
    });
  }

  activeAppointments(): ClinicalFormsAppointment[] {
    return (this.appointments ?? []).filter((a) => a.status !== APPOINTMENT_CANCELLED);
  }

  effectivePricingMode(): string | null {
    const raw = this.summary()?.pricingMode ?? this.selectedPackage?.pricingMode ?? null;
    return raw ? String(raw).toLowerCase() : null;
  }

  effectivePackageName(): string | null {
    return this.summary()?.packageName ?? this.selectedPackage?.packageName ?? null;
  }

  effectivePlannedSittings(): number {
    return Number(this.summary()?.plannedSittings ?? this.selectedPackage?.sittings ?? 0);
  }

  effectiveTreatments(): FormPackageTreatment[] {
    const fromSummary = this.summary()?.treatments ?? [];
    return fromSummary.length > 0 ? fromSummary : (this.selectedPackage?.treatments ?? []);
  }

  pickTreatment(tr: FormPackageTreatment): void {
    const label = (tr.label || tr.fieldLabel || '').trim();
    if (!label) return;
    this.planItemKey = tr.key || tr.optionValue || label;
    if (!this.workDone.trim()) {
      this.workDone = label;
    } else if (!this.workDone.toLowerCase().includes(label.toLowerCase())) {
      this.workDone = `${this.workDone.trim()}, ${label}`;
    }
  }

  exceedsPlannedSittings(): boolean {
    const planned = this.effectivePlannedSittings();
    return planned > 0 && this.sittingNumber > planned;
  }

  canWrite(): boolean {
    return this.canEdit && !this.contextBlocked && !this.saving();
  }

  addSitting(): void {
    if (!this.canWrite() || !this.submissionId) return;
    const trimmedWork = this.workDone.trim();
    if (!trimmedWork) {
      this.error.set('Please enter work done / sitting note.');
      return;
    }
    if (this.sittingNumber < 1) {
      this.error.set('Sitting number must be 1 or more.');
      return;
    }
    const charge = Math.max(0, Number(this.chargeAmount) || 0);
    const paid = Math.max(0, Number(this.paidAmount) || 0);
    if (charge < 0 || paid < 0) {
      this.error.set('Charge and paid amounts cannot be negative.');
      return;
    }

    const addedNo = Math.floor(Number(this.sittingNumber));
    this.saving.set(true);
    this.error.set(null);

    this.sittingService
      .addSubmissionSitting(this.submissionId, {
        treatmentDate: this.treatmentDate ? `${this.treatmentDate}T00:00:00` : null,
        appointmentId: this.appointmentId || null,
        sittingNumber: addedNo,
        workDone: trimmedWork,
        remarks: this.remarks.trim() || null,
        planItemKey: this.planItemKey.trim() || null,
        chargeAmount: charge,
        paidAmount: paid,
        paymentMode: paid > 0 ? this.paymentMode : null,
      })
      .subscribe({
        next: (summary) => {
          this.saving.set(false);
          this.summary.set(summary);
          this.workDone = '';
          this.remarks = '';
          this.planItemKey = '';
          this.applySummaryDefaults(summary);
          this.toast?.success(`Sitting #${addedNo} recorded.`);
        },
        error: (raw) => {
          this.saving.set(false);
          const err = toClinicalFormsError(raw);
          this.error.set(err.errors[0]?.message || err.message);
        },
      });
  }

  togglePaymentForm(): void {
    const sum = this.summary();
    this.installmentAmount = Math.max(0, Number(sum?.remainingBalance ?? 0));
    this.showPaymentForm.update((v) => !v);
    this.error.set(null);
  }

  recordInstallmentPayment(): void {
    if (!this.canWrite() || !this.submissionId) return;
    const amount = Number(this.installmentAmount) || 0;
    if (amount <= 0) {
      this.error.set('Payment amount must be greater than zero.');
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.sittingService
      .recordSittingPayment(this.submissionId, {
        invoiceId: this.summary()?.packageInvoiceId ?? null,
        paidAmount: amount,
        paymentMode: this.installmentMode || 'Cash',
      })
      .subscribe({
        next: (summary) => {
          this.saving.set(false);
          this.summary.set(summary);
          this.showPaymentForm.set(false);
          this.applySummaryDefaults(summary);
          this.toast?.success('Payment recorded.');
        },
        error: (raw) => {
          this.saving.set(false);
          const err = toClinicalFormsError(raw);
          this.error.set(err.errors[0]?.message || err.message);
        },
      });
  }

  startDelete(entry: ClinicalFormSittingEntry): void {
    this.deletingEntryId.set(entry.id);
    this.deleteReason = '';
    this.error.set(null);
  }

  cancelDelete(): void {
    this.deletingEntryId.set(null);
    this.deleteReason = '';
  }

  confirmDelete(entry: ClinicalFormSittingEntry): void {
    if (!this.canWrite()) return;
    if (!this.deleteReason.trim()) {
      this.error.set('Please enter a reason to remove this sitting entry.');
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.sittingService
      .deleteSubmissionSitting(entry.id, { reason: this.deleteReason.trim() })
      .subscribe({
        next: (summary) => {
          this.saving.set(false);
          this.deletingEntryId.set(null);
          this.deleteReason = '';
          this.summary.set(summary);
          this.applySummaryDefaults(summary);
          this.toast?.success(`Sitting #${entry.sittingNumber} removed.`);
        },
        error: (raw) => {
          this.saving.set(false);
          const err = toClinicalFormsError(raw);
          this.error.set(err.errors[0]?.message || err.message);
        },
      });
  }

  private applySummaryDefaults(sum: ClinicalFormSubmissionSittingsSummary | null | undefined): void {
    if (!sum) return;
    this.sittingNumber = Math.max(1, sum.nextSittingNumber || 1);
    const mode = (sum.pricingMode ?? this.selectedPackage?.pricingMode ?? '').toString().toLowerCase();

    if (mode === 'package') {
      if (!sum.packageInvoiceId) {
        const pkgPrice = Number(sum.packagePrice || this.selectedPackage?.price || 0);
        this.chargeAmount = pkgPrice;
        this.paidAmount = pkgPrice;
      } else {
        this.chargeAmount = 0;
        this.paidAmount = 0;
      }
    } else if (mode === 'sitting') {
      const unitPrice = Number(
        sum.perSittingPrice ?? this.selectedPackage?.perSittingPrice ?? this.selectedPackage?.price ?? 0,
      );
      this.chargeAmount = unitPrice;
      this.paidAmount = unitPrice;
    } else {
      this.chargeAmount = 0;
      this.paidAmount = 0;
    }

    this.installmentAmount = Math.max(0, Number(sum.remainingBalance ?? 0));
  }

  private syncDefaultAppointment(): void {
    const active = this.activeAppointments();
    if (this.defaultAppointmentId) {
      const match = active.find((a) => sameId(a.appointmentId, this.defaultAppointmentId));
      if (match) {
        this.appointmentId = match.appointmentId;
        return;
      }
    }
    if (!this.appointmentId && active.length > 0) {
      this.appointmentId = active[0].appointmentId;
    }
  }
}
