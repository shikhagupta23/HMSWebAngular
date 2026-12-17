import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApiEndpoints } from '../../../shared/constants/api-endpoints';
import { AppointmentService } from './appointment-service';
import { WhatsAppConfigService } from './whatsapp-config.service';

describe('WhatsAppConfigService', () => {
  let service: WhatsAppConfigService;
  let appointmentService: AppointmentService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(WhatsAppConfigService);
    appointmentService = TestBed.inject(AppointmentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls GET /WhatsAppConfig/metadata', () => {
    service.getMetadata().subscribe();
    const req = httpMock.expectOne(ApiEndpoints.WHATSAPP_CONFIG.METADATA);
    expect(req.request.method).toBe('GET');
    req.flush({ isSuccess: true, message: 'ok' });
  });

  it('calls GET /WhatsAppConfig without hospitalId for Admin', () => {
    service.getConfig().subscribe();
    const req = httpMock.expectOne(ApiEndpoints.WHATSAPP_CONFIG.GET);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('hospitalId')).toBeFalse();
    req.flush({ isSuccess: true, message: 'ok' });
  });

  it('calls GET /WhatsAppConfig?hospitalId=... for SuperAdmin', () => {
    service.getConfig('hosp-123').subscribe();
    const req = httpMock.expectOne(
      (r) => r.url === ApiEndpoints.WHATSAPP_CONFIG.GET && r.params.get('hospitalId') === 'hosp-123',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ isSuccess: true, message: 'ok' });
  });

  it('calls POST /WhatsAppConfig/save with payload', () => {
    const payload = {
      apiUrl: 'https://resiliohub.com/api',
      apiToken: 'secret',
      isActive: true,
      templates: [],
    };
    service.saveConfig(payload).subscribe();
    const req = httpMock.expectOne(ApiEndpoints.WHATSAPP_CONFIG.SAVE);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ isSuccess: true, message: 'saved' });
  });

  it('calls POST /WhatsAppConfig/template/save for incremental template upsert', () => {
    const payload = {
      hospitalId: 'hosp-123',
      eventKey: 'AppointmentCancelled',
      templateName: 'appointment_cancelled',
      headerType: 'None' as const,
      bodyVariableKeys: ['PatientName', 'HospitalName'],
      dateFormat: 'dd MMM yyyy',
      timeFormat: 'hh:mm tt',
      isActive: true,
    };
    service.saveTemplate(payload).subscribe();
    const req = httpMock.expectOne(ApiEndpoints.WHATSAPP_CONFIG.SAVE_TEMPLATE);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ isSuccess: true, message: 'saved' });
  });

  it('calls DELETE /WhatsAppConfig/template/{eventKey} with optional hospitalId', () => {
    service.deleteTemplate('AppointmentCancelled').subscribe();
    const adminReq = httpMock.expectOne(
      ApiEndpoints.WHATSAPP_CONFIG.DELETE_TEMPLATE('AppointmentCancelled'),
    );
    expect(adminReq.request.method).toBe('DELETE');
    expect(adminReq.request.params.has('hospitalId')).toBeFalse();
    adminReq.flush({ isSuccess: true, message: 'deleted' });

    service.deleteTemplate('AppointmentFollowUp', 'hosp-123').subscribe();
    const superReq = httpMock.expectOne(
      (r) =>
        r.url === ApiEndpoints.WHATSAPP_CONFIG.DELETE_TEMPLATE('AppointmentFollowUp') &&
        r.params.get('hospitalId') === 'hosp-123',
    );
    expect(superReq.request.method).toBe('DELETE');
    superReq.flush({ isSuccess: true, message: 'deleted' });
  });

  it('calls POST /WhatsAppConfig/test with payload', () => {
    const payload = { phoneNumber: '9876543210', eventKey: 'AppointmentFollowUp' };
    service.sendTest(payload).subscribe();
    const req = httpMock.expectOne(ApiEndpoints.WHATSAPP_CONFIG.TEST);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ isSuccess: true, message: 'sent' });
  });

  it('calls POST /AppointmentAPI/sendFollowUpReminder/{appointmentId}', () => {
    appointmentService.sendFollowUpReminder('appt-99').subscribe();
    const req = httpMock.expectOne(ApiEndpoints.APPOINTMENT.SEND_FOLLOWUP_REMINDER('appt-99'));
    expect(req.request.method).toBe('POST');
    req.flush({ isSuccess: true, message: 'sent' });
  });

  it('normalizes and sorts hospitals from GET /HospitalAPI/Get', () => {
    let result: any[] = [];
    service.getHospitals().subscribe((h) => (result = h));
    const req = httpMock.expectOne(ApiEndpoints.HOSPITAL.GET(1, 500, ''));
    req.flush({
      dataList: [
        { id: 'h-2', hospitalName: 'Metro Hospital' },
        { id: 'h-blank', hospitalName: '   ' },
        { id: 'h-null', hospitalName: null },
        { id: 'h-1', hospitalName: 'City Care Hospital' },
      ],
    });
    expect(result).toEqual([
      { id: 'h-1', name: 'City Care Hospital' },
      { id: 'h-2', name: 'Metro Hospital' },
    ]);
  });
});
