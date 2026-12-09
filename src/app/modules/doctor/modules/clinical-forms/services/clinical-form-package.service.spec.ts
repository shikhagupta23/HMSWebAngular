import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../auth/services/auth-service';
import { HAIR_AND_SCALP_HISTORY_V1 } from '../testing/hair-and-scalp-history-v1.definition';
import {
  ClinicalFormPackageService,
  extractFormTreatmentOptions,
} from './clinical-form-package.service';
import { ClinicalFormsError } from './clinical-forms-error';

describe('ClinicalFormPackageService', () => {
  let service: ClinicalFormPackageService;
  let http: HttpTestingController;
  let hospitalId = 'hosp-1';

  beforeEach(() => {
    localStorage.removeItem('hms_clinical_form_tier_packages_v1');
    hospitalId = 'hosp-1';
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getUser: () => ({ hospitalId }) } },
      ],
    });
    service = TestBed.inject(ClinicalFormPackageService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem('hms_clinical_form_tier_packages_v1');
  });

  it('extracts treatment options from Hair & Scalp History Form definition', () => {
    const extracted = extractFormTreatmentOptions(HAIR_AND_SCALP_HISTORY_V1);
    const labels = extracted.primary.map((t) => t.label);
    expect(labels).toContain('PRP / GFC');
    expect(labels).toContain('Mesotherapy');
    expect(labels).toContain('Laser Hair Therapy');
    expect(labels).toContain('Hair Transplant Evaluation');
    expect(extracted.primary.some((t) => t.sectionKey === 'treatmentPlan')).toBeTrue();
  });

  it('calls backend endpoints with expected contracts and never sends hospitalId for Admin calls', () => {
    const tiers = [
      {
        id: 'silver',
        name: 'Silver',
        price: 2500,
        description: null,
        isActive: true,
        treatments: [{ key: 'treatmentPlan.planOptions:medicalManagement', label: 'Medical Management' }],
      },
    ];

    service.saveFormPackageConfig('t-1', tiers).subscribe();
    const saveReq = http.expectOne((r) => r.url.endsWith('/ClinicalFormPackageAPI/saveFormPackageConfig/t-1'));
    expect(saveReq.request.method).toBe('PUT');
    expect(saveReq.request.body).toEqual({ packages: tiers });
    saveReq.flush({ isSuccess: true, message: 'ok', data: { templateId: 't-1', packages: tiers } });

    service.setHospitalPermission('hosp-1', true, 'Apollo').subscribe();
    const permReq = http.expectOne((r) => r.url.endsWith('/ClinicalFormPackageAPI/setHospitalPermission'));
    expect(permReq.request.method).toBe('POST');
    expect(permReq.request.body).toEqual({ hospitalId: 'hosp-1', allowAdminPackageChange: true });
    permReq.flush({ isSuccess: true, message: 'ok', data: { hospitalId: 'hosp-1', allowAdminPackageChange: true } });

    service.getMyHospitalFormPackages().subscribe();
    const myReq = http.expectOne((r) => r.url.endsWith('/ClinicalFormPackageAPI/getMyHospitalFormPackages'));
    expect(myReq.request.method).toBe('GET');
    expect(myReq.request.url).not.toContain('hosp-1');
    myReq.flush({ isSuccess: true, message: 'ok', data: { allowAdminPackageChange: true, configs: [] } });

    service.saveMyFormPackageConfig('t-1', tiers).subscribe();
    const updReq = http.expectOne((r) => r.url.endsWith('/ClinicalFormPackageAPI/saveMyFormPackageConfig/t-1'));
    expect(updReq.request.method).toBe('PUT');
    expect(updReq.request.body).toEqual({ packages: tiers });
    expect(JSON.stringify(updReq.request.body).toLowerCase()).not.toContain('hospitalid');
    updReq.flush({
      isSuccess: true,
      message: 'ok',
      data: {
        templateId: 't-1',
        allowAdminPackageChange: true,
        defaultPackages: tiers,
        hospitalPackages: tiers,
        effectivePackages: tiers,
        isOverridden: true,
      },
    });
  });

  it('falls back to local storage on 404, enforces SuperAdmin permission, and saves Silver/Golden/Diamond per form & submission', () => {
    const defaultTiers = [
      {
        id: 'silver',
        name: 'Silver',
        price: 2000,
        isActive: true,
        treatments: [{ key: 'treatmentPlan.planOptions:medicalManagement', label: 'Medical Management' }],
      },
      {
        id: 'golden',
        name: 'Golden',
        price: 5000,
        isActive: true,
        treatments: [
          { key: 'treatmentPlan.planOptions:medicalManagement', label: 'Medical Management' },
          { key: 'treatmentPlan.planOptions:prpGfc', label: 'PRP / GFC' },
        ],
      },
    ];

    // 1. SuperAdmin configures defaults on hair form
    service.saveFormPackageConfig('hair-form', defaultTiers).subscribe();
    http.expectOne((r) => r.url.endsWith('/saveFormPackageConfig/hair-form')).flush({}, { status: 404, statusText: 'Not Found' });
    expect(service.usingLocalFallback()).toBeTrue();

    // 2. Admin blocked before SuperAdmin permission
    let forbiddenErr: ClinicalFormsError | undefined;
    service.saveMyFormPackageConfig('hair-form', defaultTiers).subscribe({ error: (e) => (forbiddenErr = e) });
    http.expectOne((r) => r.url.endsWith('/saveMyFormPackageConfig/hair-form')).flush({}, { status: 404, statusText: 'Not Found' });
    expect(forbiddenErr?.kind).toBe('forbidden');

    // 3. SuperAdmin grants permission
    service.setHospitalPermission('hosp-1', true, 'City Hospital').subscribe();
    http.expectOne((r) => r.url.endsWith('/setHospitalPermission')).flush({}, { status: 404, statusText: 'Not Found' });

    // 4. Admin customizes price + adds Diamond package on hair-form individually
    const hospitalTiers = [
      ...defaultTiers,
      {
        id: 'diamond',
        name: 'Diamond',
        price: 9500,
        isActive: true,
        treatments: [{ key: 'treatmentPlan.planOptions:hairTransplantEvaluation', label: 'Hair Transplant Evaluation' }],
      },
    ];
    let savedView: any;
    service.saveMyFormPackageConfig('hair-form', hospitalTiers).subscribe((v) => (savedView = v));
    http.expectOne((r) => r.url.endsWith('/saveMyFormPackageConfig/hair-form')).flush({}, { status: 404, statusText: 'Not Found' });
    expect(savedView.isOverridden).toBeTrue();
    expect(savedView.effectivePackages.length).toBe(3);
    expect(savedView.effectivePackages[2].price).toBe(9500);

    // 5. Submission selects Diamond package
    let sel: any;
    service.setSubmissionPackage('sub-1', 'hair-form', hospitalTiers[2]).subscribe((r) => (sel = r));
    http.expectOne((r) => r.url.endsWith('/setSubmissionPackage/sub-1')).flush({}, { status: 404, statusText: 'Not Found' });
    expect(sel.packageName).toBe('Diamond');
    expect(sel.price).toBe(9500);

    // 6. Admin resets back to SuperAdmin default
    let resetView: any;
    service.saveMyFormPackageConfig('hair-form', null).subscribe((v) => (resetView = v));
    http.expectOne((r) => r.url.endsWith('/saveMyFormPackageConfig/hair-form')).flush({}, { status: 404, statusText: 'Not Found' });
    expect(resetView.isOverridden).toBeFalse();
    expect(resetView.effectivePackages.length).toBe(2);
  });
});
