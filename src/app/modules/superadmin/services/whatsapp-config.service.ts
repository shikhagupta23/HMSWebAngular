import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiEndpoints } from '../../../shared/constants/api-endpoints';
import { ApiService } from '../../../shared/services/api-service';
import {
  ApiResponse,
  HospitalWhatsAppConfigResponse,
  HospitalWhatsAppMetadata,
  HospitalWhatsAppTemplateDto,
  SaveHospitalWhatsAppConfigRequest,
  SaveSingleHospitalWhatsAppTemplateRequest,
  TestHospitalWhatsAppRequest,
  WhatsAppHospitalOption,
  WhatsAppSendResult,
} from '../models/whatsapp-config.models';

/** API client for per-hospital multi-template WhatsApp (ResilioHub) configuration and testing. */
@Injectable({
  providedIn: 'root',
})
export class WhatsAppConfigService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);

  getMetadata(): Observable<ApiResponse<HospitalWhatsAppMetadata>> {
    return this.api.get<ApiResponse<HospitalWhatsAppMetadata>>(
      ApiEndpoints.WHATSAPP_CONFIG.METADATA,
    );
  }

  getConfig(hospitalId?: string | null): Observable<ApiResponse<HospitalWhatsAppConfigResponse>> {
    const params = hospitalId ? { hospitalId } : undefined;
    return this.api.get<ApiResponse<HospitalWhatsAppConfigResponse>>(
      ApiEndpoints.WHATSAPP_CONFIG.GET,
      params,
    );
  }

  saveConfig(
    payload: SaveHospitalWhatsAppConfigRequest,
  ): Observable<ApiResponse<HospitalWhatsAppConfigResponse>> {
    return this.api.post<ApiResponse<HospitalWhatsAppConfigResponse>>(
      ApiEndpoints.WHATSAPP_CONFIG.SAVE,
      payload,
    );
  }

  saveTemplate(
    payload: SaveSingleHospitalWhatsAppTemplateRequest,
  ): Observable<ApiResponse<HospitalWhatsAppTemplateDto>> {
    return this.api.post<ApiResponse<HospitalWhatsAppTemplateDto>>(
      ApiEndpoints.WHATSAPP_CONFIG.SAVE_TEMPLATE,
      payload,
    );
  }

  deleteTemplate(eventKey: string, hospitalId?: string | null): Observable<ApiResponse<unknown>> {
    const params = hospitalId ? new HttpParams({ fromObject: { hospitalId } }) : undefined;
    return this.http.delete<ApiResponse<unknown>>(
      ApiEndpoints.WHATSAPP_CONFIG.DELETE_TEMPLATE(eventKey),
      { params },
    );
  }

  sendTest(payload: TestHospitalWhatsAppRequest): Observable<ApiResponse<WhatsAppSendResult>> {
    return this.api.post<ApiResponse<WhatsAppSendResult>>(
      ApiEndpoints.WHATSAPP_CONFIG.TEST,
      payload,
    );
  }

  getHospitals(): Observable<WhatsAppHospitalOption[]> {
    return this.api.get<any>(ApiEndpoints.HOSPITAL.GET(1, 500, '')).pipe(
      map((res) => {
        const list =
          res?.dataList ?? res?.items ?? res?.data ?? res?.result ?? (Array.isArray(res) ? res : []);
        return (list as any[])
          .map((h) => ({
            id: String(h.id ?? h.hospitalId ?? h.HospitalId ?? '').trim(),
            name: String(h.hospitalName ?? h.HospitalName ?? h.name ?? '').trim(),
          }))
          .filter((h) => h.id.length > 0 && h.name.length > 0)
          .sort((a, b) => a.name.localeCompare(b.name));
      }),
    );
  }
}
