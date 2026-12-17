import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ToastService } from '../../../../shared/services/toast-service';
import { AuthService } from '../../../auth/services/auth-service';
import {
  HospitalWhatsAppConfigResponse,
  HospitalWhatsAppMetadata,
  HospitalWhatsAppTemplateDto,
  SaveHospitalWhatsAppConfigRequest,
  SaveSingleHospitalWhatsAppTemplateRequest,
  TestHospitalWhatsAppRequest,
  WhatsAppHeaderType,
  WhatsAppHospitalOption,
  WhatsAppOptionMetadata,
  WhatsAppSendResult,
} from '../../models/whatsapp-config.models';
import { WhatsAppConfigService } from '../../services/whatsapp-config.service';

export const DATE_FORMAT_PRESETS: readonly string[] = [
  'dd MMM yyyy',
  'dd-MM-yyyy',
  'yyyy-MM-dd',
  'MM/dd/yyyy',
  'dd/MM/yyyy',
];

export const TIME_FORMAT_PRESETS: readonly string[] = [
  'hh:mm tt',
  'HH:mm',
  'hh:mm:ss tt',
  'HH:mm:ss',
];

export const FALLBACK_METADATA: HospitalWhatsAppMetadata = {
  defaultApiUrl: 'https://resiliohub.com/api',
  defaultDateFormat: 'dd MMM yyyy',
  defaultTimeFormat: 'hh:mm tt',
  events: [
    {
      key: 'AppointmentBooking',
      label: 'Appointment Booking',
      description: 'Triggered when an appointment is booked.',
      sampleValue: 'AppointmentBooking',
    },
    {
      key: 'AppointmentRescheduled',
      label: 'Appointment Rescheduled',
      description: 'Triggered when appointment date, doctor, or details are updated.',
      sampleValue: 'AppointmentRescheduled',
    },
    {
      key: 'AppointmentCancelled',
      label: 'Appointment Cancelled',
      description: 'Triggered when appointment status changes to Cancelled.',
      sampleValue: 'AppointmentCancelled',
    },
    {
      key: 'AppointmentFollowUp',
      label: 'Appointment Follow-Up',
      description: 'Triggered by prescription follow-up or manual reminder.',
      sampleValue: 'AppointmentFollowUp',
    },
    {
      key: 'AppointmentCompleted',
      label: 'Appointment Completed',
      description: 'Triggered when appointment status changes to Completed.',
      sampleValue: 'AppointmentCompleted',
    },
  ],
  headerTypes: [
    { key: 'None', label: 'None', description: 'Static or no header', sampleValue: '' },
    { key: 'Text', label: 'Text', description: 'Dynamic text variable {{1}}', sampleValue: '' },
    { key: 'Image', label: 'Image', description: 'Public HTTPS image URL', sampleValue: '' },
    { key: 'Video', label: 'Video', description: 'Public HTTPS video URL', sampleValue: '' },
    {
      key: 'Document',
      label: 'Document',
      description: 'Public HTTPS document URL with filename',
      sampleValue: '',
    },
  ],
  variableKeys: [
    { key: 'PatientName', label: 'Patient Name', description: 'Patient full name', sampleValue: 'Rahul Sharma' },
    { key: 'DoctorName', label: 'Doctor Name', description: 'Doctor name without Dr. prefix', sampleValue: 'Abhinav' },
    { key: 'DoctorFullName', label: 'Doctor Full Name', description: 'Doctor name with Dr. prefix', sampleValue: 'Dr. Abhinav' },
    { key: 'AppointmentDate', label: 'Appointment Date', description: 'Appointment date in IST', sampleValue: '16 Dec 2026' },
    { key: 'AppointmentTime', label: 'Appointment Time', description: 'Appointment time in IST', sampleValue: '04:30 PM' },
    { key: 'AppointmentDateTime', label: 'Appointment Date & Time', description: 'Combined IST date & time', sampleValue: '16 Dec 2026 04:30 PM' },
    { key: 'HospitalName', label: 'Hospital Name', description: 'Hospital registered name', sampleValue: 'City Care Hospital' },
    { key: 'VisitReason', label: 'Visit Reason', description: 'Appointment visit reason / note', sampleValue: 'General Checkup' },
    { key: 'FollowUpDate', label: 'Follow-Up Date', description: 'Next follow-up date in IST', sampleValue: '23 Dec 2026' },
    { key: 'FollowUpDays', label: 'Follow-Up Days', description: 'Days until follow-up', sampleValue: '7' },
  ],
};

