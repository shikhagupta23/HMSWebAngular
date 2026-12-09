import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ClinicalFormsApiService } from '../../services/clinical-forms-api-service';
import { ClinicalFormPackageService } from '../../services/clinical-form-package.service';
import { ClinicalFormsError, toClinicalFormsError } from '../../services/clinical-forms-error';
import { ClinicalFormModel, FormIssue, ValidationMode } from '../../engine/clinical-form-model';
import { ClinicalFormPackageTier, EffectiveClinicalForm } from '../../models/clinical-forms.models';

/**
 * Renders the hospital's effective form (published version + hospital configuration) without saving
 * anything. Lets staff and administrators see exactly what will be filled in, with their own edit rights.
 */
@Component({
  selector: 'app-clinical-form-preview',
  standalone: false,
  templateUrl: './clinical-form-preview.html',
})
export class ClinicalFormPreview implements OnInit {
  private readonly api = inject(ClinicalFormsApiService);
  private readonly packageService = inject(ClinicalFormPackageService, { optional: true });
  private readonly route = inject(ActivatedRoute);

  readonly form = signal<EffectiveClinicalForm | null>(null);
  readonly packages = signal<ClinicalFormPackageTier[]>([]);
  readonly selectedPackageId = signal<string | null>(null);
  readonly loading = signal(true);
  readonly error = signal<ClinicalFormsError | null>(null);
  readonly issues = signal<FormIssue[] | null>(null);
  private model: ClinicalFormModel | null = null;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const templateId = this.route.snapshot.paramMap.get('templateId') ?? '';
    this.loading.set(true);
    this.error.set(null);

    const pkgObs = this.packageService
      ? this.packageService.getMyHospitalFormPackages().pipe(catchError(() => of(null)))
      : of(null);

    forkJoin({ form: this.api.getEffectiveForm(templateId), packages: pkgObs }).subscribe({
      next: ({ form, packages }) => {
        this.form.set(form);
        const cfg = (packages?.configs ?? []).find((c) => c.templateId === templateId);
        this.packages.set((cfg?.effectivePackages ?? []).filter((p) => p.isActive));
        this.loading.set(false);
      },
      error: (error) => {
        this.error.set(toClinicalFormsError(error));
        this.loading.set(false);
      },
    });
  }

  onSelectPackage(tier: ClinicalFormPackageTier | null): void {
    this.selectedPackageId.set(tier?.id ?? null);
  }

  onModelReady(model: ClinicalFormModel): void {
    this.model = model;
    this.issues.set(null);
  }

  check(mode: ValidationMode): void {
    this.issues.set(this.model ? this.model.validate(mode) : []);
  }
}
