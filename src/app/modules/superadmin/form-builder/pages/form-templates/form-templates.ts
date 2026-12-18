import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ClinicalFormPackageTier } from '../../../../doctor/modules/clinical-forms/models/clinical-forms.models';
import { ClinicalFormPackageService } from '../../../../doctor/modules/clinical-forms/services/clinical-form-package.service';
import { ClinicalFormsError } from '../../../../doctor/modules/clinical-forms/services/clinical-forms-error';
import { AssignPackageService } from '../../../services/assign-package-service';
import { FormBuilderApiService } from '../../form-builder-api.service';
import { FormTemplateSummary } from '../../form-builder.models';
import { HospitalChoice, KEBAB_PATTERN, extractHospitalDropdown, toKebab } from '../../builder-utils';

/** SuperAdmin list of hospital-scoped clinical form templates, with "New form" (route: /superadmin/clinical-forms). */
@Component({
  selector: 'app-form-templates',
  standalone: false,
  templateUrl: './form-templates.html',
})
export class FormTemplates implements OnInit {
  private readonly api = inject(FormBuilderApiService);
  private readonly packageService = inject(ClinicalFormPackageService, { optional: true });
  private readonly assignPackageService = inject(AssignPackageService, { optional: true });
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly templates = signal<FormTemplateSummary[]>([]);
  readonly hospitals = signal<HospitalChoice[]>([]);
  readonly packagesByTemplate = signal<Record<string, ClinicalFormPackageTier[]>>({});
  readonly search = signal('');
  readonly hospitalFilter = signal('');
  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const hosp = this.hospitalFilter();
    return this.templates().filter((t) => {
      if (hosp === '__global__' && t.hospitalId) return false;
      if (hosp && hosp !== '__global__' && t.hospitalId !== hosp) return false;
      return !term || `${t.formName} ${t.specialty} ${t.formKey} ${t.hospitalName ?? ''}`.toLowerCase().includes(term);
    });
  });

  // New form
  readonly creating = signal(false);
  readonly createBusy = signal(false);
  readonly createError = signal<string | null>(null);
  hospitalId = '';
  formName = '';
  formKey = '';
  specialty = '';
  description = '';
  private keyEdited = false;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    const cfgObs = this.packageService
      ? this.packageService.getFormPackageConfigs().pipe(catchError(() => of([])))
      : of([]);
    const hospObs = this.assignPackageService
      ? this.assignPackageService.getHospitalDropdown().pipe(catchError(() => of([])))
      : of([]);

    forkJoin({ templates: this.api.getTemplates(), configs: cfgObs, hospitals: hospObs }).subscribe({
      next: ({ templates, configs, hospitals }) => {
        this.templates.set(templates);
        this.hospitals.set(extractHospitalDropdown(hospitals));
        const byId: Record<string, ClinicalFormPackageTier[]> = {};
        for (const c of configs) {
          if (c.packages?.length) byId[c.templateId] = c.packages;
        }
        this.packagesByTemplate.set(byId);
        this.loading.set(false);
      },
      error: (e: ClinicalFormsError) => {
        this.loadError.set(e.message);
        this.loading.set(false);
      },
    });
  }

  startCreate(): void {
    const selectedFilter = this.hospitalFilter();
    this.hospitalId = selectedFilter && selectedFilter !== '__global__' ? selectedFilter : '';
    this.formName = this.formKey = this.specialty = this.description = '';
    this.keyEdited = false;
    this.createError.set(null);
    this.creating.set(true);
  }

  setName(name: string): void {
    this.formName = name;
    if (!this.keyEdited) this.formKey = toKebab(name);
  }

  setKey(key: string): void {
    this.keyEdited = true;
    this.formKey = key.trim();
  }

  keyValid(): boolean {
    return KEBAB_PATTERN.test(this.formKey);
  }

  specialtyValid(): boolean {
    return /^[a-z][a-z0-9-]{0,49}$/.test(this.specialty);
  }

  create(): void {
    if (!this.hospitalId || !this.formName.trim() || !this.keyValid() || !this.specialtyValid()) return;
    this.createBusy.set(true);
    this.createError.set(null);
    this.api
      .createTemplate({
        hospitalId: this.hospitalId,
        formName: this.formName.trim(),
        formKey: this.formKey,
        specialty: this.specialty,
        description: this.description.trim() || null,
      })
      .subscribe({
        next: (created) => {
          this.createBusy.set(false);
          const draft = created.versions[0];
          this.router.navigate(draft ? ['/superadmin/clinical-forms', created.id, 'versions', draft.id] : ['/superadmin/clinical-forms', created.id]);
        },
        error: (e: ClinicalFormsError) => {
          this.createBusy.set(false);
          this.createError.set(e.errors?.length ? e.errors.map((x) => x.message).join(' ') : e.message);
        },
      });
  }
}
