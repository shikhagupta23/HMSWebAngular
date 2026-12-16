import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, computed, signal } from '@angular/core';
import {
  ClinicalFormPackageTier,
  ClinicalFormSittingOption,
  FormDefinition,
  FormPackageTreatment,
} from '../../models/clinical-forms.models';
import {
  createDefaultTierPresets,
  createPackageTierId,
  createSittingOptionId,
  extractFormTreatmentOptions,
} from '../../services/clinical-form-package.service';

export type PackageEditorTab = 'packages' | 'sittings';

export interface SavedFormPricingConfig {
  packages: ClinicalFormPackageTier[];
  sittings: ClinicalFormSittingOption[];
}

@Component({
  selector: 'app-clinical-form-package-tiers-editor',
  standalone: false,
  templateUrl: './clinical-form-package-tiers-editor.html',
})
export class ClinicalFormPackageTiersEditor implements OnChanges {
  @Input() formName = '';
  @Input() definition: FormDefinition | null = null;
  @Input() packages: ClinicalFormPackageTier[] = [];
  @Input() sittings: ClinicalFormSittingOption[] = [];
  @Input() readOnly = false;
  @Input() saving = false;
  @Input() canResetToDefault = false;

  @Output() savePackages = new EventEmitter<ClinicalFormPackageTier[]>();
  @Output() saveConfig = new EventEmitter<SavedFormPricingConfig>();
  @Output() resetToDefault = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  readonly activeTab = signal<PackageEditorTab>('packages');
  readonly tiers = signal<ClinicalFormPackageTier[]>([]);
  readonly sittingItems = signal<ClinicalFormSittingOption[]>([]);
  readonly customTreatments = signal<FormPackageTreatment[]>([]);
  readonly showSecondary = signal(false);
  readonly validationError = signal<string | null>(null);
  readonly newCustomInput = signal<Record<string, string | undefined>>({});

