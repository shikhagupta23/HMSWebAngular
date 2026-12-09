import { inject, Injectable } from '@angular/core';
import { AuthService } from '../../auth/services/auth-service';
import { PharmacyPermission } from '../models/pharmacy.models';

const ALL: PharmacyPermission[] = [
  'Pharmacy.Medicines.View', 'Pharmacy.Medicines.Manage', 'Pharmacy.Purchases.Manage', 'Pharmacy.Inventory.View',
  'Pharmacy.Inventory.Adjust', 'Pharmacy.Billing.Create', 'Pharmacy.Billing.View', 'Pharmacy.Billing.Cancel',
  'Pharmacy.Refunds.Manage', 'Pharmacy.Reports.View', 'Pharmacy.Locations.Manage',
];

/**
 * Role to permission map. It must match PharmacyOptions.RolePermissions on the server
 * (MediPilot.Pharmacy/PharmacyOptions.cs); change both together.
 */
const ROLE_PERMISSIONS: Record<string, PharmacyPermission[]> = {
  admin: ALL,
  pharmacist: ALL.filter((p) => p !== 'Pharmacy.Locations.Manage'),
  receptionist: ['Pharmacy.Medicines.View', 'Pharmacy.Inventory.View', 'Pharmacy.Billing.Create', 'Pharmacy.Billing.View'],
  doctor: ['Pharmacy.Medicines.View', 'Pharmacy.Inventory.View'],
};

/**
 * What the signed-in user may do in the Pharmacy module. This only decides which menu items, pages and
 * buttons are shown; the server authorizes every request on its own and remains the source of truth.
 */
@Injectable({ providedIn: 'root' })
export class PharmacyAccessService {
  private readonly auth = inject(AuthService);

  private permissions(): PharmacyPermission[] {
    return ROLE_PERMISSIONS[(this.auth.getUserRole() ?? '').toLowerCase()] ?? [];
  }

  /** True when the user's role has any pharmacy permission at all. */
  isEnabled(): boolean {
    return this.permissions().length > 0;
  }

  can(permission: PharmacyPermission): boolean {
    return this.permissions().includes(permission);
  }

  canAny(...permissions: PharmacyPermission[]): boolean {
    const granted = this.permissions();
    return permissions.some((p) => granted.includes(p));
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
