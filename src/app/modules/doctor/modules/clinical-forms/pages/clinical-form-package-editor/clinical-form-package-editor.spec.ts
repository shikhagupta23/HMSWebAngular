import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { ToastService } from '../../../../../../shared/services/toast-service';
import { ClinicalFormsModule } from '../../clinical-forms-module';
import { ClinicalFormsAccessService } from '../../services/clinical-forms-access-service';
import { ClinicalFormsApiService } from '../../services/clinical-forms-api-service';
import { ClinicalFormPackageService } from '../../services/clinical-form-package.service';
import { ClinicalFormsError } from '../../services/clinical-forms-error';
import { HAIR_AND_SCALP_HISTORY_V1 } from '../../testing/hair-and-scalp-history-v1.definition';
import { TemplateVersionStatus } from '../../models/clinical-forms.models';
import { ClinicalFormPackageEditor } from './clinical-form-package-editor';

describe('ClinicalFormPackageEditor (Hospital Admin per-form package editor)', () => {
  let fixture: ComponentFixture<ClinicalFormPackageEditor>;
  let pkgService: jasmine.SpyObj<ClinicalFormPackageService>;
  let toast: jasmine.SpyObj<ToastService>;

  async function render(allowAdminPackageChange: boolean) {
    const api = jasmine.createSpyObj<ClinicalFormsApiService>('ClinicalFormsApiService', [
      'getAvailableForms',
      'previewConfiguration',
    ]);
    api.getAvailableForms.and.returnValue(
      of([
        {
          templateId: 't-hair',
          formKey: 'adonai-hair-scalp-history',
          formName: 'Hair & Scalp History Form',
          specialty: 'laser-and-aesthetic',
          templateIsActive: true,
          publishedVersions: [
            {
              id: 'v-1',
              templateId: 't-hair',
              versionNumber: 1,
              status: TemplateVersionStatus.Published,
              schemaVersion: 1,
              createdAt: '2026-12-01T00:00:00Z',
              rowVersion: 'rv',
            },
          ],
          configuration: null,
        },
      ]),
    );
    api.previewConfiguration.and.returnValue(
      of({ templateVersionId: 'v-1', versionNumber: 1, definition: HAIR_AND_SCALP_HISTORY_V1 }),
    );

    pkgService = jasmine.createSpyObj<ClinicalFormPackageService>('ClinicalFormPackageService', [
      'getMyHospitalFormPackages',
      'saveMyFormPackageConfig',
    ]);
    pkgService.getMyHospitalFormPackages.and.returnValue(
      of({
        allowAdminPackageChange,
        configs: [
          {
            templateId: 't-hair',
            allowAdminPackageChange,
            defaultPackages: [
              {
                id: 'silver',
                name: 'Silver',
                price: 2000,
                isActive: true,
                treatments: [{ key: 'treatmentPlan.planOptions:medicalManagement', label: 'Medical Management' }],
              },
            ],
            hospitalPackages: null,
            effectivePackages: [
              {
                id: 'silver',
                name: 'Silver',
                price: 2000,
                sittings: 4,
                isActive: true,
                treatments: [{ key: 'treatmentPlan.planOptions:medicalManagement', label: 'Medical Management' }],
              },
            ],
            defaultSittings: [
              {
                id: 'prp-sitting',
                name: 'PRP Single Sitting',
                price: 1200,
                sittings: 2,
                isActive: true,
                treatments: [{ key: 'treatmentPlan.planOptions:prpGfc', label: 'PRP / GFC' }],
              },
            ],
            hospitalSittings: null,
            effectiveSittings: [
              {
                id: 'prp-sitting',
                name: 'PRP Single Sitting',
                price: 1200,
                sittings: 2,
                isActive: true,
                treatments: [{ key: 'treatmentPlan.planOptions:prpGfc', label: 'PRP / GFC' }],
              },
            ],
            isOverridden: false,
          },
        ],
      }),
    );
    pkgService.saveMyFormPackageConfig.and.callFake((templateId, packages, sittings) =>
      of({
        templateId,
        allowAdminPackageChange,
        defaultPackages: [],
        hospitalPackages: packages,
        effectivePackages: packages ?? [],
        defaultSittings: [],
        hospitalSittings: sittings ?? null,
        effectiveSittings: sittings ?? [],
        isOverridden: packages !== null,
      }),
    );

    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning', 'info']);

    await TestBed.configureTestingModule({
      imports: [ClinicalFormsModule],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: new BehaviorSubject(convertToParamMap({ templateId: 't-hair' })),
            snapshot: { paramMap: convertToParamMap({ templateId: 't-hair' }) },
          },
        },
        { provide: ClinicalFormsApiService, useValue: api },
        { provide: ClinicalFormPackageService, useValue: pkgService },
        { provide: ClinicalFormsAccessService, useValue: { has: (p: string) => p === 'ManageFormPackages' } },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClinicalFormPackageEditor);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;

  it('locks editing when SuperAdmin has not granted permission', async () => {
    await render(false);
    expect(el().querySelector('[data-test="permission-notice"]')?.textContent).toContain('Read-only');
    expect(el().querySelector('[data-test="save-packages"]')).toBeNull();
    expect(el().querySelector<HTMLInputElement>('[data-test="tier-price"]')?.disabled).toBeTrue();
  });

  it('allows Admin to edit package prices and treatments when SuperAdmin granted permission', async () => {
    await render(true);
    expect(el().querySelector('[data-test="permission-notice"]')?.textContent).toContain('granted permission');

    const price = el().querySelector<HTMLInputElement>('[data-test="tier-price"]')!;
    price.value = '3000';
    price.dispatchEvent(new Event('input'));

    const sittings = el().querySelector<HTMLInputElement>('[data-test="tier-sittings"]')!;
    sittings.value = '6';
    sittings.dispatchEvent(new Event('input'));

    const meso = el().querySelector<HTMLInputElement>('[data-treatment-key="treatmentPlan.planOptions:mesotherapy"]')!;
    meso.checked = true;
    meso.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    el().querySelector<HTMLButtonElement>('[data-test="tab-editor-sittings"]')!.click();
    fixture.detectChanges();
    const sitPrice = el().querySelector<HTMLInputElement>('[data-test="sitting-price"]')!;
    sitPrice.value = '1600';
    sitPrice.dispatchEvent(new Event('input'));
    const sitSittings = el().querySelector<HTMLInputElement>('[data-test="sitting-sittings"]')!;
    sitSittings.value = '3';
    sitSittings.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    el().querySelector<HTMLButtonElement>('[data-test="save-packages"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(pkgService.saveMyFormPackageConfig).toHaveBeenCalledTimes(1);
    const saved = pkgService.saveMyFormPackageConfig.calls.mostRecent().args[1]!;
    const savedSittings = pkgService.saveMyFormPackageConfig.calls.mostRecent().args[2]!;
    expect(saved[0].price).toBe(3000);
    expect(saved[0].sittings).toBe(6);
    expect(saved[0].treatments.map((t) => t.label)).toContain('Mesotherapy');
    expect(savedSittings[0].price).toBe(1600);
    expect(savedSittings[0].sittings).toBe(3);
  });

  it('handles 403 Forbidden on save by showing returned message and refreshing allowAdminPackageChange', async () => {
    await render(true);

    pkgService.saveMyFormPackageConfig.and.returnValue(
      throwError(() => new ClinicalFormsError('forbidden', 403, 'SuperAdmin revoked package editing permission.')),
    );
    pkgService.getMyHospitalFormPackages.and.returnValue(
      of({ allowAdminPackageChange: false, configs: [] }),
    );

    el().querySelector<HTMLButtonElement>('[data-test="save-packages"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(toast.error).toHaveBeenCalledWith('SuperAdmin revoked package editing permission.');
    expect(el().querySelector('[data-test="action-error"]')?.textContent).toContain('SuperAdmin revoked package editing permission.');
    expect(el().querySelector('[data-test="permission-notice"]')?.textContent).toContain('Read-only');
    expect(el().querySelector('[data-test="save-packages"]')).toBeNull();
  });
});
