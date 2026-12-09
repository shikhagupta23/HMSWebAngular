import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { ToastService } from '../../../../../../shared/services/toast-service';
import {
  ClinicalFormPackageTier,
  FormDefinition,
  HospitalAvailableClinicalForm,
} from '../../models/clinical-forms.models';
import { ClinicalFormsAccessService } from '../../services/clinical-forms-access-service';
import { ClinicalFormsApiService } from '../../services/clinical-forms-api-service';
import { ClinicalFormPackageService } from '../../services/clinical-form-package.service';
import { ClinicalFormsError, toClinicalFormsError } from '../../services/clinical-forms-error';

@Component({
  selector: 'app-clinical-form-package-editor',
  standalone: false,
  templateUrl: './clinical-form-package-editor.html',
})
export class ClinicalFormPackageEditor implements OnInit {
  private readonly api = inject(ClinicalFormsApiService);
  private readonly pkgService = inject(ClinicalFormPackageService);
  private readonly accessService = inject(ClinicalFormsAccessService, { optional: true });
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly loadError = signal<ClinicalFormsError | null>(null);
  readonly saving = signal(false);

  readonly form = signal<HospitalAvailableClinicalForm | null>(null);
  readonly definition = signal<FormDefinition | null>(null);
  readonly packages = signal<ClinicalFormPackageTier[]>([]);
  readonly isOverridden = signal(false);
  readonly allowAdminPackageChange = signal(false);

  readonly canManage = computed(
    () => this.allowAdminPackageChange() || !!this.accessService?.has('ManageFormPackages'),
  );

  get templateId(): string {
    return this.route.snapshot.paramMap.get('templateId') ?? '';
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
  }

  load(): void {
    const templateId = this.templateId;
    this.loading.set(true);
    this.loadError.set(null);

    forkJoin({
      forms: this.api.getAvailableForms(),
      hospitalPackages: this.pkgService.getMyHospitalFormPackages(),
    })
      .pipe(
        switchMap(({ forms, hospitalPackages }) => {
          const found = (forms ?? []).find((f) => f.templateId === templateId) ?? null;
          if (!found) {
            return of({ found: null, hospitalPackages, definition: null as FormDefinition | null });
          }

          const state = found.configuration;
          return this.api
            .previewConfiguration(templateId, {
              templateVersionId: state?.activeTemplateVersionId ?? null,
              configurationJson: state?.configurationJson ?? null,
            })
            .pipe(
              switchMap((preview) => of({ found, hospitalPackages, definition: preview?.definition ?? null })),
              catchError(() => of({ found, hospitalPackages, definition: null as FormDefinition | null })),
            );
        }),
      )
      .subscribe({
        next: ({ found, hospitalPackages, definition }) => {
          if (!found) {
            this.loading.set(false);
            this.loadError.set(
              new ClinicalFormsError('notFound', 404, 'This clinical form is not available for your hospital.'),
            );
            return;
          }

          this.form.set(found);
          this.definition.set(definition);
          this.allowAdminPackageChange.set(!!hospitalPackages?.allowAdminPackageChange);
          const cfg = (hospitalPackages?.configs ?? []).find((c) => c.templateId === templateId);
          this.packages.set(cfg?.effectivePackages ?? []);
          this.isOverridden.set(!!cfg?.isOverridden);
          this.loading.set(false);
        },
        error: (raw) => {
          this.loadError.set(toClinicalFormsError(raw));
          this.loading.set(false);
        },
      });
  }

  save(tiers: ClinicalFormPackageTier[]): void {
    if (!this.canManage() || this.saving()) return;
    this.saving.set(true);
    this.pkgService.saveMyFormPackageConfig(this.templateId, tiers).subscribe({
      next: (saved) => {
        this.packages.set(saved.effectivePackages ?? []);
        this.isOverridden.set(!!saved.isOverridden);
        this.saving.set(false);
        this.toast.success(`Saved packages for ${this.form()?.formName ?? 'form'}.`);
      },
      error: (raw) => {
        this.saving.set(false);
        this.toast.error(toClinicalFormsError(raw).message);
      },
    });
  }

  resetToDefault(): void {
    if (!this.canManage() || this.saving()) return;
    this.saving.set(true);
    this.pkgService.saveMyFormPackageConfig(this.templateId, null).subscribe({
      next: (saved) => {
        this.packages.set(saved.effectivePackages ?? []);
        this.isOverridden.set(!!saved.isOverridden);
        this.saving.set(false);
        this.toast.success(`Restored SuperAdmin default packages for ${this.form()?.formName ?? 'form'}.`);
      },
      error: (raw) => {
        this.saving.set(false);
        this.toast.error(toClinicalFormsError(raw).message);
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/clinical-forms/configuration']);
  }
}
