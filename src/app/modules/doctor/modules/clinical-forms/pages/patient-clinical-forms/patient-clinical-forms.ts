import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ToastService } from '../../../../../../shared/services/toast-service';
import { ClinicalFormsApiService } from '../../services/clinical-forms-api-service';
import { ClinicalFormsAccessService } from '../../services/clinical-forms-access-service';
import { ClinicalFormPackageService } from '../../services/clinical-form-package.service';
import { ClinicalFormsError, toClinicalFormsError } from '../../services/clinical-forms-error';
import {
  APPOINTMENT_CANCELLED,
  ClinicalFormsAppointment,
  ClinicalFormsContextService,
  ClinicalFormsPatient,
  appointmentStatusText,
  sameId,
} from '../../services/clinical-forms-context-service';
import { ClinicalFormPackageTier, ClinicalFormSubmissionSummary, EnabledClinicalForm, SubmissionStatus } from '../../models/clinical-forms.models';

/**
 * Patient clinical forms (route: /clinical-forms/patients/:patientId?appointmentId=…), in two modes:
 * - Visit (opened from Today's / All Appointments with an appointmentId): forms are filled here, always
 *   linked to that appointment.
 * - Form history (opened from the patient page, no appointment): read-only list of the patient's
 *   submitted forms. New forms are not started here; drafts not linked to a visit can still be finished.
 *
 * The patient is authorized by the server (getPatientSubmissions returns 404 for a patient outside the
 * user's hospital); duplicates per appointment + form are rejected by the server (409) and surfaced here.
 */
@Component({
  selector: 'app-patient-clinical-forms',
  standalone: false,
  templateUrl: './patient-clinical-forms.html',
})
export class PatientClinicalForms implements OnInit {
  private readonly api = inject(ClinicalFormsApiService);
  private readonly packageService = inject(ClinicalFormPackageService, { optional: true });
  private readonly context = inject(ClinicalFormsContextService);
  private readonly accessService = inject(ClinicalFormsAccessService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly Status = SubmissionStatus;
  readonly statusText = appointmentStatusText;

  readonly patientId = signal('');
  readonly patient = signal<ClinicalFormsPatient | null>(null);
  readonly appointments = signal<ClinicalFormsAppointment[]>([]);
  readonly forms = signal<EnabledClinicalForm[]>([]);
  readonly packagesByTemplate = signal<Record<string, ClinicalFormPackageTier[]>>({});
  readonly submissions = signal<ClinicalFormSubmissionSummary[]>([]);
  readonly selectedAppointmentId = signal<string | null>(null);
  readonly includeVoided = signal(false);

  readonly loading = signal(true);
  readonly loadError = signal<ClinicalFormsError | null>(null);
  /** Requested appointment that is not one of this patient's (bookable) appointments. */
  readonly contextError = signal<string | null>(null);
  readonly creating = signal<string | null>(null);
  readonly createError = signal<string | null>(null);

  readonly canStart = computed(() => this.accessService.access().permissions.includes('FillPatientForms'));
  /** Opened for a visit: forms are filled for this appointment only. */
  readonly visitMode = computed(() => !!this.selectedAppointmentId());
  readonly selectedAppointment = computed(() =>
    this.appointments().find((a) => sameId(a.appointmentId, this.selectedAppointmentId())) ?? null);
  /** Where "back" goes in visit mode: today's list for today's visits, otherwise all appointments. */
  readonly appointmentsLink = computed(() => {
    const date = this.selectedAppointment()?.appointmentDate;
    const isToday = !!date && new Date(date).toDateString() === new Date().toDateString();
    return isToday ? '/appointment/todayappointments' : '/appointment/allappointments';
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.patientId.set(params.get('patientId') ?? '');
      this.load();
    });
  }

  load(): void {
    const patientId = this.patientId();
    this.loading.set(true);
    this.loadError.set(null);
    this.contextError.set(null);
    this.createError.set(null);

    const pkgObs = this.packageService
      ? this.packageService.getMyHospitalFormPackages().pipe(catchError(() => of(null)))
      : of(null);

    forkJoin({
      access: this.accessService.load(),
      submissions: this.api.getPatientSubmissions(patientId, { includeVoided: true }),
      forms: this.api.getEnabledForms(),
      patient: this.context.getPatient(patientId),
      appointments: this.context.getAppointments(patientId),
      packages: pkgObs,
    }).subscribe({
      next: ({ submissions, forms, patient, appointments, packages }) => {
        this.submissions.set(submissions.dataList ?? []);
        this.forms.set(forms ?? []);
        const pkgMap: Record<string, ClinicalFormPackageTier[]> = {};
        for (const cfg of packages?.configs ?? []) {
          const active = (cfg.effectivePackages ?? []).filter((p) => p.isActive);
          if (active.length > 0) pkgMap[cfg.templateId] = active;
        }
        this.packagesByTemplate.set(pkgMap);
        this.patient.set(patient);
        this.appointments.set(appointments);
        this.applyRequestedAppointment(this.route.snapshot.queryParamMap.get('appointmentId'));
        this.loading.set(false);
      },
      error: (error) => {
        this.loadError.set(toClinicalFormsError(error));
        this.loading.set(false);
      },
    });
  }