function isValidHttpUrl(value: string, requireHttps = false): boolean {
  try {
    const parsed = new URL(value.trim());
    if (requireHttps) return parsed.protocol === 'https:';
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function prettyFormatProviderResponse(raw: string | null | undefined): string {
  if (!raw) return '';
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function mergeOptionMetadata(
  serverItems: WhatsAppOptionMetadata[] | undefined | null,
  fallbackItems: WhatsAppOptionMetadata[],
): WhatsAppOptionMetadata[] {
  const merged = new Map<string, WhatsAppOptionMetadata>();
  for (const item of serverItems ?? []) {
    if (item?.key) merged.set(item.key, item);
  }
  for (const item of fallbackItems) {
    if (!merged.has(item.key)) merged.set(item.key, item);
  }
  return Array.from(merged.values());
}

export interface TemplateDraft extends HospitalWhatsAppTemplateDto {
  _uid: string;
  _savedOnServer: boolean;
}

export interface TemplatePreviewItem {
  index: number;
  key: string;
  label: string;
  sampleValue: string;
}

let nextTemplateUid = 1;
function createTemplateUid(): string {
  return `tpl-uid-${nextTemplateUid++}`;
}

@Component({
  selector: 'app-whatsapp-settings',
  standalone: false,
  templateUrl: './whatsapp-settings.html',
  styleUrl: './whatsapp-settings.scss',
})
export class WhatsAppSettingsComponent implements OnInit {
  private readonly whatsAppService = inject(WhatsAppConfigService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly dateFormatPresets = DATE_FORMAT_PRESETS;
  readonly timeFormatPresets = TIME_FORMAT_PRESETS;

  readonly userRole = signal<string>((this.authService.getUserRole() ?? '').trim());
  readonly isSuperAdmin = computed(() => this.userRole().toLowerCase() === 'superadmin');
  readonly isAdmin = computed(() => this.userRole().toLowerCase() === 'admin');
  readonly hasAccess = computed(() => this.isSuperAdmin() || this.isAdmin());

  readonly loadingInit = signal(true);
  readonly loadingConfig = signal(false);
  readonly saving = signal(false);
  readonly savingTemplateUid = signal<string | null>(null);
  readonly deletingTemplateUid = signal<string | null>(null);
  readonly confirmDeleteUid = signal<string | null>(null);
  readonly loadError = signal<string | null>(null);
  readonly connectionSubmitted = signal(false);
  readonly submittedTemplateUids = signal<ReadonlySet<string>>(new Set());

  readonly metadata = signal<HospitalWhatsAppMetadata>(FALLBACK_METADATA);
  readonly hospitals = signal<WhatsAppHospitalOption[]>([]);
  readonly selectedHospitalId = signal<string>('');

  readonly configHospitalId = signal<string>('');
  readonly configHospitalName = signal<string>('');
  readonly isConfigured = signal<boolean>(false);
  readonly hasApiToken = signal<boolean>(false);
  readonly maskedApiToken = signal<string>('');
  readonly updatedAt = signal<string | null>(null);

  // Connection fields
  readonly isActive = signal<boolean>(false);
  readonly apiUrl = signal<string>(FALLBACK_METADATA.defaultApiUrl);
  readonly apiToken = signal<string>('');
  readonly showApiToken = signal<boolean>(false);

  // Multi-template state (unbounded N templates per hospital)
  readonly templates = signal<TemplateDraft[]>([]);
  readonly expandedUids = signal<ReadonlySet<string>>(new Set());

  // Dirty tracking snapshot
  private readonly savedSnapshot = signal<string>('');

  // Test modal state
  readonly showTestModal = signal<boolean>(false);
  readonly testing = signal<boolean>(false);
  readonly testSubmitted = signal<boolean>(false);
  readonly testPhoneNumber = signal<string>('');
  readonly testEventKey = signal<string>('AppointmentBooking');
  readonly testPatientName = signal<string>('');
  readonly testDoctorName = signal<string>('');
  readonly testHospitalName = signal<string>('');
  readonly testAppointmentDateLocal = signal<string>('');
  readonly testVisitReason = signal<string>('');
  readonly testResult = signal<WhatsAppSendResult | null>(null);
  readonly testError = signal<string | null>(null);

  readonly eventMap = computed<Map<string, WhatsAppOptionMetadata>>(
    () => new Map(this.metadata().events.map((e) => [e.key, e])),
  );

  readonly variableMap = computed<Map<string, WhatsAppOptionMetadata>>(
    () => new Map(this.metadata().variableKeys.map((v) => [v.key, v])),
  );

  readonly testEventSuggestions = computed<string[]>(() => {
    const keys = new Set<string>();
    for (const t of this.templates()) {
      const k = t.eventKey.trim();
      if (k) keys.add(k);
    }
    for (const ev of this.metadata().events) {
      if (ev.key) keys.add(ev.key);
    }
    return Array.from(keys);
  });

  readonly isDirty = computed(() => {
    const snap = this.savedSnapshot();
    if (!snap) return false;
    return this.buildStateSnapshot() !== snap;
  });

  readonly formattedProviderResponse = computed(() =>
    prettyFormatProviderResponse(this.testResult()?.providerResponse),
  );

  readonly connectionErrors = computed<Record<string, string>>(() => {
    const errors: Record<string, string> = {};

    if (this.isSuperAdmin() && !this.selectedHospitalId()) {
      errors['hospitalId'] = 'Select a hospital first.';
    }

    const url = this.apiUrl().trim();
    if (!url) {
      errors['apiUrl'] = 'ResilioHub API URL is required.';
    } else if (!isValidHttpUrl(url, false)) {
      errors['apiUrl'] = 'Enter a valid http:// or https:// URL.';
    }

    if (!this.hasApiToken() && !this.apiToken().trim()) {
      errors['apiToken'] = 'API Token is required for first-time configuration.';
    }

    return errors;
  });

  readonly templateErrorsByUid = computed<Record<string, Record<string, string>>>(() => {
    const list = this.templates();
    const keyCounts = new Map<string, number>();
    for (const tpl of list) {
      const k = tpl.eventKey.trim().toLowerCase();
      if (k) keyCounts.set(k, (keyCounts.get(k) ?? 0) + 1);
    }

    const all: Record<string, Record<string, string>> = {};
    for (const tpl of list) {
      all[tpl._uid] = this.computeTemplateErrors(tpl, keyCounts);
    }
    return all;
  });

  ngOnInit(): void {
    if (!this.hasAccess()) {
      this.loadingInit.set(false);
      return;
    }
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.loadingInit.set(true);
    this.loadError.set(null);

    const metadata$ = this.whatsAppService.getMetadata().pipe(
      catchError((err) => {
        console.error('Failed to load WhatsApp metadata', err);
        return of(null);
      }),
    );

    if (this.isSuperAdmin()) {
      forkJoin({
        meta: metadata$,
        hospitals: this.whatsAppService.getHospitals(),
      }).subscribe({
        next: ({ meta, hospitals }) => {
          this.applyMetadata(meta?.data);
          this.hospitals.set(hospitals);
          this.loadingInit.set(false);
        },
        error: (err) => {
          this.loadError.set(this.extractErrorMessage(err, 'Failed to load hospitals or metadata.'));
          this.loadingInit.set(false);
        },
      });
    } else {
      forkJoin({
        meta: metadata$,
        config: this.whatsAppService.getConfig(),
      }).subscribe({
        next: ({ meta, config }) => {
          this.applyMetadata(meta?.data);
          if (!config?.isSuccess || !config.data) {
            this.loadError.set(config?.message || 'Failed to load WhatsApp configuration.');
          } else {
            this.applyConfigResponse(config.data);
          }
          this.loadingInit.set(false);
        },
        error: (err) => {
          this.loadError.set(
            this.extractErrorMessage(err, 'Failed to load WhatsApp configuration.'),
          );
          this.loadingInit.set(false);
        },
      });
    }
  }

  onHospitalSelected(hospitalId: string | null | undefined): void {
    const id = (hospitalId ?? '').trim();
    this.selectedHospitalId.set(id);
    this.connectionSubmitted.set(false);
    this.submittedTemplateUids.set(new Set());
    this.confirmDeleteUid.set(null);
    this.loadError.set(null);

    if (!id) {
      this.resetLoadedConfig();
      return;
    }

    this.loadHospitalConfig(id);
  }

  reloadCurrentConfig(): void {
    if (this.isSuperAdmin()) {
      if (!this.selectedHospitalId()) {
        this.loadInitialData();
        return;
      }
      this.loadHospitalConfig(this.selectedHospitalId());
    } else {
      this.loadHospitalConfig();
    }
  }

  private loadHospitalConfig(hospitalId?: string): void {
    this.loadingConfig.set(true);
    this.loadError.set(null);

    this.whatsAppService.getConfig(hospitalId).subscribe({
      next: (res) => {
        if (!res?.isSuccess || !res.data) {
          this.loadError.set(res?.message || 'Failed to load hospital WhatsApp configuration.');
        } else {
          this.applyConfigResponse(res.data);
        }
        this.loadingConfig.set(false);
      },
      error: (err) => {
        this.loadError.set(
          this.extractErrorMessage(err, 'Failed to load hospital WhatsApp configuration.'),
        );
        this.loadingConfig.set(false);
      },
    });
  }

  private applyMetadata(meta?: HospitalWhatsAppMetadata | null): void {
    if (!meta) return;
    this.metadata.set({
      defaultApiUrl: meta.defaultApiUrl || FALLBACK_METADATA.defaultApiUrl,
      defaultDateFormat: meta.defaultDateFormat || FALLBACK_METADATA.defaultDateFormat,
      defaultTimeFormat: meta.defaultTimeFormat || FALLBACK_METADATA.defaultTimeFormat,
      events: mergeOptionMetadata(meta.events, FALLBACK_METADATA.events),
      headerTypes: mergeOptionMetadata(meta.headerTypes, FALLBACK_METADATA.headerTypes),
      variableKeys: mergeOptionMetadata(meta.variableKeys, FALLBACK_METADATA.variableKeys),
    });
  }

  private applyConfigResponse(config: HospitalWhatsAppConfigResponse): void {
    const meta = this.metadata();
    this.configHospitalId.set(config.hospitalId);
    this.configHospitalName.set(config.hospitalName);
    this.isConfigured.set(!!config.isConfigured);
    this.hasApiToken.set(!!config.hasApiToken);
    this.maskedApiToken.set(config.maskedApiToken || '');
    this.updatedAt.set(config.updatedAt ?? null);

    this.isActive.set(!!config.isActive);
    this.apiUrl.set(config.apiUrl || meta.defaultApiUrl || 'https://resiliohub.com/api');
    this.apiToken.set('');
    this.showApiToken.set(false);
    this.connectionSubmitted.set(false);
    this.submittedTemplateUids.set(new Set());
    this.confirmDeleteUid.set(null);

    const drafts: TemplateDraft[] = (config.templates ?? []).map((t) => ({
      _uid: createTemplateUid(),
      _savedOnServer: true,
      id: t.id,
      eventKey: t.eventKey,
      templateName: t.templateName ?? '',
      headerType: t.headerType ?? 'None',
      headerVariableKey: t.headerVariableKey ?? null,
      headerMediaUrl: t.headerMediaUrl ?? null,
      headerMediaFilename: t.headerMediaFilename ?? null,
      bodyVariableKeys: [...(t.bodyVariableKeys ?? [])],
      dateFormat: t.dateFormat || meta.defaultDateFormat || 'dd MMM yyyy',
      timeFormat: t.timeFormat || meta.defaultTimeFormat || 'hh:mm tt',
      isActive: !!t.isActive,
    }));

    this.templates.set(drafts);
    this.expandedUids.set(new Set(drafts.slice(0, 1).map((t) => t._uid)));
    this.savedSnapshot.set(this.buildStateSnapshot());
  }

  private resetLoadedConfig(): void {
    this.configHospitalId.set('');
    this.configHospitalName.set('');
    this.isConfigured.set(false);
    this.hasApiToken.set(false);
    this.maskedApiToken.set('');
    this.updatedAt.set(null);
    this.isActive.set(false);
    this.apiUrl.set(this.metadata().defaultApiUrl);
    this.apiToken.set('');
    this.templates.set([]);
    this.expandedUids.set(new Set());
    this.savedSnapshot.set('');
  }

  private generateDefaultEventKey(): string {
    const existing = new Set(this.templates().map((t) => t.eventKey.trim().toLowerCase()));
    for (const ev of this.metadata().events) {
      if (!existing.has(ev.key.toLowerCase())) {
        return ev.key;
      }
    }
    let counter = this.templates().length + 1;
    while (existing.has(`template_${counter}`)) {
      counter++;
    }
    return `Template_${counter}`;
  }

  addTemplate(eventKey?: string): void {
    const meta = this.metadata();
    const uid = createTemplateUid();
    const draft: TemplateDraft = {
      _uid: uid,
      _savedOnServer: false,
      eventKey: eventKey?.trim() || this.generateDefaultEventKey(),
      templateName: '',
      headerType: 'None',
      headerVariableKey: null,
      headerMediaUrl: null,
      headerMediaFilename: null,
      bodyVariableKeys: [],
      dateFormat: meta.defaultDateFormat || 'dd MMM yyyy',
      timeFormat: meta.defaultTimeFormat || 'hh:mm tt',
      isActive: true,
    };

    this.templates.update((list) => [...list, draft]);
    this.expandedUids.update((set) => {
      const next = new Set(set);
      next.add(uid);
      return next;
    });
  }

  toggleExpanded(uid: string): void {
    this.expandedUids.update((set) => {
      const next = new Set(set);
      if (next.has(uid)) {
        next.delete(uid);
      } else {
        next.add(uid);
      }
      return next;
    });
  }

  isExpanded(uid: string): boolean {
    return this.expandedUids().has(uid);
  }

  eventLabel(eventKey: string): string {
    return this.eventMap().get(eventKey.trim())?.label || eventKey.trim() || 'New Template';
  }

  eventDescription(eventKey: string): string {
    return this.eventMap().get(eventKey.trim())?.description || '';
  }

  updateTemplate(uid: string, patch: Partial<HospitalWhatsAppTemplateDto>): void {
    this.templates.update((list) =>
      list.map((tpl) => {
        if (tpl._uid !== uid) return tpl;
        const next: TemplateDraft = { ...tpl, ...patch };
        if (patch.headerType !== undefined) {
          if (patch.headerType === 'None') {
            next.headerVariableKey = null;
            next.headerMediaUrl = null;
            next.headerMediaFilename = null;
          } else if (patch.headerType === 'Text') {
            next.headerMediaUrl = null;
            next.headerMediaFilename = null;
          } else if (patch.headerType === 'Image' || patch.headerType === 'Video') {
            next.headerVariableKey = null;
            next.headerMediaFilename = null;
          } else if (patch.headerType === 'Document') {
            next.headerVariableKey = null;
          }
        }
        return next;
      }),
    );
  }

  addBodyVariable(uid: string): void {
    const tpl = this.templates().find((t) => t._uid === uid);
    if (!tpl) return;
    this.updateTemplate(uid, { bodyVariableKeys: [...tpl.bodyVariableKeys, ''] });
  }

  updateBodyVariable(uid: string, index: number, value: string | null | undefined): void {
    const tpl = this.templates().find((t) => t._uid === uid);
    if (!tpl) return;
    const next = [...tpl.bodyVariableKeys];
    next[index] = value ?? '';
    this.updateTemplate(uid, { bodyVariableKeys: next });
  }

  moveBodyVariable(uid: string, index: number, delta: -1 | 1): void {
    const tpl = this.templates().find((t) => t._uid === uid);
    if (!tpl) return;
    const next = [...tpl.bodyVariableKeys];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    this.updateTemplate(uid, { bodyVariableKeys: next });
  }

  removeBodyVariable(uid: string, index: number): void {
    const tpl = this.templates().find((t) => t._uid === uid);
    if (!tpl) return;
    this.updateTemplate(uid, {
      bodyVariableKeys: tpl.bodyVariableKeys.filter((_, i) => i !== index),
    });
  }

  getDatePresetValue(format: string): string {
    return this.dateFormatPresets.includes(format) ? format : '__custom__';
  }

  onDatePresetChange(uid: string, preset: string): void {
    if (preset !== '__custom__') {
      this.updateTemplate(uid, { dateFormat: preset });
    }
  }

  getTimePresetValue(format: string): string {
    return this.timeFormatPresets.includes(format) ? format : '__custom__';
  }

  onTimePresetChange(uid: string, preset: string): void {
    if (preset !== '__custom__') {
      this.updateTemplate(uid, { timeFormat: preset });
    }
  }

  getHeaderPreviewText(tpl: HospitalWhatsAppTemplateDto): string | null {
    if (tpl.headerType === 'Text') {
      const sample = tpl.headerVariableKey
        ? this.variableMap().get(tpl.headerVariableKey)?.sampleValue || tpl.headerVariableKey
        : '(not selected)';
      return `Header {{1}} = ${sample}`;
    }
    if (tpl.headerType === 'Image' || tpl.headerType === 'Video') {
      return `Header [${tpl.headerType}] = ${tpl.headerMediaUrl?.trim() || '(public HTTPS URL required)'}`;
    }
    if (tpl.headerType === 'Document') {
      const name = tpl.headerMediaFilename?.trim() || '(filename required)';
      const url = tpl.headerMediaUrl?.trim() || '(public HTTPS URL required)';
      return `Header [Document] = ${name} (${url})`;
    }
    return null;
  }

  getBodyPreviewItems(tpl: HospitalWhatsAppTemplateDto): TemplatePreviewItem[] {
    const vars = this.variableMap();
    return tpl.bodyVariableKeys.map((key, index) => {
      const meta = key ? vars.get(key) : undefined;
      return {
        index: index + 1,
        key: key || '(not selected)',
        label: meta?.label || key || 'Unassigned',
        sampleValue: meta?.sampleValue || (key ? key : '(not selected)'),
      };
    });
  }

  connectionError(field: string): string | null {
    if (!this.connectionSubmitted()) return null;
    return this.connectionErrors()[field] ?? null;
  }

  templateError(uid: string, field: string): string | null {
    if (!this.submittedTemplateUids().has(uid)) return null;
    return this.templateErrorsByUid()[uid]?.[field] ?? null;
  }

  /** Bulk save: connection + full templates array (`POST /api/WhatsAppConfig/save`). */
  saveAllConfiguration(onSaved?: () => void): void {
    this.connectionSubmitted.set(true);
    this.submittedTemplateUids.set(new Set(this.templates().map((t) => t._uid)));

    const connErrors = this.connectionErrors();
    if (Object.keys(connErrors).length > 0) {
      this.toast.error(Object.values(connErrors)[0]);
      return;
    }

    const allTemplateErrors = this.templateErrorsByUid();
    for (const tpl of this.templates()) {
      const errs = allTemplateErrors[tpl._uid];
      if (errs && Object.keys(errs).length > 0) {
        this.expandedUids.update((set) => new Set(set).add(tpl._uid));
        this.toast.error(`${this.eventLabel(tpl.eventKey)}: ${Object.values(errs)[0]}`);
        return;
      }
    }

    const payload: SaveHospitalWhatsAppConfigRequest = this.buildSavePayload();
    this.saving.set(true);

    this.whatsAppService.saveConfig(payload).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (!res?.isSuccess) {
          this.toast.error(res?.message || 'Failed to save WhatsApp configuration.');
          return;
        }
        if (res.data) {
          this.applyConfigResponse(res.data);
        } else {
          this.savedSnapshot.set(this.buildStateSnapshot());
        }
        this.toast.success(res.message || 'WhatsApp configuration saved.');
        onSaved?.();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(this.extractErrorMessage(err, 'Failed to save WhatsApp configuration.'));
      },
    });
  }

  /** Save single template (`POST /api/WhatsAppConfig/template/save`). Requires saved connection first. */
  saveSingleTemplate(uid: string): void {
    if (!this.isConfigured()) {
      this.toast.warning('Save ResilioHub connection first before saving individual templates.');
      return;
    }

    this.submittedTemplateUids.update((set) => new Set(set).add(uid));
    const tpl = this.templates().find((t) => t._uid === uid);
    if (!tpl) return;

    const errs = this.templateErrorsByUid()[uid];
    if (errs && Object.keys(errs).length > 0) {
      this.toast.error(Object.values(errs)[0]);
      return;
    }

    const payload: SaveSingleHospitalWhatsAppTemplateRequest = {
      ...this.sanitizeTemplateForSave(tpl),
      ...(this.isSuperAdmin() ? { hospitalId: this.selectedHospitalId() } : {}),
    };

    this.savingTemplateUid.set(uid);
    this.whatsAppService.saveTemplate(payload).subscribe({
      next: (res) => {
        this.savingTemplateUid.set(null);
        if (!res?.isSuccess) {
          this.toast.error(res?.message || 'Failed to save template.');
          return;
        }

        const updated = res.data;
        this.templates.update((list) =>
          list.map((item) => {
            if (item._uid !== uid) return item;
            if (!updated) return { ...item, _savedOnServer: true };
            return {
              ...updated,
              _uid: uid,
              _savedOnServer: true,
              bodyVariableKeys: [...(updated.bodyVariableKeys ?? [])],
            };
          }),
        );

        this.submittedTemplateUids.update((set) => {
          const next = new Set(set);
          next.delete(uid);
          return next;
        });
        this.savedSnapshot.set(this.buildStateSnapshot());
        this.toast.success(res.message || `${this.eventLabel(tpl.eventKey)} template saved.`);
      },
      error: (err) => {
        this.savingTemplateUid.set(null);
        this.toast.error(this.extractErrorMessage(err, 'Failed to save template.'));
      },
    });
  }

  requestDeleteTemplate(uid: string): void {
    const tpl = this.templates().find((t) => t._uid === uid);
    if (!tpl) return;
    if (!tpl._savedOnServer) {
      this.removeLocalTemplate(uid);
      return;
    }
    this.confirmDeleteUid.set(uid);
  }

  cancelDeleteTemplate(): void {
    this.confirmDeleteUid.set(null);
  }

  confirmDeleteTemplate(uid: string): void {
    this.confirmDeleteUid.set(null);
    const tpl = this.templates().find((t) => t._uid === uid);
    if (!tpl) return;

    if (!tpl._savedOnServer) {
      this.removeLocalTemplate(uid);
      return;
    }

    const hospitalId = this.isSuperAdmin() ? this.selectedHospitalId() : undefined;
    this.deletingTemplateUid.set(uid);

    this.whatsAppService.deleteTemplate(tpl.eventKey, hospitalId).subscribe({
      next: (res) => {
        this.deletingTemplateUid.set(null);
        if (!res?.isSuccess) {
          this.toast.error(res?.message || 'Failed to delete template.');
          return;
        }
        this.removeLocalTemplate(uid);
        this.savedSnapshot.set(this.buildStateSnapshot());
        this.toast.success(res.message || `${this.eventLabel(tpl.eventKey)} template deleted.`);
      },
      error: (err) => {
        this.deletingTemplateUid.set(null);
        this.toast.error(this.extractErrorMessage(err, 'Failed to delete template.'));
      },
    });
  }

  private removeLocalTemplate(uid: string): void {
    this.templates.update((list) => list.filter((t) => t._uid !== uid));
    this.expandedUids.update((set) => {
      const next = new Set(set);
      next.delete(uid);
      return next;
    });
    this.submittedTemplateUids.update((set) => {
      const next = new Set(set);
      next.delete(uid);
      return next;
    });
  }

  openTestModal(eventKey?: string): void {
    this.testSubmitted.set(false);
    this.testResult.set(null);
    this.testError.set(null);

    const defaultEvent =
      eventKey ||
      this.templates()[0]?.eventKey ||
      this.metadata().events[0]?.key ||
      'AppointmentBooking';
    this.testEventKey.set(defaultEvent);

    if (!this.testHospitalName() && this.configHospitalName()) {
      this.testHospitalName.set(this.configHospitalName());
    }
    if (!this.testAppointmentDateLocal()) {
      this.testAppointmentDateLocal.set(toLocalDateTimeInputValue(new Date()));
    }
    this.showTestModal.set(true);
  }

  closeTestModal(): void {
    if (this.testing()) return;
    this.showTestModal.set(false);
  }

  saveAllAndSendTest(): void {
    this.saveAllConfiguration(() => this.sendTestMessage());
  }

  sendTestMessage(): void {
    this.testSubmitted.set(true);
    this.testResult.set(null);
    this.testError.set(null);

    const phone = this.testPhoneNumber().trim();
    if (!phone) {
      this.toast.error('Recipient phone number is required.');
      return;
    }

    const request: TestHospitalWhatsAppRequest = {
      phoneNumber: phone,
      eventKey: this.testEventKey().trim() || 'AppointmentBooking',
    };

    if (this.isSuperAdmin()) {
      request.hospitalId = this.selectedHospitalId();
    }
    if (this.testPatientName().trim()) request.patientName = this.testPatientName().trim();
    if (this.testDoctorName().trim()) request.doctorName = this.testDoctorName().trim();
    if (this.testHospitalName().trim()) request.hospitalName = this.testHospitalName().trim();
    if (this.testVisitReason().trim()) request.visitReason = this.testVisitReason().trim();
    if (this.testAppointmentDateLocal()) {
      const parsed = new Date(this.testAppointmentDateLocal());
      if (!Number.isNaN(parsed.getTime())) {
        request.appointmentDate = parsed.toISOString();
      }
    }

    this.testing.set(true);
    this.whatsAppService.sendTest(request).subscribe({
      next: (res) => {
        this.testing.set(false);
        if (res?.data) {
          this.testResult.set(res.data);
          if (res.data.sent) {
            this.toast.success(res.data.message || 'Test WhatsApp message sent.');
          } else if (res.data.skipped) {
            this.toast.warning(res.data.message || 'Test WhatsApp message was skipped.');
          } else {
            this.toast.error(res.data.message || 'Test WhatsApp message failed.');
          }
        } else if (!res?.isSuccess) {
          this.testError.set(res?.message || 'Test request failed.');
          this.toast.error(res?.message || 'Test request failed.');
        }
      },
      error: (err) => {
        this.testing.set(false);
        const msg = this.extractErrorMessage(err, 'Failed to send test WhatsApp message.');
        this.testError.set(msg);
        this.toast.error(msg);
      },
    });
  }

  private computeTemplateErrors(
    tpl: TemplateDraft,
    keyCounts: Map<string, number>,
  ): Record<string, string> {
    const errors: Record<string, string> = {};
    const key = tpl.eventKey.trim();

    if (!key) {
      errors['eventKey'] = 'Template / Event key is required.';
    } else if ((keyCounts.get(key.toLowerCase()) ?? 0) > 1) {
      errors['eventKey'] = 'Template / Event key must be unique per hospital.';
    }

    if (!tpl.templateName.trim()) {
      errors['templateName'] = 'Meta template name is required.';
    }

    if (tpl.headerType === 'Text' && !tpl.headerVariableKey) {
      errors['headerVariableKey'] = 'Select a header variable for Text header.';
    }

    if (
      tpl.headerType === 'Image' ||
      tpl.headerType === 'Video' ||
      tpl.headerType === 'Document'
    ) {
      const mediaUrl = (tpl.headerMediaUrl ?? '').trim();
      if (!mediaUrl) {
        errors['headerMediaUrl'] = 'Public HTTPS media URL is required.';
      } else if (!isValidHttpUrl(mediaUrl, true)) {
        errors['headerMediaUrl'] = 'Media URL must be a valid https:// URL.';
      }
    }

    if (tpl.headerType === 'Document' && !(tpl.headerMediaFilename ?? '').trim()) {
      errors['headerMediaFilename'] = 'Document filename is required (e.g. appointment.pdf).';
    }

    tpl.bodyVariableKeys.forEach((varKey, idx) => {
      if (!varKey) {
        errors[`body.${idx}`] = `Select a variable for {{${idx + 1}}}.`;
      }
    });

    if (!tpl.dateFormat.trim()) {
      errors['dateFormat'] = 'Date format is required.';
    }
    if (!tpl.timeFormat.trim()) {
      errors['timeFormat'] = 'Time format is required.';
    }

    return errors;
  }

  private buildSavePayload(): SaveHospitalWhatsAppConfigRequest {
    const token = this.apiToken().trim();
    const payload: SaveHospitalWhatsAppConfigRequest = {
      apiUrl: this.apiUrl().trim(),
      apiToken: token ? token : null,
      isActive: this.isActive(),
      templates: this.templates().map((t) => this.sanitizeTemplateForSave(t)),
    };

    if (this.isSuperAdmin()) {
      payload.hospitalId = this.selectedHospitalId();
    }

    return payload;
  }

  private sanitizeTemplateForSave(tpl: TemplateDraft): HospitalWhatsAppTemplateDto {
    const headerType: WhatsAppHeaderType = tpl.headerType;
    return {
      ...(tpl.id ? { id: tpl.id } : {}),
      eventKey: tpl.eventKey.trim(),
      templateName: tpl.templateName.trim(),
      headerType,
      headerVariableKey: headerType === 'Text' ? tpl.headerVariableKey || null : null,
      headerMediaUrl:
        headerType === 'Image' || headerType === 'Video' || headerType === 'Document'
          ? tpl.headerMediaUrl?.trim() || null
          : null,
      headerMediaFilename:
        headerType === 'Document' ? tpl.headerMediaFilename?.trim() || null : null,
      bodyVariableKeys: [...tpl.bodyVariableKeys],
      dateFormat: tpl.dateFormat.trim(),
      timeFormat: tpl.timeFormat.trim(),
      isActive: tpl.isActive,
    };
  }

  private buildStateSnapshot(): string {
    return JSON.stringify({
      isActive: this.isActive(),
      apiUrl: this.apiUrl().trim(),
      apiToken: this.apiToken(),
      templates: this.templates().map((t) => this.sanitizeTemplateForSave(t)),
    });
  }

  private extractErrorMessage(err: any, fallback: string): string {
    return err?.error?.message || err?.error?.title || err?.message || fallback;
  }
}