  readonly extracted = computed(() => extractFormTreatmentOptions(this.definition));
  readonly activeItems = computed<(ClinicalFormPackageTier | ClinicalFormSittingOption)[]>(() =>
    this.activeTab() === 'packages' ? this.tiers() : this.sittingItems(),
  );

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['packages'] || changes['sittings'] || changes['definition']) {
      const clonedTiers: ClinicalFormPackageTier[] = (this.packages ?? []).map((t) => ({
        ...t,
        sittings: t.sittings != null ? Number(t.sittings) : 1,
        treatments: (t.treatments ?? []).map((tr) => ({ ...tr })),
      }));
      const clonedSittings: ClinicalFormSittingOption[] = (this.sittings ?? []).map((s) => ({
        ...s,
        sittings: s.sittings != null ? Number(s.sittings) : 1,
        treatments: (s.treatments ?? []).map((tr) => ({ ...tr })),
      }));
      this.tiers.set(clonedTiers);
      this.sittingItems.set(clonedSittings);
      this.validationError.set(null);

      // Preserve any custom treatments present on existing tiers or sitting items
      const extractedKeys = new Set([
        ...this.extracted().primary.map((t) => t.key),
        ...this.extracted().secondary.map((t) => t.key),
      ]);
      const customMap = new Map<string, FormPackageTreatment>();
      for (const item of [...clonedTiers, ...clonedSittings]) {
        for (const tr of item.treatments) {
          if (tr.isCustom || !extractedKeys.has(tr.key)) {
            customMap.set(tr.key, { ...tr, isCustom: true });
          }
        }
      }
      this.customTreatments.set(Array.from(customMap.values()));
    }
  }

  addStandardPresets(): void {
    if (this.readOnly) return;
    const existingNames = new Set(this.tiers().map((t) => t.name.trim().toLowerCase()));
    const presets = createDefaultTierPresets().filter(
      (p) => !existingNames.has(p.name.toLowerCase()),
    );
    if (presets.length === 0) return;
    this.tiers.update((prev) => [...prev, ...presets]);
    this.validationError.set(null);
  }

  addCustomTier(): void {
    if (this.readOnly) return;
    const tier: ClinicalFormPackageTier = {
      id: createPackageTierId(`package-${this.tiers().length + 1}`),
      name: '',
      price: 0,
      sittings: 1,
      description: '',
      isActive: true,
      treatments: [],
    };
    this.tiers.update((prev) => [...prev, tier]);
    this.validationError.set(null);
  }

  addCustomSitting(): void {
    if (this.readOnly) return;
    const item: ClinicalFormSittingOption = {
      id: createSittingOptionId(`sitting-${this.sittingItems().length + 1}`),
      name: '',
      price: 0,
      sittings: 1,
      description: '',
      isActive: true,
      treatments: [],
    };
    this.sittingItems.update((prev) => [...prev, item]);
    this.validationError.set(null);
  }

  addSittingsFromTreatments(): void {
    if (this.readOnly) return;
    const primary = this.extracted().primary;
    if (!primary.length) return;
    const existingNames = new Set(this.sittingItems().map((s) => s.name.trim().toLowerCase()));
    const added: ClinicalFormSittingOption[] = primary
      .filter((tr) => !existingNames.has(tr.label.trim().toLowerCase()))
      .map((tr) => ({
        id: createSittingOptionId(tr.label),
        name: tr.label,
        price: 0,
        sittings: 1,
        description: 'Per sitting charge',
        isActive: true,
        treatments: [{ ...tr }],
      }));
    if (added.length === 0) return;
    this.sittingItems.update((prev) => [...prev, ...added]);
    this.validationError.set(null);
  }

  removeActiveItem(itemId: string): void {
    if (this.readOnly) return;
    if (this.activeTab() === 'packages') {
      this.tiers.update((prev) => prev.filter((t) => t.id !== itemId));
    } else {
      this.sittingItems.update((prev) => prev.filter((s) => s.id !== itemId));
    }
    this.validationError.set(null);
  }

  updateActiveItemField(
    itemId: string,
    field: 'name' | 'price' | 'description' | 'isActive',
    value: string | number | boolean,
  ): void {
    if (this.readOnly) return;
    if (this.activeTab() === 'packages') {
      this.tiers.update((prev) =>
        prev.map((t) => (t.id === itemId ? { ...t, [field]: value } : t)),
      );
    } else {
      this.sittingItems.update((prev) =>
        prev.map((s) => (s.id === itemId ? { ...s, [field]: value } : s)),
      );
    }
    this.validationError.set(null);
  }

  updateActiveItemSittings(itemId: string, raw: string): void {
    if (this.readOnly) return;
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? null : Number(trimmed);
    if (this.activeTab() === 'packages') {
      this.tiers.update((prev) =>
        prev.map((t) => (t.id === itemId ? { ...t, sittings: parsed } : t)),
      );
    } else {
      this.sittingItems.update((prev) =>
        prev.map((s) => (s.id === itemId ? { ...s, sittings: parsed } : s)),
      );
    }
    this.validationError.set(null);
  }

  asTier(item: ClinicalFormPackageTier | ClinicalFormSittingOption): ClinicalFormPackageTier {
    return item as ClinicalFormPackageTier;
  }

  hasTreatment(item: { treatments: FormPackageTreatment[] }, key: string): boolean {
    return item.treatments.some((t) => t.key === key);
  }

  toggleTreatment(itemId: string, treatment: FormPackageTreatment, checked: boolean): void {
    if (this.readOnly) return;
    const updateList = <T extends { id: string; treatments: FormPackageTreatment[] }>(prev: T[]): T[] =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const rest = item.treatments.filter((x) => x.key !== treatment.key);
        return {
          ...item,
          treatments: checked ? [...rest, { ...treatment }] : rest,
        };
      });

    if (this.activeTab() === 'packages') {
      this.tiers.update(updateList);
    } else {
      this.sittingItems.update(updateList);
    }
  }

  setCustomInput(itemId: string, value: string): void {
    this.newCustomInput.update((prev) => ({ ...prev, [itemId]: value }));
  }

  addCustomTreatment(itemId: string): void {
    if (this.readOnly) return;
    const raw = (this.newCustomInput()[itemId] ?? '').trim();
    if (!raw) return;

    const slug =
      raw
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'custom';
    const key = `custom:${slug}`;
    const item: FormPackageTreatment = { key, label: raw, isCustom: true };

    this.customTreatments.update((prev) =>
      prev.some((c) => c.key === key) ? prev : [...prev, item],
    );
    this.toggleTreatment(itemId, item, true);
    this.setCustomInput(itemId, '');
  }

  save(): void {
    if (this.readOnly || this.saving) return;

    const tierList: ClinicalFormPackageTier[] = this.tiers().map((t) => ({
      ...t,
      id: (t.id ?? '').trim(),
      name: t.name.trim(),
      price: Number(t.price ?? 0),
      sittings: t.sittings === null || t.sittings === undefined ? null : Number(t.sittings),
      description: t.description?.trim() || null,
    }));

    const tierErr = this.validatePricingList(tierList, 'Package');
    if (tierErr) {
      this.activeTab.set('packages');
      this.validationError.set(tierErr);
      return;
    }

    const sittingList: ClinicalFormSittingOption[] = this.sittingItems().map((s) => ({
      ...s,
      id: (s.id ?? '').trim(),
      name: s.name.trim(),
      price: Number(s.price ?? 0),
      sittings: s.sittings === null || s.sittings === undefined ? null : Number(s.sittings),
      description: s.description?.trim() || null,
    }));

    const sittingErr = this.validatePricingList(sittingList, 'Sitting');
    if (sittingErr) {
      this.activeTab.set('sittings');
      this.validationError.set(sittingErr);
      return;
    }

    this.validationError.set(null);
    this.savePackages.emit(tierList);
    this.saveConfig.emit({ packages: tierList, sittings: sittingList });
  }

  private validatePricingList(
    list: Array<ClinicalFormPackageTier | ClinicalFormSittingOption>,
    label: string,
  ): string | null {
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item.id) {
        return `${label} #${i + 1} is missing an identifier.`;
      }
      const lowerId = item.id.toLowerCase();
      if (seenIds.has(lowerId)) {
        return `Duplicate ${label.toLowerCase()} identifier "${item.id}".`;
      }
      seenIds.add(lowerId);

      if (!item.name) {
        return `${label} #${i + 1} needs a name${label === 'Package' ? ' (e.g. Silver, Golden, Diamond)' : ''}.`;
      }
      if (Number.isNaN(item.price) || !Number.isFinite(item.price) || item.price < 0) {
        return `${label} "${item.name}" price must be 0 or higher.`;
      }
      const sittings = item.sittings;
      if (sittings === null || sittings === undefined || !Number.isInteger(sittings) || sittings < 1) {
        return `${label} "${item.name}" sittings must be a whole number of 1 or more.`;
      }
      const lower = item.name.toLowerCase();
      if (seenNames.has(lower)) {
        return `Duplicate ${label.toLowerCase()} name "${item.name}". Use unique ${label.toLowerCase()} names per form.`;
      }
      seenNames.add(lower);
    }
    return null;
  }
}
