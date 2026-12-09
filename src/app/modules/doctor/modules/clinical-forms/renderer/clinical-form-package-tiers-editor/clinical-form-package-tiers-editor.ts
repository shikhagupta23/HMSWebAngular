import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, computed, signal } from '@angular/core';
import {
  ClinicalFormPackageTier,
  FormDefinition,
  FormPackageTreatment,
} from '../../models/clinical-forms.models';
import {
  createDefaultTierPresets,
  createPackageTierId,
  extractFormTreatmentOptions,
} from '../../services/clinical-form-package.service';

@Component({
  selector: 'app-clinical-form-package-tiers-editor',
  standalone: false,
  templateUrl: './clinical-form-package-tiers-editor.html',
})
export class ClinicalFormPackageTiersEditor implements OnChanges {
  @Input() formName = '';
  @Input() definition: FormDefinition | null = null;
  @Input() packages: ClinicalFormPackageTier[] = [];
  @Input() readOnly = false;
  @Input() saving = false;
  @Input() canResetToDefault = false;

  @Output() savePackages = new EventEmitter<ClinicalFormPackageTier[]>();
  @Output() resetToDefault = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  readonly tiers = signal<ClinicalFormPackageTier[]>([]);
  readonly customTreatments = signal<FormPackageTreatment[]>([]);
  readonly showSecondary = signal(false);
  readonly validationError = signal<string | null>(null);
  readonly newCustomInput = signal<Record<string, string | undefined>>({});

  readonly extracted = computed(() => extractFormTreatmentOptions(this.definition));

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['packages'] || changes['definition']) {
      const cloned: ClinicalFormPackageTier[] = (this.packages ?? []).map((t) => ({
        ...t,
        treatments: (t.treatments ?? []).map((tr) => ({ ...tr })),
      }));
      this.tiers.set(cloned);
      this.validationError.set(null);

      // Preserve any custom treatments present on existing tiers
      const extractedKeys = new Set([
        ...this.extracted().primary.map((t) => t.key),
        ...this.extracted().secondary.map((t) => t.key),
      ]);
      const customMap = new Map<string, FormPackageTreatment>();
      for (const tier of cloned) {
        for (const tr of tier.treatments) {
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
      description: '',
      isActive: true,
      treatments: [],
    };
    this.tiers.update((prev) => [...prev, tier]);
    this.validationError.set(null);
  }

  removeTier(tierId: string): void {
    if (this.readOnly) return;
    this.tiers.update((prev) => prev.filter((t) => t.id !== tierId));
    this.validationError.set(null);
  }

  updateTierField<K extends keyof ClinicalFormPackageTier>(
    tierId: string,
    field: K,
    value: ClinicalFormPackageTier[K],
  ): void {
    if (this.readOnly) return;
    this.tiers.update((prev) =>
      prev.map((t) => (t.id === tierId ? { ...t, [field]: value } : t)),
    );
    this.validationError.set(null);
  }

  hasTreatment(tier: ClinicalFormPackageTier, key: string): boolean {
    return tier.treatments.some((t) => t.key === key);
  }

  toggleTreatment(tierId: string, treatment: FormPackageTreatment, checked: boolean): void {
    if (this.readOnly) return;
    this.tiers.update((prev) =>
      prev.map((t) => {
        if (t.id !== tierId) return t;
        const rest = t.treatments.filter((x) => x.key !== treatment.key);
        return {
          ...t,
          treatments: checked ? [...rest, { ...treatment }] : rest,
        };
      }),
    );
  }

  setCustomInput(tierId: string, value: string): void {
    this.newCustomInput.update((prev) => ({ ...prev, [tierId]: value }));
  }

  addCustomTreatment(tierId: string): void {
    if (this.readOnly) return;
    const raw = (this.newCustomInput()[tierId] ?? '').trim();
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
    this.toggleTreatment(tierId, item, true);
    this.setCustomInput(tierId, '');
  }

  save(): void {
    if (this.readOnly || this.saving) return;
    const list = this.tiers().map((t) => ({
      ...t,
      name: t.name.trim(),
      price: Number(t.price ?? 0),
      description: t.description?.trim() || null,
    }));

    const seenNames = new Set<string>();
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (!t.name) {
        this.validationError.set(`Package #${i + 1} needs a name (e.g. Silver, Golden, Diamond).`);
        return;
      }
      if (Number.isNaN(t.price) || t.price < 0) {
        this.validationError.set(`Package "${t.name}" price must be 0 or higher.`);
        return;
      }
      const lower = t.name.toLowerCase();
      if (seenNames.has(lower)) {
        this.validationError.set(`Duplicate package name "${t.name}". Use unique package names per form.`);
        return;
      }
      seenNames.add(lower);
    }

    this.validationError.set(null);
    this.savePackages.emit(list);
  }
}
