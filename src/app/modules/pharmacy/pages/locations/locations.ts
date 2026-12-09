import { Component, OnInit, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { ToastService } from '../../../../shared/services/toast-service';
import { UsersService } from '../../../superadmin/services/users-service';
import { LocationSaveRequest, PharmacyLocation } from '../../models/pharmacy.models';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyContextService } from '../../services/pharmacy-context-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { textOrNull } from '../../services/pharmacy-utils';

interface LocationForm {
  name: string;
  code: string;
  address: string;
  phone: string;
  taxNumber: string;
  drugLicenseNumber: string;
  isActive: boolean;
}

interface StaffUser {
  id: string;
  name: string;
  role: string;
}

function emptyForm(): LocationForm {
  return { name: '', code: '', address: '', phone: '', taxNumber: '', drugLicenseNumber: '', isActive: true };
}

/**
 * Pharmacy locations (route: /pharmacy/locations): the counters or stores that hold stock, and the
 * staff allowed to work in each. A location with no assigned staff is open to every pharmacy user.
 */
@Component({
  selector: 'app-pharmacy-locations',
  standalone: false,
  templateUrl: './locations.html',
})
export class Locations implements OnInit {
  private readonly api = inject(PharmacyApiService);
  private readonly users = inject(UsersService);
  private readonly toast = inject(ToastService);
  readonly ctx = inject(PharmacyContextService);

  /** null = form closed, 0 = new location, otherwise the location being edited. */
  readonly editingId = signal<number | null>(null);
  readonly form = signal<LocationForm>(emptyForm());
  readonly saving = signal(false);
  readonly saveError = signal<PharmacyError | null>(null);

  /** Location whose staff assignment is open. */
  readonly staffFor = signal<PharmacyLocation | null>(null);
  readonly staff = signal<StaffUser[]>([]);
  readonly assigned = signal<Set<string>>(new Set());
  readonly staffLoading = signal(false);
  readonly staffError = signal<PharmacyError | null>(null);
  readonly staffSaving = signal(false);

  ngOnInit(): void {
    this.ctx.load(true).subscribe();
  }

  add(): void {
    this.form.set(emptyForm());
    this.saveError.set(null);
    this.staffFor.set(null);
    this.editingId.set(0);
  }

  edit(l: PharmacyLocation): void {
    this.form.set({
      name: l.name, code: l.code ?? '', address: l.address ?? '', phone: l.phone ?? '', taxNumber: l.taxNumber ?? '',
      drugLicenseNumber: l.drugLicenseNumber ?? '', isActive: l.isActive,
    });
    this.saveError.set(null);
    this.staffFor.set(null);
    this.editingId.set(l.id);
  }

  close(): void {
    this.editingId.set(null);
  }

  save(): void {
    const id = this.editingId();
    if (id === null || this.saving()) return;
    const f = this.form();
    const request: LocationSaveRequest = {
      name: f.name.trim(), code: textOrNull(f.code), address: textOrNull(f.address), phone: textOrNull(f.phone),
      taxNumber: textOrNull(f.taxNumber), drugLicenseNumber: textOrNull(f.drugLicenseNumber), isActive: f.isActive,
    };
    this.saving.set(true);
    this.saveError.set(null);
    (id === 0 ? this.api.createLocation(request) : this.api.updateLocation(id, request)).subscribe({
      next: () => {
        this.saving.set(false);
        this.editingId.set(null);
        this.toast.success(id === 0 ? 'Location created.' : 'Location saved.');
        this.ctx.load(true).subscribe();
      },
      error: (error) => {
        this.saving.set(false);
        this.saveError.set(toPharmacyError(error));
      },
    });
  }

  openStaff(location: PharmacyLocation): void {
    this.editingId.set(null);
    this.staffFor.set(location);
    this.staffLoading.set(true);
    this.staffError.set(null);
    forkJoin({
      assigned: this.api.getLocationUsers(location.id),
      users: this.users.getUsers(1, 500, '', ''),
    }).subscribe({
      next: ({ assigned, users }) => {
        const rows: any[] = users?.dataList ?? users?.items ?? users?.data ?? (Array.isArray(users) ? users : []);
        const staff = rows
          .map((u) => ({ id: String(u.userId ?? u.id ?? ''), name: String(u.userName ?? u.fullName ?? u.email ?? ''), role: String(u.userRole ?? u.role ?? '') }))
          .filter((u) => u.id && u.role.toLowerCase() !== 'patient');
        // Keep assigned users that the user list did not return, so saving never drops them silently.
        for (const id of assigned) {
          if (!staff.some((u) => u.id === id)) staff.push({ id, name: id, role: '' });
        }
        this.staff.set(staff);
        this.assigned.set(new Set(assigned));
        this.staffLoading.set(false);
      },
      error: (error) => {
        this.staffError.set(toPharmacyError(error));
        this.staffLoading.set(false);
      },
    });
  }

  toggleStaff(id: string, checked: boolean): void {
    this.assigned.update((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  saveStaff(): void {
    const location = this.staffFor();
    if (!location || this.staffSaving()) return;
    this.staffSaving.set(true);
    this.staffError.set(null);
    this.api.setLocationUsers(location.id, [...this.assigned()]).subscribe({
      next: () => {
        this.staffSaving.set(false);
        this.staffFor.set(null);
        this.toast.success('Staff assignment saved.');
        this.ctx.load(true).subscribe();
      },
      error: (error) => {
        this.staffSaving.set(false);
        this.staffError.set(toPharmacyError(error));
      },
    });
  }
}
