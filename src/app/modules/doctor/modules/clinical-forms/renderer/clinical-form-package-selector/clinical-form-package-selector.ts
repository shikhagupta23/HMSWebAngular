import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, signal } from '@angular/core';
import {
  ClinicalFormPackageTier,
  ClinicalFormSittingOption,
  FormPackageTreatment,
  SubmissionPackageSelection,
  SubmissionPricingMode,
} from '../../models/clinical-forms.models';

export interface PricingSelectionChange {
  mode: SubmissionPricingMode;
  item: ClinicalFormPackageTier | ClinicalFormSittingOption;
  sittings?: number;
}

/**
 * Optional per-form Package / Per-Sitting selector shown inside Clinical Forms (submission & preview).
 * Lets staff choose between configured Packages (e.g. Silver, Golden, Diamond with sitting count)
 * or Per-Sitting options (with per-sitting price and optional sitting count/number).
 */
@Component({
  selector: 'app-clinical-form-package-selector',
  standalone: false,
  templateUrl: './clinical-form-package-selector.html',
})
export class ClinicalFormPackageSelector implements OnChanges {
  @Input() packages: ClinicalFormPackageTier[] = [];
  @Input() sittings: ClinicalFormSittingOption[] = [];
  @Input() selectedPackageId: string | null = null;
  @Input() selectedSnapshot: SubmissionPackageSelection | null = null;
  @Input() readOnly = false;
  @Input() busy = false;
  @Input() showApplyTreatments = false;

  @Output() selectPackage = new EventEmitter<ClinicalFormPackageTier | null>();
  @Output() selectPricing = new EventEmitter<PricingSelectionChange | null>();
  @Output() applyTreatments = new EventEmitter<void>();

  readonly mode = signal<SubmissionPricingMode>('package');
  readonly sittingCount = signal<number>(1);
  private userPickedMode = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedSnapshot'] || changes['selectedPackageId']) {
      if (this.selectedSnapshot?.pricingMode === 'sitting') {
        this.mode.set('sitting');
        this.sittingCount.set(Math.max(1, this.selectedSnapshot.sittings ?? 1));
      } else if (this.selectedSnapshot?.packageId) {
        this.mode.set('package');
      }
    }

    if ((changes['packages'] || changes['sittings']) && !this.selectedSnapshot?.packageId && !this.userPickedMode) {
      if (this.activePackages.length === 0 && this.activeSittings.length > 0) {
        this.mode.set('sitting');
      } else if (this.activePackages.length > 0) {
        this.mode.set('package');
      }
    }
  }

  get activePackages(): ClinicalFormPackageTier[] {
    return (this.packages ?? []).filter((p) => p.isActive);
  }

  get activeSittings(): ClinicalFormSittingOption[] {
    return (this.sittings ?? []).filter((s) => s.isActive);
  }

  get snapshotMode(): SubmissionPricingMode {
    return this.selectedSnapshot?.pricingMode === 'sitting' ? 'sitting' : 'package';
  }

  get selectedTier(): ClinicalFormPackageTier | null {
    if (!this.selectedPackageId || this.snapshotMode !== 'package') return null;
    return this.activePackages.find((p) => p.id === this.selectedPackageId) ?? null;
  }

  get selectedSitting(): ClinicalFormSittingOption | null {
    if (!this.selectedPackageId || this.snapshotMode !== 'sitting') return null;
    return this.activeSittings.find((s) => s.id === this.selectedPackageId) ?? null;
  }

  get hasSelectedInactiveSnapshot(): boolean {
    if (!this.selectedSnapshot?.packageId) return false;
    return this.snapshotMode === 'sitting' ? !this.selectedSitting : !this.selectedTier;
  }

  get effectiveSelectedTreatments(): FormPackageTreatment[] {
    if (this.selectedSnapshot?.packageId && this.selectedSnapshot.packageId === this.selectedPackageId) {
      return this.selectedSnapshot.treatments ?? this.selectedTier?.treatments ?? this.selectedSitting?.treatments ?? [];
    }
    return this.selectedTier?.treatments ?? this.selectedSitting?.treatments ?? this.selectedSnapshot?.treatments ?? [];
  }

  get canApplySelectedTreatments(): boolean {
    if (!this.showApplyTreatments || this.readOnly) return false;
    return this.effectiveSelectedTreatments.some(
      (t) => !!t.sectionKey && !!t.fieldKey && !!t.optionValue,
    );
  }

  get activeSittingUnitPrice(): number {
    return this.selectedSitting?.price ?? this.selectedSnapshot?.perSittingPrice ?? 0;
  }

  get activeSittingTotalPrice(): number {
    return this.activeSittingUnitPrice * this.sittingCount();
  }

  switchMode(next: SubmissionPricingMode): void {
    if (this.busy) return;
    this.userPickedMode = true;
    this.mode.set(next);
  }

  onPackageCardClick(tier: ClinicalFormPackageTier): void {
    if (this.readOnly || this.busy) return;
    const isSame = this.selectedPackageId === tier.id && this.snapshotMode === 'package';
    if (isSame) {
      this.selectPackage.emit(null);
      this.selectPricing.emit(null);
      return;
    }
    this.selectPackage.emit(tier);
    this.selectPricing.emit({ mode: 'package', item: tier, sittings: tier.sittings ?? 1 });
  }

  onSittingCardClick(sitting: ClinicalFormSittingOption): void {
    if (this.readOnly || this.busy) return;
    const isSame = this.selectedPackageId === sitting.id && this.snapshotMode === 'sitting';
    if (isSame) {
      this.selectPackage.emit(null);
      this.selectPricing.emit(null);
      return;
    }
    const count = Math.max(1, Math.floor(Number(sitting.sittings ?? 1)) || 1);
    this.sittingCount.set(count);
    this.selectPricing.emit({ mode: 'sitting', item: sitting, sittings: count });
  }

  onSittingCountChange(raw: string): void {
    if (this.readOnly || this.busy) return;
    const parsed = Math.floor(Number(raw));
    const count = Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
    this.sittingCount.set(count);
    const currentSitting = this.selectedSitting;
    if (currentSitting) {
      this.selectPricing.emit({ mode: 'sitting', item: currentSitting, sittings: count });
    }
  }

  clearSelection(): void {
    if (this.readOnly || this.busy) return;
    this.selectPackage.emit(null);
    this.selectPricing.emit(null);
  }
}
