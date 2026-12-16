import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ApiEndpoints } from '../../../../../shared/constants/api-endpoints';
import { ApiService } from '../../../../../shared/services/api-service';
import { safeStorage } from '../../../../../shared/utils/storage.util';
import { AuthService } from '../../../../auth/services/auth-service';
import { resolveOptions } from '../engine/clinical-form-engine';
import {
  ClinicalFormApiResponse,
  ClinicalFormPackageConfig,
  ClinicalFormPackageTier,
  ClinicalFormSittingOption,
  FormDefinition,
  FormPackageTreatment,
  HospitalFormPackageConfigView,
  HospitalFormPackagePermission,
  MyHospitalFormPackagesOverview,
  SaveFormPackageConfigRequestDto,
  SaveHospitalFormPackageConfigRequestDto,
  SetHospitalFormPackagePermissionRequestDto,
  SetSubmissionPackageRequestDto,
  SubmissionPackageSelection,
  SubmissionPricingMode,
} from '../models/clinical-forms.models';
import { ClinicalFormsError, toClinicalFormsError } from './clinical-forms-error';

const LOCAL_STORE_KEY = 'hms_clinical_form_tier_packages_v1';

const TREATMENT_FIELD_PATTERN = /treat|plan|therap|proced|service|program|package|session|graft|regimen/i;
const TRIVIAL_OPTION_SET_PATTERN = /^(yesNo|presentAbsent|ticked)$/i;
const OPTION_FIELD_TYPES = new Set(['checkboxGroup', 'select', 'radio']);

interface LocalHospitalPermissionEntry {
  hospitalId: string;
  hospitalName?: string;
  allowAdminPackageChange: boolean;
  updatedAt: string;
}

interface LocalTierPackageStore {
  /** SuperAdmin default packages & per-sitting options per templateId. */
  formDefaults: Record<string, { packages: ClinicalFormPackageTier[]; sittings?: ClinicalFormSittingOption[]; updatedAt: string }>;
  /** Hospital-wide permission flag per hospitalId (managed by SuperAdmin). */
  hospitalPermissions: Record<string, LocalHospitalPermissionEntry>;
  /** Per-hospital package & sitting overrides: hospitalId -> templateId -> config. */
  hospitalOverrides: Record<string, Record<string, { packages: ClinicalFormPackageTier[]; sittings?: ClinicalFormSittingOption[]; updatedAt: string }>>;
  /** Selected package or per-sitting option per submissionId. */
  submissionSelections: Record<string, SubmissionPackageSelection>;
}

function emptyStore(): LocalTierPackageStore {
  return {
    formDefaults: {},
    hospitalPermissions: {},
    hospitalOverrides: {},
    submissionSelections: {},
  };
}

function isEndpointUnavailable(error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse)) return false;
  if (error.status === 404) {
    const body = error.error;
    if (body && typeof body === 'object' && 'isSuccess' in body && body.isSuccess === false) {
      return false;
    }
    return true;
  }
  return error.status === 0 || error.status === 405 || error.status === 501;
}

function clonePricingItems<T extends { treatments?: FormPackageTreatment[] }>(items: T[] | null | undefined): T[] {
  return (items ?? []).map((item) => ({
    ...item,
    treatments: (item.treatments ?? []).map((tr) => ({ ...tr })),
  }));
}

