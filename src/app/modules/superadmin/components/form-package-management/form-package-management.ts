import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { ToastService } from '../../../../shared/services/toast-service';
import {
  ClinicalFormPackageConfig,
  ClinicalFormPackageTier,
  ClinicalFormSittingOption,
  FormDefinition,
  HospitalFormPackagePermission,
  TemplateVersionStatus,
} from '../../../doctor/modules/clinical-forms/models/clinical-forms.models';
import { SavedFormPricingConfig } from '../../../doctor/modules/clinical-forms/renderer/clinical-form-package-tiers-editor/clinical-form-package-tiers-editor';
import { ClinicalFormPackageService } from '../../../doctor/modules/clinical-forms/services/clinical-form-package.service';
import { toClinicalFormsError } from '../../../doctor/modules/clinical-forms/services/clinical-forms-error';
import { FormBuilderApiService } from '../../form-builder/form-builder-api.service';
import { FormTemplateSummary } from '../../form-builder/form-builder.models';
import { AssignPackageService, HospitalDropdown } from '../../services/assign-package-service';

export interface SuperAdminFormPackageRow {
  template: FormTemplateSummary;
  packages: ClinicalFormPackageTier[];
  sittings: ClinicalFormSittingOption[];
  updatedAt: string | null;
}

export interface HospitalPermissionRow {
  hospitalId: string;
  hospitalName: string;
  allowAdminPackageChange: boolean;
  updatedAt: string | null;
}

@Component({
  selector: 'app-form-package-management',
  standalone: false,
  templateUrl: './form-package-management.html',
  styleUrl: './form-package-management.scss',
})
export class FormPackageManagement implements OnInit {
  private readonly formBuilderApi = inject(FormBuilderApiService);
  private readonly assignPackageService = inject(AssignPackageService);
  readonly pkgService = inject(ClinicalFormPackageService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<'forms' | 'permissions'>('forms');
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);

  readonly templates = signal<FormTemplateSummary[]>([]);
  readonly configs = signal<ClinicalFormPackageConfig[]>([]);
  readonly hospitals = signal<HospitalDropdown[]>([]);
  readonly permissions = signal<HospitalFormPackagePermission[]>([]);

  readonly formSearch = signal('');
  readonly hospitalSearch = signal('');
  readonly pendingHospitals = signal<ReadonlySet<string>>(new Set());

  // Selected form for per-form Silver / Golden / Diamond package configuration
  readonly editingRow = signal<SuperAdminFormPackageRow | null>(null);
  readonly editingDefinition = signal<FormDefinition | null>(null);
  readonly editorLoading = signal(false);
  readonly editorSaving = signal(false);

  readonly formRows = computed<SuperAdminFormPackageRow[]>(() => {
    const configByTemplate = new Map(this.configs().map((c) => [c.templateId, c]));
    return [...this.templates()]
      .sort((a, b) => a.formName.localeCompare(b.formName))
      .map((template) => {
        const cfg = configByTemplate.get(template.id);
        return {
          template,
          packages: cfg?.packages ?? [],
          sittings: cfg?.sittings ?? [],
          updatedAt: cfg?.updatedAt ?? null,
        };
      });
  });

  readonly filteredFormRows = computed(() => {
    const term = this.formSearch().trim().toLowerCase();
    if (!term) return this.formRows();
    return this.formRows().filter((row) =>
      [
        row.template.formName,
        row.template.formKey,
        row.template.specialty,
        ...row.packages.map((p) => p.name),
        ...row.sittings.map((s) => s.name),
      ].some((v) => v.toLowerCase().includes(term)),
    );
  });

