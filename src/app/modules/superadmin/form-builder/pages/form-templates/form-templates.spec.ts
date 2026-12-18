import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ClinicalFormPackageService } from '../../../../doctor/modules/clinical-forms/services/clinical-form-package.service';
import { TemplateVersionStatus } from '../../../../doctor/modules/clinical-forms/models/clinical-forms.models';
import { AssignPackageService } from '../../../services/assign-package-service';
import { FormBuilderApiService } from '../../form-builder-api.service';
import { FormBuilderModule } from '../../form-builder-module';
import { FormTemplateDetail, FormTemplateSummary } from '../../form-builder.models';
import { FormTemplates } from './form-templates';

describe('FormTemplates (SuperAdmin hospital-scoped clinical forms)', () => {
  let fixture: ComponentFixture<FormTemplates>;
  let api: jasmine.SpyObj<FormBuilderApiService>;

  const templates: FormTemplateSummary[] = [
    {
      id: 't-1',
      hospitalId: 'h-1',
      hospitalName: 'Apollo Clinic',
      formKey: 'apollo-dental',
      formName: 'Apollo Dental Form',
      specialty: 'dental',
      isActive: true,
      hasDraft: true,
      createdAt: '2026-12-17T00:00:00Z',
    },
    {
      id: 't-2',
      hospitalId: null,
      hospitalName: null,
      formKey: 'dental-intake',
      formName: 'Dental Patient Intake',
      specialty: 'dental',
      isActive: true,
      hasDraft: false,
      createdAt: '2026-11-24T00:00:00Z',
    },
  ];

  beforeEach(async () => {
    api = jasmine.createSpyObj<FormBuilderApiService>('FormBuilderApiService', ['getTemplates', 'createTemplate']);
    api.getTemplates.and.returnValue(of(templates));

    const pkgService = jasmine.createSpyObj<ClinicalFormPackageService>('ClinicalFormPackageService', ['getFormPackageConfigs']);
    pkgService.getFormPackageConfigs.and.returnValue(of([]));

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

    await TestBed.configureTestingModule({
      imports: [FormBuilderModule],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: FormBuilderApiService, useValue: api },
        { provide: ClinicalFormPackageService, useValue: pkgService },
        { provide: AssignPackageService, useValue: assignPkg },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FormTemplates);
    await settle();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const q = (sel: string) => el().querySelector(sel) as HTMLElement;
  const qa = (sel: string) => Array.from(el().querySelectorAll(sel)) as HTMLElement[];

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('displays hospital badges and filters templates by hospital', async () => {
    expect(qa('[data-test="template-row"]').length).toBe(2);
    expect(qa('[data-test="template-hospital"]').map((n) => n.textContent?.trim())).toEqual(['Apollo Clinic', 'Global']);

    const filterSelect = q('[data-test="hospital-filter"]') as HTMLSelectElement;
    filterSelect.value = 'h-1';
    filterSelect.dispatchEvent(new Event('change'));
    await settle();

    expect(qa('[data-test="template-row"]').length).toBe(1);
    expect(q('[data-test="template-row"]').textContent).toContain('Apollo Dental Form');
  });

  it('requires selecting a hospital and sends hospitalId when creating a template', async () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    const created: FormTemplateDetail = {
      id: 't-new',
      hospitalId: 'h-2',
      hospitalName: 'Metro Hospital',
      formKey: 'metro-skin-intake',
      formName: 'Metro Skin Intake',
      specialty: 'dermatology',
      isActive: true,
      hasDraft: true,
      createdAt: '2026-12-17T00:00:00Z',
      versions: [
        {
          id: 'v-new',
          templateId: 't-new',
          versionNumber: 1,
          status: TemplateVersionStatus.Draft,
          schemaVersion: 1,
          createdAt: '2026-12-17T00:00:00Z',
          rowVersion: 'rv-1',
        },
      ],
    };
    api.createTemplate.and.returnValue(of(created));

    q('[data-test="new-form"]').click();
    await settle();

    const nameInput = q('[data-test="new-name"]') as HTMLInputElement;
    nameInput.value = 'Metro Skin Intake';
    nameInput.dispatchEvent(new Event('input'));

    const specInput = q('[data-test="new-specialty"]') as HTMLInputElement;
    specInput.value = 'dermatology';
    specInput.dispatchEvent(new Event('input'));
    await settle();

    // Create button stays disabled until hospital is chosen.
    expect((q('[data-test="create"]') as HTMLButtonElement).disabled).toBeTrue();

    const hospitalSelect = q('[data-test="new-hospital"]') as HTMLSelectElement;
    hospitalSelect.value = 'h-2';
    hospitalSelect.dispatchEvent(new Event('change'));
    await settle();

    expect((q('[data-test="create"]') as HTMLButtonElement).disabled).toBeFalse();
    q('[data-test="create"]').click();
    await settle();

    expect(api.createTemplate).toHaveBeenCalledWith({
      hospitalId: 'h-2',
      formName: 'Metro Skin Intake',
      formKey: 'metro-skin-intake',
      specialty: 'dermatology',
      description: null,
    });
    expect(router.navigate).toHaveBeenCalledWith(['/superadmin/clinical-forms', 't-new', 'versions', 'v-new']);
  });
});
