import { Component, OnInit, inject, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ClinicalFormsApiService } from '../../services/clinical-forms-api-service';
import { ClinicalFormsAccessService } from '../../services/clinical-forms-access-service';
import { ClinicalFormPackageService } from '../../services/clinical-form-package.service';
import { ClinicalFormPackageTier, EnabledClinicalForm } from '../../models/clinical-forms.models';
import { toClinicalFormsError } from '../../services/clinical-forms-error';

/** Landing page: the clinical forms enabled for the user's hospital. */
@Component({
  selector: 'app-clinical-forms-home',
  standalone: false,
  templateUrl: './clinical-forms-home.html',
})
export class ClinicalFormsHome implements OnInit {
  private readonly api = inject(ClinicalFormsApiService);
  private readonly packageService = inject(ClinicalFormPackageService, { optional: true });
  readonly access = inject(ClinicalFormsAccessService);

  readonly forms = signal<EnabledClinicalForm[]>([]);
  readonly packagesByTemplate = signal<Record<string, ClinicalFormPackageTier[]>>({});
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    const pkgObs = this.packageService
      ? this.packageService.getMyHospitalFormPackages().pipe(catchError(() => of({ allowAdminPackageChange: false, configs: [] })))
      : of({ allowAdminPackageChange: false, configs: [] });

    forkJoin({ forms: this.api.getEnabledForms(), packages: pkgObs }).subscribe({
      next: ({ forms, packages }) => {
        this.forms.set(forms ?? []);
        const map: Record<string, ClinicalFormPackageTier[]> = {};
        for (const cfg of packages?.configs ?? []) {
          const active = (cfg.effectivePackages ?? []).filter((p) => p.isActive);
          if (active.length > 0) map[cfg.templateId] = active;
        }
        this.packagesByTemplate.set(map);
        this.loading.set(false);
      },
      error: (error) => {
        this.error.set(toClinicalFormsError(error).message);
        this.loading.set(false);
      },
    });
  }
}
