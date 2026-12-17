export interface ApiResponse<T = unknown> {
  isSuccess: boolean;
  message: string;
  id?: string;
  data?: T;
  dataList?: T[] | null;
}

export interface WhatsAppOptionMetadata {
  key: string;
  label: string;
  description: string;
  sampleValue: string;
}

export interface HospitalWhatsAppMetadata {
  defaultApiUrl: string;
  defaultDateFormat: string;
  defaultTimeFormat: string;
  events: WhatsAppOptionMetadata[];
  headerTypes: WhatsAppOptionMetadata[];
  variableKeys: WhatsAppOptionMetadata[];
}

export type WhatsAppEventKey =
  | 'AppointmentBooking'
  | 'AppointmentRescheduled'
  | 'AppointmentCancelled'
  | 'AppointmentFollowUp'
  | 'AppointmentCompleted';

export type WhatsAppHeaderType = 'None' | 'Text' | 'Image' | 'Video' | 'Document';

export interface HospitalWhatsAppTemplateDto {
  id?: string;
  eventKey: WhatsAppEventKey | string;
  templateName: string;
  headerType: WhatsAppHeaderType;
  headerVariableKey?: string | null;
  headerMediaUrl?: string | null;
  headerMediaFilename?: string | null;
  bodyVariableKeys: string[]; // Ordered: index 0 -> {{1}}, index 1 -> {{2}}, ...
  dateFormat: string; // e.g. "dd MMM yyyy"
  timeFormat: string; // e.g. "hh:mm tt"
  isActive: boolean;
}

export interface HospitalWhatsAppConfigResponse {
  id?: string | null;
  hospitalId: string;
  hospitalName: string;
  isConfigured: boolean;
  apiUrl: string;
  hasApiToken: boolean;
  maskedApiToken: string;
  isActive: boolean;
  updatedAt?: string | null;
  templates: HospitalWhatsAppTemplateDto[];
}

export interface SaveHospitalWhatsAppConfigRequest {
  hospitalId?: string | null; // Required for SuperAdmin; omit or match own HospitalId for Admin
  apiUrl: string;
  apiToken?: string | null; // Required on first save; leave empty/null on edit to keep existing token
  isActive: boolean;
  templates: HospitalWhatsAppTemplateDto[];
}

export interface SaveSingleHospitalWhatsAppTemplateRequest extends HospitalWhatsAppTemplateDto {
  hospitalId?: string | null; // Required for SuperAdmin
}

export interface TestHospitalWhatsAppRequest {
  hospitalId?: string | null; // Required for SuperAdmin
  phoneNumber: string; // e.g. "9876543210" or "+919876543210"
  eventKey?: WhatsAppEventKey | string; // Defaults to "AppointmentBooking"
  patientName?: string;
  doctorName?: string;
  hospitalName?: string;
  appointmentDate?: string; // ISO UTC string
  visitReason?: string;
}

export interface WhatsAppSendResult {
  sent: boolean;
  skipped: boolean;
  statusCode?: number | null;
  message: string;
  providerResponse?: string | null;
}

export interface WhatsAppHospitalOption {
  id: string;
  name: string;
}