  readonly permissionRows = computed<HospitalPermissionRow[]>(() => {
    const permByHospital = new Map(this.permissions().map((p) => [p.hospitalId, p]));
    return [...this.hospitals()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((h) => {
        const perm = permByHospital.get(h.id);
        return {
          hospitalId: h.id,
          hospitalName: h.name,
          allowAdminPackageChange: !!perm?.allowAdminPackageChange,
          updatedAt: perm?.updatedAt ?? null,
        };
      });
  });

  readonly filteredPermissionRows = computed(() => {
    const term = this.hospitalSearch().trim().toLowerCase();
    if (!term) return this.permissionRows();
    return this.permissionRows().filter((r) => r.hospitalName.toLowerCase().includes(term));
  });

  readonly configuredFormsCount = computed(
    () => this.formRows().filter((r) => r.packages.length > 0 || r.sittings.length > 0).length,
  );
  readonly totalTiersCount = computed(() =>
    this.formRows().reduce((sum, r) => sum + r.packages.length, 0),
  );
  readonly permittedHospitalCount = computed(
    () => this.permissionRows().filter((r) => r.allowAdminPackageChange).length,
  );

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    forkJoin({
      templates: this.formBuilderApi.getTemplates().pipe(catchError(() => of([] as FormTemplateSummary[]))),
      configs: this.pkgService.getFormPackageConfigs(),
      hospitals: this.assignPackageService
        .getHospitalDropdown()
        .pipe(catchError(() => of({ dataList: [], data: [], isSuccess: true, message: '', id: '' }))),
      permissions: this.pkgService.getHospitalPermissions(),
    }).subscribe({
      next: ({ templates, configs, hospitals, permissions }) => {
        this.templates.set(templates ?? []);
        this.configs.set(configs ?? []);
        this.hospitals.set(extractHospitalList(hospitals));
        this.permissions.set(permissions ?? []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loadError.set(toClinicalFormsError(err).message);
        this.loading.set(false);
      },
    });
  }

  openEditor(row: SuperAdminFormPackageRow): void {
    this.editingRow.set(row);
    this.editingDefinition.set(null);
    this.editorLoading.set(true);

    this.formBuilderApi
      .getTemplate(row.template.id)
      .pipe(
        switchMap((detail) => {
          const versions = detail?.versions ?? [];
          const target =
            versions.find((v) => v.status === TemplateVersionStatus.Published) ??
            versions.find((v) => v.status === TemplateVersionStatus.Draft) ??
            versions[0];
          if (!target) return of(null);
          return this.formBuilderApi.getVersion(target.id).pipe(
            switchMap((ver) => {
              try {
                return of(JSON.parse(ver.definitionJson) as FormDefinition);
              } catch {
                return of(null);
              }
            }),
          );
        }),
        catchError(() => of(null)),
      )
      .subscribe((def) => {
        this.editingDefinition.set(def);
        this.editorLoading.set(false);
      });
  }

  closeEditor(): void {
    this.editingRow.set(null);
    this.editingDefinition.set(null);
  }

  saveFormPackages(payload: SavedFormPricingConfig): void {
    const row = this.editingRow();
    if (!row || this.editorSaving()) return;

    this.editorSaving.set(true);
    this.pkgService.saveFormPackageConfig(row.template.id, payload.packages, payload.sittings).subscribe({
      next: (saved) => {
        this.configs.update((current) => {
          const rest = current.filter((c) => c.templateId !== row.template.id);
          return [...rest, saved];
        });
        this.editingRow.set({
          template: row.template,
          packages: saved.packages,
          sittings: saved.sittings ?? payload.sittings,
          updatedAt: saved.updatedAt ?? null,
        });
        this.editorSaving.set(false);
        this.toast.success(
          `Saved ${saved.packages.length} package(s) and ${(saved.sittings ?? payload.sittings).length} sitting option(s) for ${row.template.formName}.`,
        );
      },
      error: (err) => {
        this.editorSaving.set(false);
        const cfErr = toClinicalFormsError(err);
        this.toast.error(cfErr.errors.length > 0 ? cfErr.errors.map((e) => e.message).join(' ') : cfErr.message);
      },
    });
  }

  isHospitalPending(hospitalId: string): boolean {
    return this.pendingHospitals().has(hospitalId);
  }

  onToggleHospitalPermission(row: HospitalPermissionRow, allow: boolean): void {
    if (this.isHospitalPending(row.hospitalId)) return;

    this.setHospitalPending(row.hospitalId, true);
    this.pkgService.setHospitalPermission(row.hospitalId, allow, row.hospitalName).subscribe({
      next: (saved) => {
        this.permissions.update((current) => {
          const rest = current.filter((p) => p.hospitalId !== row.hospitalId);
          return [...rest, saved];
        });
        this.setHospitalPending(row.hospitalId, false);
        this.toast.success(
          allow
            ? `Admin at ${row.hospitalName} can now manage form packages, prices & treatments.`
            : `Form package permission revoked for ${row.hospitalName}.`,
        );
      },
      error: (err) => {
        this.setHospitalPending(row.hospitalId, false);
        const cfErr = toClinicalFormsError(err);
        this.toast.error(cfErr.errors.length > 0 ? cfErr.errors.map((e) => e.message).join(' ') : cfErr.message);
      },
    });
  }

  private setHospitalPending(id: string, busy: boolean): void {
    this.pendingHospitals.update((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}

function extractHospitalList(raw: any): HospitalDropdown[] {
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.dataList)
      ? raw.dataList
      : Array.isArray(raw?.data)
        ? raw.data
        : [];
  return list
    .map((h: any): HospitalDropdown | null => {
      const id = h?.id ?? h?.hospitalId ?? '';
      const name = h?.name ?? h?.hospitalName ?? '';
      if (!id || !name) return null;
      return { id: String(id), name: String(name) };
    })
    .filter((h: HospitalDropdown | null): h is HospitalDropdown => h !== null);
}
