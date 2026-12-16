import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { ToastService } from '../../../../../../shared/services/toast-service';
import {
  ClinicalFormPackageTier,
  ClinicalFormSittingOption,
  FormDefinition,
  HospitalAvailableClinicalForm,
} from '../../models/clinical-forms.models';
import { SavedFormPricingConfig } from '../../renderer/clinical-form-package-tiers-editor/clinical-form-package-tiers-editor';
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
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly loadError = signal<ClinicalFormsError | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly saving = signal(false);

  readonly form = signal<HospitalAvailableClinicalForm | null>(null);
  readonly definition = signal<FormDefinition | null>(null);
  readonly packages = signal<ClinicalFormPackageTier[]>([]);
  readonly sittings = signal<ClinicalFormSittingOption[]>([]);
  readonly isOverridden = signal(false);
  readonly allowAdminPackageChange = signal(false);

  /** Authoritative SuperAdmin gate from getMyHospitalFormPackages. */
  readonly canManage = computed(() => this.allowAdminPackageChange());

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
    this.actionError.set(null);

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
          this.sittings.set(cfg?.effectiveSittings ?? []);
          this.isOverridden.set(!!cfg?.isOverridden);
          this.loading.set(false);
        },
        error: (raw) => {
          this.loadError.set(toClinicalFormsError(raw));
          this.loading.set(false);
        },
      });
  }

  save(payload: SavedFormPricingConfig): void {
    if (!this.canManage() || this.saving()) return;
    this.saving.set(true);
    this.actionError.set(null);
    this.pkgService.saveMyFormPackageConfig(this.templateId, payload.packages, payload.sittings).subscribe({
      next: (saved) => {
        this.allowAdminPackageChange.set(!!saved.allowAdminPackageChange);
        this.packages.set(saved.effectivePackages ?? []);
        this.sittings.set(saved.effectiveSittings ?? payload.sittings);
        this.isOverridden.set(!!saved.isOverridden);
        this.saving.set(false);
        this.toast.success(`Saved packages & sittings for ${this.form()?.formName ?? 'form'}.`);
      },
      error: (raw) => this.handleMutationError(raw),
    });
  }

  resetToDefault(): void {
    if (!this.canManage() || this.saving()) return;
    this.saving.set(true);
    this.actionError.set(null);
    this.pkgService.saveMyFormPackageConfig(this.templateId, null, null).subscribe({
      next: (saved) => {
        this.allowAdminPackageChange.set(!!saved.allowAdminPackageChange);
        this.packages.set(saved.effectivePackages ?? []);
        this.sittings.set(saved.effectiveSittings ?? []);
        this.isOverridden.set(!!saved.isOverridden);
        this.saving.set(false);
        this.toast.success(`Restored SuperAdmin default packages for ${this.form()?.formName ?? 'form'}.`);
      },
      error: (raw) => this.handleMutationError(raw),
    });
  }

  private handleMutationError(raw: unknown): void {
    const err = toClinicalFormsError(raw);
    this.saving.set(false);
    const detail = err.errors.length > 0 ? err.errors.map((e) => e.message).join(' ') : err.message;
    this.actionError.set(detail);
    this.toast.error(detail);
    if (err.kind === 'forbidden') {
      this.allowAdminPackageChange.set(false);
      this.refreshPackagePermission();
    }
  }

  private refreshPackagePermission(): void {
    this.pkgService.getMyHospitalFormPackages().subscribe({
      next: (overview) => {
        this.allowAdminPackageChange.set(!!overview?.allowAdminPackageChange);
        const cfg = (overview?.configs ?? []).find((c) => c.templateId === this.templateId);
        if (cfg) {
          this.packages.set(cfg.effectivePackages ?? []);
          this.sittings.set(cfg.effectiveSittings ?? []);
          this.isOverridden.set(!!cfg.isOverridden);
        }
      },
      error: () => undefined,
    });
  }

  goBack(): void {
    this.router.navigate(['/clinical-forms/configuration']);
  }
}