  /** Accepts an appointment from the entry point only if it is one of this patient's non-cancelled appointments. */
  private applyRequestedAppointment(requested: string | null): void {
    if (!requested) {
      this.selectedAppointmentId.set(null);
      return;
    }
    const match = this.appointments().find((a) => sameId(a.appointmentId, requested));
    if (!match) {
      this.selectedAppointmentId.set(null);
      this.contextError.set('The selected appointment does not belong to this patient. Choose one of the patient’s appointments.');
    } else if (match.status === APPOINTMENT_CANCELLED) {
      this.selectedAppointmentId.set(null);
      this.contextError.set('The selected appointment is cancelled. Forms cannot be started for it.');
    } else {
      this.selectedAppointmentId.set(match.appointmentId);
    }
  }

  /**
   * Visit mode: every form of this appointment (drafts included).
   * History mode: completed forms only (submitted / amended, voided on request); drafts are listed separately.
   */
  visibleSubmissions(): ClinicalFormSubmissionSummary[] {
    const appointmentId = this.selectedAppointmentId();
    return this.submissions().filter((s) => {
      if (s.status === SubmissionStatus.Voided && !this.includeVoided()) return false;
      if (appointmentId) return sameId(s.appointmentId, appointmentId);
      return s.status !== SubmissionStatus.Draft;
    });
  }

  /** History mode: drafts not linked to a visit (older records) can only be reached from here. */
  unlinkedDrafts(): ClinicalFormSubmissionSummary[] {
    return this.submissions().filter((s) => s.status === SubmissionStatus.Draft && !s.appointmentId);
  }

  /** History mode: drafts started for a visit are finished from the appointment lists. */
  visitDraftCount(): number {
    return this.submissions().filter((s) => s.status === SubmissionStatus.Draft && !!s.appointmentId).length;
  }

  /** The active (non-voided) submission of this form for the selected appointment, if any. */
  activeForAppointment(templateId: string): ClinicalFormSubmissionSummary | null {
    const appointmentId = this.selectedAppointmentId();
    if (!appointmentId) return null;
    return this.submissions().find((s) => s.templateId === templateId && s.status !== SubmissionStatus.Voided
      && sameId(s.appointmentId, appointmentId)) ?? null;
  }

  appointmentOf(appointmentId: string | null | undefined): ClinicalFormsAppointment | null {
    if (!appointmentId) return null;
    return this.appointments().find((a) => sameId(a.appointmentId, appointmentId)) ?? null;
  }

  start(form: EnabledClinicalForm): void {
    // Forms are only started for a visit.
    if (this.creating() || !this.selectedAppointmentId()) return;
    const existing = this.activeForAppointment(form.templateId);
    if (existing) {
      this.open(existing);
      return;
    }
    const appointmentId = this.selectedAppointmentId();
    this.creating.set(form.templateId);
    this.createError.set(null);
    this.api.createDraft(this.patientId(), { templateId: form.templateId, appointmentId }).subscribe({
      next: (submission) => {
        this.creating.set(null);
        this.toast.success('Draft created.');
        this.router.navigate(['/clinical-forms/submissions', submission.id], {
          queryParams: { patientId: this.patientId(), appointmentId: appointmentId ?? null },
        });
      },
      error: (raw) => {
        this.creating.set(null);
        const error = toClinicalFormsError(raw);
        if (error.isConflict) {
          // Someone already started this form for the appointment: refresh and offer the existing record.
          this.createError.set('This form has already been started for the selected appointment. Open the existing submission instead.');
          this.refreshSubmissions();
          return;
        }
        this.createError.set(error.errors[0]?.message ?? error.message);
      },
    });
  }

  open(submission: ClinicalFormSubmissionSummary): void {
    this.router.navigate(['/clinical-forms/submissions', submission.id], {
      queryParams: { patientId: this.patientId(), appointmentId: submission.appointmentId ?? null },
    });
  }

  /**
   * Opens a submitted/amended form while carrying the patient's current follow-up visit appointment
   * via `visitAppointmentId` so the sitting panel defaults to today's visit without triggering context mismatch.
   */
  openForSitting(submission: ClinicalFormSubmissionSummary): void {
    const visitAppointmentId = this.selectedAppointmentId();
    this.router.navigate(['/clinical-forms/submissions', submission.id], {
      queryParams: {
        patientId: this.patientId(),
        appointmentId: submission.appointmentId ?? null,
        ...(visitAppointmentId ? { visitAppointmentId } : {}),
      },
    });
  }

  /** Submitted/amended forms from earlier visits that have a selected package or per-sitting plan. */
  ongoingOtherVisitPlans(): ClinicalFormSubmissionSummary[] {
    const appointmentId = this.selectedAppointmentId();
    if (!appointmentId) return [];
    return this.submissions().filter(
      (s) =>
        (s.status === SubmissionStatus.Submitted || s.status === SubmissionStatus.Amended) &&
        !sameId(s.appointmentId, appointmentId) &&
        !!s.selectedPackage?.packageId,
    );
  }

  private refreshSubmissions(): void {
    this.api.getPatientSubmissions(this.patientId(), { includeVoided: true }).subscribe({
      next: (result) => this.submissions.set(result.dataList ?? []),
      error: () => undefined,
    });
  }
}
