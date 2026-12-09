import { Component, EventEmitter, Input, Output } from '@angular/core';
import {
  ClinicalFormPackageTier,
  FormPackageTreatment,
  SubmissionPackageSelection,
} from '../../models/clinical-forms.models';

/**
 * Optional per-form active package selector shown inside Clinical Forms (submission & preview).
 * Displays all active tiers (e.g. Silver, Golden, Diamond) with price and included treatments.
 */
@Component({
  selector: 'app-clinical-form-package-selector',
  standalone: false,
  templateUrl: './clinical-form-package-selector.html',
})
export class ClinicalFormPackageSelector {
  @Input() packages: ClinicalFormPackageTier[] = [];
  @Input() selectedPackageId: string | null = null;
  @Input() selectedSnapshot: SubmissionPackageSelection | null = null;
  @Input() readOnly = false;
  @Input() busy = false;
  @Input() showApplyTreatments = false;

  @Output() selectPackage = new EventEmitter<ClinicalFormPackageTier | null>();
  @Output() applyTreatments = new EventEmitter<void>();

  get activePackages(): ClinicalFormPackageTier[] {
    return (this.packages ?? []).filter((p) => p.isActive);
  }

  get selectedTier(): ClinicalFormPackageTier | null {
    if (!this.selectedPackageId) return null;
    return this.activePackages.find((p) => p.id === this.selectedPackageId) ?? null;
  }

  get effectiveSelectedTreatments(): FormPackageTreatment[] {
    return this.selectedTier?.treatments ?? this.selectedSnapshot?.treatments ?? [];
  }

  get canApplySelectedTreatments(): boolean {
    if (!this.showApplyTreatments || this.readOnly) return false;
    return this.effectiveSelectedTreatments.some(
      (t) => !!t.sectionKey && !!t.fieldKey && !!t.optionValue,
    );
  }

  onCardClick(tier: ClinicalFormPackageTier): void {
    if (this.readOnly || this.busy) return;
    // Clicking an already-selected card deselects it (package is optional).
    this.selectPackage.emit(this.selectedPackageId === tier.id ? null : tier);
  }

  clearSelection(): void {
    if (this.readOnly || this.busy) return;
    this.selectPackage.emit(null);
  }
}
