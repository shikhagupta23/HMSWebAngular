import { Component, OnInit, inject, signal } from '@angular/core';
import { ToastService } from '../../../../shared/services/toast-service';
import { Medicine } from '../../models/pharmacy.models';
import { PagedList } from '../../services/paged-list';
import { PharmacyAccessService } from '../../services/pharmacy-access-service';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { toPharmacyError } from '../../services/pharmacy-error';

/** Medicine master (route: /pharmacy/medicines). Medicines are shared by all locations of the hospital. */
@Component({
  selector: 'app-pharmacy-medicine-list',
  standalone: false,
  templateUrl: './medicine-list.html',
})
export class MedicineList implements OnInit {
  private readonly api = inject(PharmacyApiService);
  private readonly toast = inject(ToastService);
  readonly access = inject(PharmacyAccessService);

  readonly term = signal('');
  /** '' = all, 'true' = active, 'false' = inactive */
  readonly status = signal('true');
  readonly busyId = signal<number | null>(null);

  readonly list = new PagedList<Medicine>((page, pageSize) =>
    this.api.getMedicines({ term: this.term().trim(), isActive: this.status() === '' ? null : this.status() === 'true', page, pageSize }),
  );

  ngOnInit(): void {
    this.list.load();
  }

  search(): void {
    this.list.load(1);
  }

  toggle(medicine: Medicine): void {
    if (this.busyId() !== null) return;
    const activate = !medicine.isActive;
    if (!activate && !window.confirm(`Deactivate ${medicine.name}? It will no longer appear in billing or purchases.`)) return;
    this.busyId.set(medicine.id);
    this.api.setMedicineStatus(medicine.id, activate).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(activate ? 'Medicine activated.' : 'Medicine deactivated.');
        this.list.reload();
      },
      error: (error) => {
        this.busyId.set(null);
        this.toast.error(toPharmacyError(error).fullMessage);
      },
    });
  }
}
