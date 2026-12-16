import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { of, throwError } from 'rxjs';
import { ClinicalFormRendererModule } from '../clinical-form-renderer-module';
import { ClinicalFormSittingsPanel } from './clinical-form-sittings-panel';
import { ClinicalFormSittingService } from '../../services/clinical-form-sitting.service';
import { ClinicalFormSubmissionSittingsSummary } from '../../models/clinical-forms.models';
import { ToastService } from '../../../../../../shared/services/toast-service';

describe('ClinicalFormSittingsPanel', () => {
  let fixture: ComponentFixture<ClinicalFormSittingsPanel>;
  let component: ClinicalFormSittingsPanel;
  let sittingService: jasmine.SpyObj<ClinicalFormSittingService>;
  let toast: jasmine.SpyObj<ToastService>;

  const basePackageSummary = (overrides: Partial<ClinicalFormSubmissionSittingsSummary> = {}): ClinicalFormSubmissionSittingsSummary => ({
    submissionId: 'sub-1',
    patientId: 'p-1',
    templateId: 'tpl-1',
    pricingMode: 'package',
    packageId: 'pkg-gold',
    packageName: 'Gold Package',
    packagePrice: 12000,
    perSittingPrice: null,
    plannedSittings: 4,
    completedSittings: 0,
    nextSittingNumber: 1,
    totalBilled: 0,
    totalPaid: 0,
    remainingBalance: 0,
    packageInvoiceId: null,
    packageInvoiceNo: null,
    treatments: [{ key: 't1', label: 'PRP Session' }],
    sittings: [],
    ...overrides,
  });

  async function renderPanel(summary: ClinicalFormSubmissionSittingsSummary, canEdit = true) {
    sittingService = jasmine.createSpyObj<ClinicalFormSittingService>(
      'ClinicalFormSittingService',
      ['getSubmissionSittings', 'addSubmissionSitting', 'recordSittingPayment', 'deleteSubmissionSitting'],
    );
    sittingService.getSubmissionSittings.and.returnValue(of(summary));
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning', 'info']);

    await TestBed.configureTestingModule({
      imports: [ClinicalFormRendererModule],
      providers: [
        provideZonelessChangeDetection(),
        { provide: ClinicalFormSittingService, useValue: sittingService },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClinicalFormSittingsPanel);
    component = fixture.componentInstance;
    component.submissionId = summary.submissionId;
    component.canEdit = canEdit;
    component.appointments = [
      { appointmentId: 'appt-1', appointmentViewId: 101, appointmentDate: '2026-12-01T10:00:00Z', doctorName: 'Dr. Rao', status: 1 },
      { appointmentId: 'appt-2', appointmentViewId: 102, appointmentDate: '2026-12-10T10:00:00Z', doctorName: 'Dr. Rao', status: 1 },
    ];
    component.defaultAppointmentId = 'appt-2';
    component.ngOnChanges({
      submissionId: { previousValue: undefined, currentValue: summary.submissionId, firstChange: true, isFirstChange: () => true },
      defaultAppointmentId: { previousValue: undefined, currentValue: 'appt-2', firstChange: true, isFirstChange: () => true },
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('defaults Sitting #1 charge and paid amount to full PackagePrice and preselects follow-up appointment', async () => {
    await renderPanel(basePackageSummary());
    expect(component.sittingNumber).toBe(1);
    expect(component.chargeAmount).toBe(12000);
    expect(component.paidAmount).toBe(12000);
    expect(component.appointmentId).toBe('appt-2');
  });

  it('defaults Sitting #2 of billed Package to ₹0 charge and ₹0 paid', async () => {
    await renderPanel(
      basePackageSummary({
        completedSittings: 1,
        nextSittingNumber: 2,
        totalBilled: 12000,
        totalPaid: 7000,
        remainingBalance: 5000,
        packageInvoiceId: 'inv-1',
        packageInvoiceNo: 42,
      }),
    );
    expect(component.sittingNumber).toBe(2);
    expect(component.chargeAmount).toBe(0);
    expect(component.paidAmount).toBe(0);
    expect(component.installmentAmount).toBe(5000);
  });

  it('defaults Per-Sitting mode charge and paid amount to perSittingPrice', async () => {
    await renderPanel(
      basePackageSummary({
        pricingMode: 'sitting',
        packageId: 'sit-1',
        packageName: 'Laser Sitting',
        packagePrice: 6000,
        perSittingPrice: 1500,
        plannedSittings: 4,
        completedSittings: 1,
        nextSittingNumber: 2,
      }),
    );
    expect(component.sittingNumber).toBe(2);
    expect(component.chargeAmount).toBe(1500);
    expect(component.paidAmount).toBe(1500);
  });

  it('submits sitting entry with treatment chip and updates summary', async () => {
    await renderPanel(basePackageSummary());
    const updated = basePackageSummary({
      completedSittings: 1,
      nextSittingNumber: 2,
      totalBilled: 12000,
      totalPaid: 6000,
      remainingBalance: 6000,
      packageInvoiceId: 'inv-1',
      packageInvoiceNo: 10,
      sittings: [
        {
          id: 'e-1',
          submissionId: 'sub-1',
          patientId: 'p-1',
          appointmentId: 'appt-2',
          sittingNumber: 1,
          treatmentDate: '2026-12-16T00:00:00Z',
          workDone: 'PRP Session',
          chargeAmount: 12000,
          paidAmount: 6000,
          paymentMode: 'UPI',
          invoiceId: 'inv-1',
          invoiceNo: 10,
          createdAt: '2026-12-16T00:00:00Z',
          createdBy: 'u-1',
        },
      ],
    });
    sittingService.addSubmissionSitting.and.returnValue(of(updated));

    component.pickTreatment({ key: 't1', label: 'PRP Session' });
    component.paidAmount = 6000;
    component.paymentMode = 'UPI';
    component.addSitting();
    fixture.detectChanges();

    expect(sittingService.addSubmissionSitting).toHaveBeenCalledWith(
      'sub-1',
      jasmine.objectContaining({
        appointmentId: 'appt-2',
        sittingNumber: 1,
        workDone: 'PRP Session',
        chargeAmount: 12000,
        paidAmount: 6000,
        paymentMode: 'UPI',
      }),
    );
    expect(component.summary()?.completedSittings).toBe(1);
    expect(component.chargeAmount).toBe(0);
  });

  it('records balance installment payment against package invoice', async () => {
    await renderPanel(
      basePackageSummary({
        completedSittings: 1,
        nextSittingNumber: 2,
        totalBilled: 12000,
        totalPaid: 7000,
        remainingBalance: 5000,
        packageInvoiceId: 'inv-1',
        packageInvoiceNo: 10,
      }),
    );

    const paidSummary = basePackageSummary({
      completedSittings: 1,
      nextSittingNumber: 2,
      totalBilled: 12000,
      totalPaid: 12000,
      remainingBalance: 0,
      packageInvoiceId: 'inv-1',
      packageInvoiceNo: 10,
    });
    sittingService.recordSittingPayment.and.returnValue(of(paidSummary));

    component.installmentAmount = 5000;
    component.installmentMode = 'Card';
    component.recordInstallmentPayment();

    expect(sittingService.recordSittingPayment).toHaveBeenCalledWith('sub-1', {
      invoiceId: 'inv-1',
      paidAmount: 5000,
      paymentMode: 'Card',
    });
    expect(component.summary()?.remainingBalance).toBe(0);
  });

  it('requires delete reason and shows inline error if api fails', async () => {
    await renderPanel(
      basePackageSummary({
        completedSittings: 1,
        nextSittingNumber: 2,
        sittings: [
          {
            id: 'e-1',
            submissionId: 'sub-1',
            patientId: 'p-1',
            sittingNumber: 1,
            treatmentDate: '2026-12-16T00:00:00Z',
            workDone: 'PRP Session',
            chargeAmount: 0,
            paidAmount: 0,
            createdAt: '2026-12-16T00:00:00Z',
            createdBy: 'u-1',
          },
        ],
      }),
    );

    component.startDelete(component.summary()!.sittings[0]);
    component.confirmDelete(component.summary()!.sittings[0]);
    expect(sittingService.deleteSubmissionSitting).not.toHaveBeenCalled();
    expect(component.error()).toContain('reason');

    sittingService.deleteSubmissionSitting.and.returnValue(throwError(() => new Error('Delete failed')));
    component.deleteReason = 'Duplicate entry';
    component.confirmDelete(component.summary()!.sittings[0]);
    expect(component.error()).toBeTruthy();
  });
});