function createItemId(name: string, fallbackPrefix: string): string {
  const slug =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || fallbackPrefix;
  return `${slug}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createPackageTierId(name: string): string {
  return createItemId(name, 'tier');
}

export function createSittingOptionId(name: string): string {
  return createItemId(name, 'sitting');
}

/** Starter 3-tier presets (Silver, Golden, Diamond) for a clinical form. */
export function createDefaultTierPresets(): ClinicalFormPackageTier[] {
  return [
    { id: createPackageTierId('Silver'), name: 'Silver', price: 0, sittings: 4, description: 'Essential care package', isActive: true, treatments: [] },
    { id: createPackageTierId('Golden'), name: 'Golden', price: 0, sittings: 6, description: 'Standard care package', isActive: true, treatments: [] },
    { id: createPackageTierId('Diamond'), name: 'Diamond', price: 0, sittings: 10, description: 'Comprehensive care package', isActive: true, treatments: [] },
  ];
}

export interface ExtractedFormTreatments {
  /** Options from treatment/plan/procedure/therapy sections or fields. */
  primary: FormPackageTreatment[];
  /** Other selectable options from the form (excluding generic yes/no toggles). */
  secondary: FormPackageTreatment[];
}

/**
 * Extracts selectable treatment/service options from a Clinical Form's FormDefinition.
 * Prioritizes treatment/plan/therapy fields (like Hair Form's `treatmentPlan.planOptions`)
 * and keeps other multi-option fields available as secondary choices.
 */
export function extractFormTreatmentOptions(definition: FormDefinition | null | undefined): ExtractedFormTreatments {
  if (!definition?.sections) return { primary: [], secondary: [] };

  const primary: FormPackageTreatment[] = [];
  const secondary: FormPackageTreatment[] = [];
  const seen = new Set<string>();

  for (const section of definition.sections) {
    for (const field of section.fields ?? []) {
      if (!OPTION_FIELD_TYPES.has(field.type)) continue;
      if (field.optionSet && TRIVIAL_OPTION_SET_PATTERN.test(field.optionSet)) continue;

      const options = resolveOptions(definition, section, field);
      if (!options.length) continue;

      const isYesNo =
        options.length <= 2 &&
        options.every((o) => /^(yes|no|present|absent|positive|negative|unknown)$/i.test(o.value));
      const isTreatmentField =
        TREATMENT_FIELD_PATTERN.test(section.key) ||
        TREATMENT_FIELD_PATTERN.test(section.title) ||
        TREATMENT_FIELD_PATTERN.test(field.key) ||
        TREATMENT_FIELD_PATTERN.test(field.label);

      if (isYesNo && !isTreatmentField) continue;

      for (const opt of options) {
        if (opt.value === 'other' || opt.value === 'none') continue;
        const key = `${section.key}.${field.key}:${opt.value}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const item: FormPackageTreatment = {
          key,
          label: opt.label,
          sectionKey: section.key,
          sectionTitle: section.title,
          fieldKey: field.key,
          fieldLabel: field.label,
          optionValue: opt.value,
          isCustom: false,
        };

        if (isTreatmentField) primary.push(item);
        else secondary.push(item);
      }
    }
  }

  return { primary, secondary };
}

/**
 * Manages per-form treatment packages (e.g. Silver / Golden / Diamond with price & form treatments)
 * and SuperAdmin -> Admin package-management permissions.
 * Calls ClinicalFormPackageAPI endpoints first; falls back cleanly to browser storage when
 * backend endpoints are not deployed yet (HTTP 404/405/501/0).
 */
