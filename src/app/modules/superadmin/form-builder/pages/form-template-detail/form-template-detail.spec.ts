import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TemplateVersionStatus } from '../../../../doctor/modules/clinical-forms/models/clinical-forms.models';
import { AssignPackageService } from '../../../services/assign-package-service';
import { FormBuilderApiService } from '../../form-builder-api.service';
import { FormBuilderModule } from '../../form-builder-module';
import { FormTemplateDetail } from '../../form-builder.models';
import { FormTemplateDetailPage } from './form-template-detail';

describe('FormTemplateDetailPage (SuperAdmin template hospital assignment)', () => {
  let fixture: ComponentFixture<FormTemplateDetailPage>;
  let api: jasmine.SpyObj<FormBuilderApiService>;

  const baseTemplate: FormTemplateDetail = {
    id: 't-1',
    hospitalId: 'h-1',
    hospitalName: 'Apollo Clinic',
    formKey: 'apollo-dental',
    formName: 'Apollo Dental Form',
    specialty: 'dental',
    description: 'Initial desc',
    isActive: true,
    hasDraft: true,
    createdAt: '2026-12-17T00:00:00Z',
    versions: [
      {
        id: 'v-1',
        templateId: 't-1',
        versionNumber: 1,
        status: TemplateVersionStatus.Draft,
        schemaVersion: 1,
        createdAt: '2026-12-17T00:00:00Z',
        rowVersion: 'rv-1',
      },
    ],
  };

  beforeEach(async () => {
    api = jasmine.createSpyObj<FormBuilderApiService>('FormBuilderApiService', ['getTemplate', 'updateTemplate']);
    api.getTemplate.and.returnValue(of(baseTemplate));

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
        { provide: AssignPackageService, useValue: assignPkg },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ templateId: 't-1' }) } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FormTemplateDetailPage);
    await settle();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const q = (sel: string) => el().querySelector(sel) as HTMLElement;

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('shows assigned hospital and allows updating hospitalId in edit details', async () => {
    expect(q('[data-test="detail-hospital"]').textContent?.trim()).toBe('Apollo Clinic');

    q('[data-test="edit-details"]').click();
    await settle();

    const hospitalSelect = q('[data-test="edit-hospital"]') as HTMLSelectElement;
    expect(hospitalSelect.value).toBe('h-1');

    hospitalSelect.value = 'h-2';
    hospitalSelect.dispatchEvent(new Event('change'));
    await settle();

    api.updateTemplate.and.returnValue(
      of({ ...baseTemplate, hospitalId: 'h-2', hospitalName: 'Metro Hospital' }),
    );

    q('[data-test="save-details"]').click();
    await settle();

    expect(api.updateTemplate).toHaveBeenCalledWith('t-1', {
      hospitalId: 'h-2',
      formName: 'Apollo Dental Form',
      description: 'Initial desc',
    });
    expect(q('[data-test="detail-hospital"]').textContent?.trim()).toBe('Metro Hospital');
  });
});
