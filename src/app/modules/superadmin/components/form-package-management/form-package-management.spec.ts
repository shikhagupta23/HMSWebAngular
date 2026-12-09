import { CommonModule } from '@angular/common';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ToastService } from '../../../../shared/services/toast-service';
import { ClinicalFormRendererModule } from '../../../doctor/modules/clinical-forms/renderer/clinical-form-renderer-module';
import { ClinicalFormPackageService } from '../../../doctor/modules/clinical-forms/services/clinical-form-package.service';
import { HAIR_AND_SCALP_HISTORY_V1 } from '../../../doctor/modules/clinical-forms/testing/hair-and-scalp-history-v1.definition';
import { TemplateVersionStatus } from '../../../doctor/modules/clinical-forms/models/clinical-forms.models';
import { FormBuilderApiService } from '../../form-builder/form-builder-api.service';
import { AssignPackageService } from '../../services/assign-package-service';
import { FormPackageManagement } from './form-package-management';

describe('FormPackageManagement (SuperAdmin)', () => {
  let fixture: ComponentFixture<FormPackageManagement>;
  let pkgService: jasmine.SpyObj<ClinicalFormPackageService> & { usingLocalFallback: any };
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    const formBuilderApi = jasmine.createSpyObj<FormBuilderApiService>('FormBuilderApiService', [
      'getTemplates',
      'getTemplate',
      'getVersion',
    ]);
    formBuilderApi.getTemplates.and.returnValue(
      of([
        {
          id: 't-hair',
          formKey: 'adonai-hair-scalp-history',
          formName: 'Hair & Scalp History Form',
          specialty: 'laser-and-aesthetic',
          isActive: true,
          hasDraft: false,
          createdAt: '2026-12-01T00:00:00Z',
        },
      ]),
    );
    formBuilderApi.getTemplate.and.returnValue(
      of({
        id: 't-hair',
        formKey: 'adonai-hair-scalp-history',
        formName: 'Hair & Scalp History Form',
        specialty: 'laser-and-aesthetic',
        isActive: true,
        hasDraft: false,
        createdAt: '2026-12-01T00:00:00Z',
        versions: [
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
      }),
    );
    formBuilderApi.getVersion.and.returnValue(
      of({
        id: 'v-1',
        templateId: 't-hair',
        versionNumber: 1,
        status: TemplateVersionStatus.Published,
        schemaVersion: 1,
        createdAt: '2026-12-01T00:00:00Z',
        rowVersion: 'rv',
        definitionJson: JSON.stringify(HAIR_AND_SCALP_HISTORY_V1),
        isPublishable: true,
        validationIssues: [],
      }),
    );

    const assignPkg = jasmine.createSpyObj<AssignPackageService>('AssignPackageService', ['getHospitalDropdown']);
    assignPkg.getHospitalDropdown.and.returnValue(
      of({
        isSuccess: true,
        message: '',
        id: '',
        data: null,
        dataList: [
          { id: 'h-1', name: 'Apollo Clinic' },
          { id: 'h-2', name: 'Metro Hospital' },
        ],
      }),
    );

    pkgService = Object.assign(
      jasmine.createSpyObj<ClinicalFormPackageService>('ClinicalFormPackageService', [
        'getFormPackageConfigs',
        'saveFormPackageConfig',
        'getHospitalPermissions',
        'setHospitalPermission',
      ]),
      { usingLocalFallback: () => false },
    );
    pkgService.getFormPackageConfigs.and.returnValue(of([]));
    pkgService.saveFormPackageConfig.and.callFake((templateId, packages) =>
      of({ templateId, packages, updatedAt: '2026-12-07T10:00:00Z' }),
    );
    pkgService.getHospitalPermissions.and.returnValue(
      of([{ hospitalId: 'h-1', hospitalName: 'Apollo Clinic', allowAdminPackageChange: true }]),
    );
    pkgService.setHospitalPermission.and.callFake((hospitalId, allowAdminPackageChange, hospitalName) =>
      of({ hospitalId, hospitalName, allowAdminPackageChange, updatedAt: '2026-12-07T10:00:00Z' }),
    );

    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning', 'info']);

    await TestBed.configureTestingModule({
      declarations: [FormPackageManagement],
      imports: [CommonModule, FormsModule, ClinicalFormRendererModule],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: FormBuilderApiService, useValue: formBuilderApi },
        { provide: AssignPackageService, useValue: assignPkg },
        { provide: ClinicalFormPackageService, useValue: pkgService },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FormPackageManagement);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  const el = () => fixture.nativeElement as HTMLElement;

  it('configures Silver / Golden / Diamond packages with prices and form treatments per form', async () => {
    const btn = el().querySelector<HTMLButtonElement>('[data-test="configure-form-packages"]')!;
    btn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el().querySelector('[data-test="superadmin-tier-editor"]')).toBeTruthy();

    el().querySelector<HTMLButtonElement>('[data-test="add-presets"]')!.click();
    fixture.detectChanges();

    const cards = el().querySelectorAll('[data-test="tier-card"]');
    expect(cards.length).toBe(3);

    // Set price and select PRP / GFC treatment on Silver card
    const silverCard = cards[0] as HTMLElement;
    const priceInput = silverCard.querySelector<HTMLInputElement>('[data-test="tier-price"]')!;
    priceInput.value = '3500';
    priceInput.dispatchEvent(new Event('input'));

    const prpCheckbox = silverCard.querySelector<HTMLInputElement>('[data-treatment-key="treatmentPlan.planOptions:prpGfc"]')!;
    prpCheckbox.checked = true;
    prpCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    el().querySelector<HTMLButtonElement>('[data-test="save-packages"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(pkgService.saveFormPackageConfig).toHaveBeenCalledTimes(1);
    const savedTiers = pkgService.saveFormPackageConfig.calls.mostRecent().args[1];
    expect(savedTiers.map((t) => t.name)).toEqual(['Silver', 'Golden', 'Diamond']);
    expect(savedTiers[0].price).toBe(3500);
    expect(savedTiers[0].treatments.map((t) => t.label)).toContain('PRP / GFC');
  });

  it('switches to Admin Permissions tab and toggles permission for a hospital', async () => {
    el().querySelector<HTMLButtonElement>('[data-test="tab-permissions"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const metroRow = el().querySelector<HTMLElement>('[data-hospital-id="h-2"]')!;
    const toggle = metroRow.querySelector<HTMLInputElement>('[data-test="hospital-permission-toggle"]')!;
    expect(toggle.checked).toBeFalse();

    toggle.checked = true;
    toggle.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(pkgService.setHospitalPermission).toHaveBeenCalledWith('h-2', true, 'Metro Hospital');
    expect(metroRow.querySelector('[data-test="permission-badge"]')?.textContent).toContain('Allowed');
  });
});
