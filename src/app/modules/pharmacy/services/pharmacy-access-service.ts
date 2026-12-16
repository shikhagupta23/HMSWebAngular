import { inject, Injectable, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, shareReplay, tap } from 'rxjs/operators';
import { FeatureAccessKeys } from '../../../shared/constants/feature-access-keys';
import { AuthService } from '../../auth/services/auth-service';
import { PharmacyAccess, PharmacyPermission } from '../models/pharmacy.models';
import { PharmacyApiService } from './pharmacy-api-service';

export const NO_PHARMACY_ACCESS: PharmacyAccess = Object.freeze({ isEnabled: false, permissions: [] });

const ALL_PERMISSIONS: PharmacyPermission[] = [
  'Pharmacy.Medicines.View', 'Pharmacy.Medicines.Manage', 'Pharmacy.Purchases.Manage', 'Pharmacy.Inventory.View',
  'Pharmacy.Inventory.Adjust', 'Pharmacy.Billing.Create', 'Pharmacy.Billing.View', 'Pharmacy.Billing.Cancel',
  'Pharmacy.Refunds.Manage', 'Pharmacy.Reports.View', 'Pharmacy.Locations.Manage',
];

const ROLE_PERMISSIONS: Record<string, PharmacyPermission[]> = {
  admin: ALL_PERMISSIONS,
  pharmacist: ALL_PERMISSIONS.filter((p) => p !== 'Pharmacy.Locations.Manage'),
  receptionist: ['Pharmacy.Medicines.View', 'Pharmacy.Inventory.View', 'Pharmacy.Billing.Create', 'Pharmacy.Billing.View'],
  doctor: ['Pharmacy.Medicines.View', 'Pharmacy.Inventory.View'],
};

/**
 * Server-verified Pharmacy access for the current user (GET /api/pharmacy/access), cached per auth
 * token. Used for menu visibility, route guarding and showing actions. It only drives the UI: every
 * API call is independently authorized by the server.
 */
@Injectable({ providedIn: 'root' })
export class PharmacyAccessService {
  private readonly api = inject(PharmacyApiService);
  private readonly auth = inject(AuthService);

  private readonly state = signal<PharmacyAccess>(NO_PHARMACY_ACCESS);
  /** Current access (no access until loaded). */
  readonly access = this.state.asReadonly();

  private cached$: Observable<PharmacyAccess> | null = null;
  private cachedForToken: string | null = null;

  /** Loads access once per login; falls back to login featureList only if /access endpoint is 404. */
  load(force = false): Observable<PharmacyAccess> {
    const token = this.auth.getToken();
    if (!token) {
      this.reset();
      return of(NO_PHARMACY_ACCESS);
    }
    if (!force && this.cached$ && this.cachedForToken === token) return this.cached$;

    this.cachedForToken = token;
    this.cached$ = this.api.getAccess().pipe(
      catchError((error) => {
        console.warn('[PharmacyAccessService] Failed to load /api/pharmacy/access:', error);
        if (error?.status === 404) {
          return of(this.fallbackFromFeatureList());
        }
        return of(NO_PHARMACY_ACCESS);
      }),
      tap((access) => this.state.set({ isEnabled: !!access?.isEnabled, permissions: access?.permissions ?? [] })),
      shareReplay(1),
    );
    return this.cached$;
  }

  private fallbackFromFeatureList(): PharmacyAccess {
    if (!this.auth.hasFeature(FeatureAccessKeys.Pharmacy)) {
      return NO_PHARMACY_ACCESS;
    }
    const permissions = ROLE_PERMISSIONS[(this.auth.getUserRole() ?? '').toLowerCase()] ?? [];
    return { isEnabled: permissions.length > 0, permissions };
  }

  /** True when the server reports the Pharmacy module enabled for the current user. */
  isEnabled(): boolean {
    return this.state().isEnabled;
  }

  can(permission: PharmacyPermission): boolean {
    const granted = this.state().permissions;
    return granted.includes('*' as PharmacyPermission) || granted.includes(permission);
  }

  canAny(...permissions: PharmacyPermission[]): boolean {
    const granted = this.state().permissions;
    return granted.includes('*' as PharmacyPermission) || permissions.some((p) => granted.includes(p));
  }

  reset(): void {
    this.cached$ = null;
    this.cachedForToken = null;
    this.state.set(NO_PHARMACY_ACCESS);
  }

  /** Home page of the user's role, for redirects away from pages they may not open. */
  homeUrl(): string {
    const role = (this.auth.getUserRole() ?? '').toLowerCase();
    return role === 'admin' || role === 'superadmin' ? '/superadmin' : '/dashboard';
  }

  /** First pharmacy page the user may open. */
  landingUrl(): string {
    if (this.can('Pharmacy.Billing.Create')) return '/pharmacy/billing/new';
    if (this.can('Pharmacy.Inventory.View')) return '/pharmacy/inventory';
    if (this.canAny('Pharmacy.Medicines.View', 'Pharmacy.Medicines.Manage')) return '/pharmacy/medicines';
    return this.homeUrl();
  }
}
