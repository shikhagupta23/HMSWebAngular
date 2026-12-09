import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastService } from '../../../../shared/services/toast-service';
import { Medicine, MedicineSaveRequest } from '../../models/pharmacy.models';
import { PharmacyAccessService } from '../../services/pharmacy-access-service';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { PharmacyError, toPharmacyError } from '../../services/pharmacy-error';
import { textOrNull, toNumber } from '../../services/pharmacy-utils';

interface UnitRow {
  id: number | null;
  unitName: string;
  baseUnitQuantity: number | null;
  isSellable: boolean;
}

interface MedicineForm {
  name: string;
  genericName: string;
  brandName: string;
  strength: string;
  dosageForm: string;
  baseUnit: string;
  sku: string;
  barcode: string;
  hsnCode: string;
  taxPercent: number | null;
  reorderLevel: number | null;
  allowFractionalQuantity: boolean;
  requiresPrescription: boolean;
  isControlled: boolean;
  isActive: boolean;
  units: UnitRow[];
}

function emptyForm(): MedicineForm {
  return {
    name: '', genericName: '', brandName: '', strength: '', dosageForm: '', baseUnit: '', sku: '', barcode: '', hsnCode: '',
    taxPercent: 0, reorderLevel: 0, allowFractionalQuantity: false, requiresPrescription: false, isControlled: false, isActive: true, units: [],
  };
}

/** Add or edit a medicine and its pack units (routes: /pharmacy/medicines/new and /pharmacy/medicines/:id). */
@Component({
  selector: 'app-pharmacy-medicine-editor',
  standalone: false,
  templateUrl: './medicine-editor.html',
})
export class MedicineEditor implements OnInit {
  private readonly api = inject(PharmacyApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly access = inject(PharmacyAccessService);

  readonly canEdit = this.access.can('Pharmacy.Medicines.Manage');
  readonly id = signal<number | null>(null);
  readonly form = signal<MedicineForm>(emptyForm());
  readonly loading = signal(false);
  readonly loadError = signal<PharmacyError | null>(null);
  readonly saving = signal(false);
  readonly saveError = signal<PharmacyError | null>(null);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isFinite(id) || id <= 0) return;
    this.id.set(id);
    this.load();
  }

  load(): void {
    const id = this.id();
    if (id === null) return;
    this.loading.set(true);
    this.loadError.set(null);
    this.api.getMedicine(id).subscribe({
      next: (medicine) => {
        this.form.set(toForm(medicine));
        this.loading.set(false);
      },
      error: (error) => {
        this.loadError.set(toPharmacyError(error));
        this.loading.set(false);
      },
    });
  }

  addUnit(): void {
    this.form.update((f) => ({ ...f, units: [...f.units, { id: null, unitName: '', baseUnitQuantity: null, isSellable: true }] }));
  }

  removeUnit(index: number): void {
    this.form.update((f) => ({ ...f, units: f.units.filter((_, i) => i !== index) }));
  }

  save(): void {
    if (this.saving() || !this.canEdit) return;
    const f = this.form();
    const request: MedicineSaveRequest = {
      name: f.name.trim(),
      genericName: textOrNull(f.genericName),
      brandName: textOrNull(f.brandName),
      strength: textOrNull(f.strength),
      dosageForm: textOrNull(f.dosageForm),
      baseUnit: f.baseUnit.trim(),
      sku: textOrNull(f.sku),
      barcode: textOrNull(f.barcode),
      hsnCode: textOrNull(f.hsnCode),
      taxPercent: toNumber(f.taxPercent) ?? 0,
      reorderLevel: toNumber(f.reorderLevel) ?? 0,
      allowFractionalQuantity: f.allowFractionalQuantity,
      requiresPrescription: f.requiresPrescription,
      isControlled: f.isControlled,
      isActive: f.isActive,
      units: f.units.map((u) => ({ id: u.id, unitName: u.unitName.trim(), baseUnitQuantity: toNumber(u.baseUnitQuantity) ?? 0, isSellable: u.isSellable })),
    };

    const id = this.id();
    this.saving.set(true);
    this.saveError.set(null);
    (id === null ? this.api.createMedicine(request) : this.api.updateMedicine(id, request)).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(id === null ? 'Medicine added.' : 'Medicine saved.');
        this.router.navigate(['/pharmacy/medicines']);
      },
      error: (error) => {
        this.saving.set(false);
        this.saveError.set(toPharmacyError(error));
      },
    });
  }
}

function toForm(m: Medicine): MedicineForm {
  return {
    name: m.name, genericName: m.genericName ?? '', brandName: m.brandName ?? '', strength: m.strength ?? '',
    dosageForm: m.dosageForm ?? '', baseUnit: m.baseUnit, sku: m.sku ?? '', barcode: m.barcode ?? '', hsnCode: m.hsnCode ?? '',
    taxPercent: m.taxPercent, reorderLevel: m.reorderLevel, allowFractionalQuantity: m.allowFractionalQuantity,
    requiresPrescription: m.requiresPrescription, isControlled: m.isControlled, isActive: m.isActive,
    units: (m.units ?? [])
      .filter((u) => !u.isBaseUnit && u.isActive)
      .map((u) => ({ id: u.id, unitName: u.unitName, baseUnitQuantity: u.baseUnitQuantity, isSellable: u.isSellable })),
  };
}