@Injectable({ providedIn: 'root' })
export class ClinicalFormPackageService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService, { optional: true });
  private readonly urls = ApiEndpoints.CLINICAL_FORM_PACKAGES;

  /** True when backend endpoints returned 404/unavailable and browser storage fallback is active. */
  readonly usingLocalFallback = signal(false);

  // ------------------------------------------------------------------ SuperAdmin: per-form default packages

  getFormPackageConfigs(): Observable<ClinicalFormPackageConfig[]> {
    return this.unwrap<ClinicalFormPackageConfig[]>(
      this.api.get<ClinicalFormApiResponse<ClinicalFormPackageConfig[]>>(this.urls.GET_FORM_PACKAGE_CONFIGS),
    ).pipe(
      catchError((err) => {
        if (!isEndpointUnavailable(err)) return throwError(() => toClinicalFormsError(err));
        this.usingLocalFallback.set(true);
        const store = this.readStore();
        return of(
          Object.entries(store.formDefaults).map(([templateId, entry]) => ({
            templateId,
            packages: clonePricingItems(entry.packages),
            sittings: clonePricingItems(entry.sittings),
            updatedAt: entry.updatedAt,
          })),
        );
      }),
    );
  }

  saveFormPackageConfig(
    templateId: string,
    packages: ClinicalFormPackageTier[],
    sittings?: ClinicalFormSittingOption[],
  ): Observable<ClinicalFormPackageConfig> {
    const body: SaveFormPackageConfigRequestDto =
      sittings !== undefined ? { packages, sittings } : { packages };
    return this.unwrap<ClinicalFormPackageConfig>(
      this.api.put<ClinicalFormApiResponse<ClinicalFormPackageConfig>>(
        this.urls.SAVE_FORM_PACKAGE_CONFIG(templateId),
        body,
      ),
    ).pipe(
      catchError((err) => {
        if (!isEndpointUnavailable(err)) return throwError(() => toClinicalFormsError(err));
        this.usingLocalFallback.set(true);
        const store = this.readStore();
        const now = new Date().toISOString();
        const savedPackages = clonePricingItems(packages);
        const existingSittings = store.formDefaults[templateId]?.sittings ?? [];
        const savedSittings = sittings !== undefined ? clonePricingItems(sittings) : clonePricingItems(existingSittings);
        store.formDefaults[templateId] = { packages: savedPackages, sittings: savedSittings, updatedAt: now };
        this.writeStore(store);
        return of({
          templateId,
          packages: savedPackages,
          ...(sittings !== undefined ? { sittings: savedSittings } : {}),
          updatedAt: now,
        });
      }),
    );
  }

  // ------------------------------------------------------------------ SuperAdmin: hospital Admin permissions

  getHospitalPermissions(): Observable<HospitalFormPackagePermission[]> {
    return this.unwrap<HospitalFormPackagePermission[]>(
      this.api.get<ClinicalFormApiResponse<HospitalFormPackagePermission[]>>(this.urls.GET_HOSPITAL_PERMISSIONS),
    ).pipe(
      catchError((err) => {
        if (!isEndpointUnavailable(err)) return throwError(() => toClinicalFormsError(err));
        this.usingLocalFallback.set(true);
        const store = this.readStore();
        return of(
          Object.values(store.hospitalPermissions).map((p) => ({
            hospitalId: p.hospitalId,
            hospitalName: p.hospitalName,
            allowAdminPackageChange: !!p.allowAdminPackageChange,
            updatedAt: p.updatedAt,
          })),
        );
      }),
    );
  }

  setHospitalPermission(
    hospitalId: string,
    allowAdminPackageChange: boolean,
    hospitalName?: string,
  ): Observable<HospitalFormPackagePermission> {
    const body: SetHospitalFormPackagePermissionRequestDto = {
      hospitalId,
      allowAdminPackageChange,
    };
    return this.unwrap<HospitalFormPackagePermission>(
      this.api.post<ClinicalFormApiResponse<HospitalFormPackagePermission>>(this.urls.SET_HOSPITAL_PERMISSION, body),
    ).pipe(
      catchError((err) => {
        if (!isEndpointUnavailable(err)) return throwError(() => toClinicalFormsError(err));
        this.usingLocalFallback.set(true);
        const store = this.readStore();
        const now = new Date().toISOString();
        store.hospitalPermissions[hospitalId] = {
          hospitalId,
          hospitalName,
          allowAdminPackageChange,
          updatedAt: now,
        };
        this.writeStore(store);
        return of({
          hospitalId,
          hospitalName,
          allowAdminPackageChange,
          updatedAt: now,
        });
      }),
    );
  }

  // ------------------------------------------------------------------ Hospital Admin & Staff: hospital form packages

  /** Never sends hospitalId: the server takes it from the caller's JWT. */
  getMyHospitalFormPackages(): Observable<MyHospitalFormPackagesOverview> {
    return this.unwrap<MyHospitalFormPackagesOverview>(
      this.api.get<ClinicalFormApiResponse<MyHospitalFormPackagesOverview>>(this.urls.GET_MY_HOSPITAL_FORM_PACKAGES),
    ).pipe(
      catchError((err) => {
        if (!isEndpointUnavailable(err)) return throwError(() => toClinicalFormsError(err));
        this.usingLocalFallback.set(true);
        return of(this.buildLocalHospitalOverview());
      }),
    );
  }

  /**
   * Saves hospital-specific packages & per-sitting options (names, prices, sittings, treatments) for one clinical form.
   * Passing `packages = null` resets the form back to SuperAdmin's default configuration.
   */
  saveMyFormPackageConfig(
    templateId: string,
    packages: ClinicalFormPackageTier[] | null,
    sittings?: ClinicalFormSittingOption[] | null,
  ): Observable<HospitalFormPackageConfigView> {
    const body: SaveHospitalFormPackageConfigRequestDto =
      packages === null
        ? (sittings !== undefined ? { packages: null, sittings: null } : { packages: null })
        : (sittings !== undefined ? { packages, sittings } : { packages });
    return this.unwrap<HospitalFormPackageConfigView>(
      this.api.put<ClinicalFormApiResponse<HospitalFormPackageConfigView>>(
        this.urls.SAVE_MY_FORM_PACKAGE_CONFIG(templateId),
        body,
      ),
    ).pipe(
      catchError((err) => {
        if (!isEndpointUnavailable(err)) return throwError(() => toClinicalFormsError(err));
        this.usingLocalFallback.set(true);
        const store = this.readStore();
        const hospitalId = this.currentHospitalId();
        const allowed = !!store.hospitalPermissions[hospitalId]?.allowAdminPackageChange;
        if (!allowed) {
          return throwError(
            () =>
              new ClinicalFormsError(
                'forbidden',
                403,
                'SuperAdmin has not granted permission to manage clinical form packages for this hospital.',
              ),
          );
        }

        const now = new Date().toISOString();
        if (!store.hospitalOverrides[hospitalId]) {
          store.hospitalOverrides[hospitalId] = {};
        }
        if (packages === null) {
          delete store.hospitalOverrides[hospitalId][templateId];
        } else {
          const prevSittings = store.hospitalOverrides[hospitalId][templateId]?.sittings ?? store.formDefaults[templateId]?.sittings ?? [];
          store.hospitalOverrides[hospitalId][templateId] = {
            packages: clonePricingItems(packages),
            sittings: sittings !== undefined ? clonePricingItems(sittings ?? []) : clonePricingItems(prevSittings),
            updatedAt: now,
          };
        }
        this.writeStore(store);
        return of(this.buildLocalConfigView(store, hospitalId, templateId, allowed));
      }),
    );
  }

  // ------------------------------------------------------------------ Submission: patient form package / sitting selection

  getSubmissionPackage(submissionId: string): Observable<SubmissionPackageSelection | null> {
    return this.unwrap<SubmissionPackageSelection | null>(
      this.api.get<ClinicalFormApiResponse<SubmissionPackageSelection | null>>(
        this.urls.GET_SUBMISSION_PACKAGE(submissionId),
      ),
    ).pipe(
      catchError((err) => {
        if (!isEndpointUnavailable(err)) return throwError(() => toClinicalFormsError(err));
        this.usingLocalFallback.set(true);
        const store = this.readStore();
        return of(store.submissionSelections[submissionId] ?? null);
      }),
    );
  }

  setSubmissionPackage(
    submissionId: string,
    templateId: string,
    item: ClinicalFormPackageTier | ClinicalFormSittingOption | null,
    options?: { pricingMode?: SubmissionPricingMode; sittings?: number | null; perSittingPrice?: number | null },
  ): Observable<SubmissionPackageSelection> {
    const mode: SubmissionPricingMode | null = item ? (options?.pricingMode ?? 'package') : null;
    const isSitting = mode === 'sitting';
    const itemSittings = (item as ClinicalFormPackageTier | ClinicalFormSittingOption | null)?.sittings ?? null;
    const sittingCount = item
      ? isSitting
        ? Math.max(1, Math.floor(Number(options?.sittings ?? itemSittings ?? 1)) || 1)
        : (options?.sittings ?? itemSittings)
      : null;
    const unitPrice = item && isSitting ? Number(options?.perSittingPrice ?? item.price ?? 0) : null;
    const totalPrice = item
      ? isSitting
        ? (unitPrice ?? 0) * (sittingCount ?? 1)
        : item.price
      : null;

    const payload: SetSubmissionPackageRequestDto = item
      ? {
          templateId,
          ...(mode ? { pricingMode: mode } : {}),
          packageId: item.id,
          packageName: item.name,
          price: totalPrice,
          ...(sittingCount != null ? { sittings: sittingCount } : {}),
          ...(unitPrice != null ? { perSittingPrice: unitPrice } : {}),
          treatments: item.treatments,
        }
      : {
          templateId,
          packageId: null,
          treatments: [],
        };
    return this.unwrap<SubmissionPackageSelection>(
      this.api.put<ClinicalFormApiResponse<SubmissionPackageSelection>>(
        this.urls.SET_SUBMISSION_PACKAGE(submissionId),
        payload,
      ),
    ).pipe(
      catchError((err) => {
        if (!isEndpointUnavailable(err)) return throwError(() => toClinicalFormsError(err));
        this.usingLocalFallback.set(true);
        const store = this.readStore();
        const selection: SubmissionPackageSelection = {
          submissionId,
          templateId,
          pricingMode: mode,
          packageId: item?.id ?? null,
          packageName: item?.name ?? null,
          price: totalPrice,
          sittings: sittingCount,
          perSittingPrice: unitPrice,
          treatments: (item?.treatments ?? []).map((t) => ({ ...t })),
          selectedAt: new Date().toISOString(),
        };
        if (!item) delete store.submissionSelections[submissionId];
        else store.submissionSelections[submissionId] = selection;
        this.writeStore(store);
        return of(selection);
      }),
    );
  }

  // ------------------------------------------------------------------ helpers

  private unwrap<T>(request: Observable<ClinicalFormApiResponse<T>>): Observable<T> {
    return request.pipe(
      map((response) => {
        if (!response || response.isSuccess === false) {
          throw new ClinicalFormsError(
            'validation',
            200,
            response?.message || 'The request was not successful.',
            response?.errors ?? [],
          );
        }
        this.usingLocalFallback.set(false);
        return response.data;
      }),
    );
  }

  private buildLocalHospitalOverview(): MyHospitalFormPackagesOverview {
    const store = this.readStore();
    const hospitalId = this.currentHospitalId();
    const allowAdminPackageChange = !!store.hospitalPermissions[hospitalId]?.allowAdminPackageChange;
    const overrides = store.hospitalOverrides[hospitalId] ?? {};
    const templateIds = new Set<string>([...Object.keys(store.formDefaults), ...Object.keys(overrides)]);

    const configs = Array.from(templateIds).map((templateId) =>
      this.buildLocalConfigView(store, hospitalId, templateId, allowAdminPackageChange),
    );
    return { allowAdminPackageChange, configs };
  }

  private buildLocalConfigView(
    store: LocalTierPackageStore,
    hospitalId: string,
    templateId: string,
    allowAdminPackageChange: boolean,
  ): HospitalFormPackageConfigView {
    const def = store.formDefaults[templateId];
    const ovr = store.hospitalOverrides[hospitalId]?.[templateId];
    const defaultPackages = clonePricingItems(def?.packages);
    const hospitalPackages = ovr ? clonePricingItems(ovr.packages) : null;
    const defaultSittings = clonePricingItems(def?.sittings);
    const hospitalSittings = ovr && ovr.sittings !== undefined ? clonePricingItems(ovr.sittings) : null;
    return {
      templateId,
      allowAdminPackageChange,
      defaultPackages,
      hospitalPackages,
      effectivePackages: hospitalPackages ?? defaultPackages,
      defaultSittings,
      hospitalSittings,
      effectiveSittings: hospitalSittings ?? defaultSittings,
      isOverridden: !!ovr,
      updatedAt: ovr?.updatedAt ?? def?.updatedAt ?? null,
    };
  }

  private currentHospitalId(): string {
    const user = this.auth?.getUser?.();
    return user?.hospitalId ? String(user.hospitalId) : 'default-hospital';
  }

  private readStore(): LocalTierPackageStore {
    const raw = safeStorage.get(LOCAL_STORE_KEY);
    if (!raw || typeof raw !== 'object') return emptyStore();
    return {
      formDefaults: raw.formDefaults && typeof raw.formDefaults === 'object' ? raw.formDefaults : {},
      hospitalPermissions:
        raw.hospitalPermissions && typeof raw.hospitalPermissions === 'object' ? raw.hospitalPermissions : {},
      hospitalOverrides:
        raw.hospitalOverrides && typeof raw.hospitalOverrides === 'object' ? raw.hospitalOverrides : {},
      submissionSelections:
        raw.submissionSelections && typeof raw.submissionSelections === 'object' ? raw.submissionSelections : {},
    };
  }

  private writeStore(store: LocalTierPackageStore): void {
    safeStorage.set(LOCAL_STORE_KEY, store);
  }
}
