import { Component, OnInit, inject, signal } from '@angular/core';
import { ToastService } from '../../../../shared/services/toast-service';
import { Supplier, SupplierSaveRequest } from '../../models/pharmacy.models';
import { PagedList } from '../../services/paged-list';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { textOrNull } from '../../services/pharmacy-utils';

interface SupplierForm {
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  taxNumber: string;
  drugLicenseNumber: string;
  addressLine: string;
  city: string;
  state: string;
  postalCode: string;
  scheme: string;
  isActive: boolean;
}

function emptyForm(): SupplierForm {
  return {
    name: '', contactPerson: '', phone: '', email: '', taxNumber: '', drugLicenseNumber: '',
    addressLine: '', city: '', state: '', postalCode: '', scheme: '', isActive: true,
  };
}

/** Supplier master (route: /pharmacy/suppliers): list, add and edit. */
@Component({
  selector: 'app-pharmacy-suppliers',
  standalone: false,
  templateUrl: './suppliers.html',
})
export class Suppliers implements OnInit {
  private readonly api = inject(PharmacyApiService);
  private readonly toast = inject(ToastService);

  readonly term = signal('');
  readonly status = signal('true');
  readonly list = new PagedList<Supplier>((page, pageSize) =>
    this.api.getSuppliers({ term: this.term().trim(), isActive: this.status() === '' ? null : this.status() === 'true', page, pageSize }),
  );

  /** null = form closed, 0 = new supplier, otherwise the supplier being edited. */
  readonly editingId = signal<number | null>(null);
  readonly form = signal<SupplierForm>(emptyForm());
  readonly saving = signal(false);
  readonly saveError = signal<PharmacyError | null>(null);

  ngOnInit(): void {
    this.list.load();
  }

  search(): void {
    this.list.load(1);
  }

  add(): void {
    this.form.set(emptyForm());
    this.saveError.set(null);
    this.editingId.set(0);
  }

  /** Loads the supplier again before editing so the form never starts from a stale row. */
  edit(supplier: Supplier): void {
    this.api.getSupplier(supplier.id).subscribe({
      next: (s) => {
        this.form.set({
          name: s.name, contactPerson: s.contactPerson ?? '', phone: s.phone ?? '', email: s.email ?? '', taxNumber: s.taxNumber ?? '',
          drugLicenseNumber: s.drugLicenseNumber ?? '', addressLine: s.addressLine ?? '', city: s.city ?? '', state: s.state ?? '',
          postalCode: s.postalCode ?? '', scheme: s.scheme ?? '', isActive: s.isActive,
        });
        this.saveError.set(null);
        this.editingId.set(s.id);
      },
      error: (error) => this.toast.error(toPharmacyError(error).fullMessage),
    });
  }

  close(): void {
    this.editingId.set(null);
  }

  save(): void {
    const id = this.editingId();
    if (id === null || this.saving()) return;
    const f = this.form();
    const request: SupplierSaveRequest = {
      name: f.name.trim(), contactPerson: textOrNull(f.contactPerson), phone: textOrNull(f.phone), email: textOrNull(f.email),
      taxNumber: textOrNull(f.taxNumber), drugLicenseNumber: textOrNull(f.drugLicenseNumber), addressLine: textOrNull(f.addressLine),
      city: textOrNull(f.city), state: textOrNull(f.state), postalCode: textOrNull(f.postalCode), scheme: textOrNull(f.scheme), isActive: f.isActive,
    };
    this.saving.set(true);
    this.saveError.set(null);
    (id === 0 ? this.api.createSupplier(request) : this.api.updateSupplier(id, request)).subscribe({
      next: () => {
        this.saving.set(false);
        this.editingId.set(null);
        this.toast.success(id === 0 ? 'Supplier added.' : 'Supplier saved.');
        if (id === 0) this.list.load(1);
        else this.list.reload();
      },
      error: (error) => {
        this.saving.set(false);
        this.saveError.set(toPharmacyError(error));
      },
    });
  }
}
