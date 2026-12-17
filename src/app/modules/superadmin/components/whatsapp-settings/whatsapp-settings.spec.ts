import { CommonModule } from '@angular/common';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { MENU_ITEMS } from '../../../../shared/constants/menu.config';
import { Select2Directive } from '../../../../shared/directives/select2.directive';
import { ToastService } from '../../../../shared/services/toast-service';
import { AuthService } from '../../../auth/services/auth-service';
import {
  HospitalWhatsAppConfigResponse,
  HospitalWhatsAppMetadata,
} from '../../models/whatsapp-config.models';
import { WhatsAppConfigService } from '../../services/whatsapp-config.service';
import { WhatsAppSettingsComponent } from './whatsapp-settings';

const SAMPLE_METADATA: HospitalWhatsAppMetadata = {
  defaultApiUrl: 'https://resiliohub.com/api',
  defaultDateFormat: 'dd MMM yyyy',
  defaultTimeFormat: 'hh:mm tt',
  events: [
    {
      key: 'AppointmentBooking',
      label: 'Appointment Booking',
      description: 'Sent when an appointment is booked',
      sampleValue: 'AppointmentBooking',
    },
    {
      key: 'AppointmentCancelled',
      label: 'Appointment Cancelled',
      description: 'Sent when an appointment is cancelled',
      sampleValue: 'AppointmentCancelled',
    },
    {
      key: 'AppointmentFollowUp',
      label: 'Appointment Follow-Up',
      description: 'Sent on follow-up reminder',
      sampleValue: 'AppointmentFollowUp',
    },
  ],
  headerTypes: [
    { key: 'None', label: 'None', description: 'No header variable', sampleValue: '' },
    { key: 'Text', label: 'Text', description: 'Text variable {{1}}', sampleValue: '' },
    { key: 'Image', label: 'Image', description: 'Public HTTPS image URL', sampleValue: '' },
    { key: 'Video', label: 'Video', description: 'Public HTTPS video URL', sampleValue: '' },
    { key: 'Document', label: 'Document', description: 'Public HTTPS PDF + filename', sampleValue: '' },
  ],
  variableKeys: [
    { key: 'PatientName', label: 'Patient Name', description: 'Patient full name', sampleValue: 'Rahul Sharma' },
    { key: 'DoctorName', label: 'Doctor Name', description: 'Doctor name', sampleValue: 'Abhinav' },
    { key: 'AppointmentDate', label: 'Appointment Date', description: 'Formatted date', sampleValue: '16 Dec 2026' },
    { key: 'FollowUpDate', label: 'Follow-Up Date', description: 'Follow-up date', sampleValue: '23 Dec 2026' },
    { key: 'HospitalName', label: 'Hospital Name', description: 'Hospital name', sampleValue: 'City Care Hospital' },
  ],
};

function makeConfigResponse(
  overrides: Partial<HospitalWhatsAppConfigResponse> = {},
): HospitalWhatsAppConfigResponse {
  return {
    id: null,
    hospitalId: 'hs1-guid',
    hospitalName: 'City Care Hospital',
    isConfigured: false,
    apiUrl: 'https://resiliohub.com/api',
    hasApiToken: false,
    maskedApiToken: '',
    isActive: false,
    updatedAt: null,
    templates: [],
    ...overrides,
  };
}

describe('WhatsAppSettingsComponent (N Templates)', () => {
  let fixture: ComponentFixture<WhatsAppSettingsComponent>;
  let component: WhatsAppSettingsComponent;
  let whatsAppService: jasmine.SpyObj<WhatsAppConfigService>;
  let authService: jasmine.SpyObj<AuthService>;
  let toast: jasmine.SpyObj<ToastService>;

  function setupTestBed(
    role: string,
    initialConfig: HospitalWhatsAppConfigResponse = makeConfigResponse(),
  ): void {
    whatsAppService = jasmine.createSpyObj<WhatsAppConfigService>('WhatsAppConfigService', [
      'getMetadata',
      'getConfig',
      'saveConfig',
      'saveTemplate',
      'deleteTemplate',
      'sendTest',
      'getHospitals',
    ]);
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['getUserRole']);
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning', 'info']);

    authService.getUserRole.and.returnValue(role);
    whatsAppService.getMetadata.and.returnValue(
      of({ isSuccess: true, message: 'ok', data: SAMPLE_METADATA }),
    );
    whatsAppService.getHospitals.and.returnValue(
      of([
        { id: 'hs1-guid', name: 'City Care Hospital' },
        { id: 'hs2-guid', name: 'Metro Clinic' },
      ]),
    );
    whatsAppService.getConfig.and.returnValue(
      of({ isSuccess: true, message: 'ok', data: initialConfig }),
    );
    whatsAppService.saveConfig.and.returnValue(
      of({
        isSuccess: true,
        message: 'Saved',
        data: makeConfigResponse({
          id: 'cfg-1',
          isConfigured: true,
          hasApiToken: true,
          maskedApiToken: 'hs1_...oken',
          isActive: true,
          templates: [
            {
              eventKey: 'AppointmentBooking',
              templateName: 'appointment_booking',
              headerType: 'None',
              headerVariableKey: null,
              headerMediaUrl: null,
              headerMediaFilename: null,
              bodyVariableKeys: [],
              dateFormat: 'dd MMM yyyy',
              timeFormat: 'hh:mm tt',
              isActive: true,
            },
          ],
        }),
      }),
    );
    whatsAppService.saveTemplate.and.returnValue(
      of({
        isSuccess: true,
        message: 'Template saved',
        data: {
          id: 'tpl-2',
          eventKey: 'CustomFollowUp2',
          templateName: 'followup_2',
          headerType: 'None',
          headerVariableKey: null,
          headerMediaUrl: null,
          headerMediaFilename: null,
          bodyVariableKeys: ['PatientName'],
          dateFormat: 'dd MMM yyyy',
          timeFormat: 'hh:mm tt',
          isActive: true,
        },
      }),
    );
    whatsAppService.deleteTemplate.and.returnValue(
      of({ isSuccess: true, message: 'Deleted', data: null }),
    );
    whatsAppService.sendTest.and.returnValue(
      of({
        isSuccess: true,
        message: 'ok',
        data: {
          sent: true,
          skipped: false,
          statusCode: 200,
          message: 'Test message sent',
          providerResponse: '{"status":"queued"}',
        },
      }),
    );

    TestBed.configureTestingModule({
      declarations: [WhatsAppSettingsComponent, Select2Directive],
      imports: [CommonModule, FormsModule],
      providers: [
        provideZonelessChangeDetection(),
        { provide: WhatsAppConfigService, useValue: whatsAppService },
        { provide: AuthService, useValue: authService },
        { provide: ToastService, useValue: toast },
      ],
    });

    fixture = TestBed.createComponent(WhatsAppSettingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('includes WhatsApp Settings menu item only for Admin and SuperAdmin', () => {
    const item = MENU_ITEMS.find((m) => m.route === '/superadmin/whatsapp-settings');
    expect(item).toBeDefined();
    expect(item?.label).toBe('WhatsApp Settings');
    expect(item?.roles).toEqual(['Admin', 'SuperAdmin']);
  });

  it('loads config immediately without hospital dropdown for Admin', () => {
    setupTestBed('Admin');
    expect(whatsAppService.getConfig).toHaveBeenCalledWith();
    expect(whatsAppService.getHospitals).not.toHaveBeenCalled();

    const selector = fixture.nativeElement.querySelector('[data-test="hospital-selector-card"]');
    expect(selector).toBeNull();
  });

  it('renders hospital selector for SuperAdmin and loads config upon selection', () => {
    setupTestBed('SuperAdmin');
    expect(whatsAppService.getHospitals).toHaveBeenCalled();
    expect(whatsAppService.getConfig).not.toHaveBeenCalled();

    component.onHospitalSelected('hs2-guid');
    fixture.detectChanges();

    expect(whatsAppService.getConfig).toHaveBeenCalledWith('hs2-guid');
  });

  it('denies access for non-Admin/SuperAdmin roles', () => {
    setupTestBed('Doctor');
    expect(whatsAppService.getConfig).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[data-test="access-denied"]')).not.toBeNull();
  });

  it('allows creating N templates without event dropdown or event count limit', () => {
    setupTestBed('Admin');

    expect(fixture.nativeElement.querySelector('[data-test="add-template-event-select"]')).toBeNull();
    const addBtn = fixture.nativeElement.querySelector('[data-test="add-template-btn"]') as HTMLButtonElement;
    expect(addBtn.disabled).toBeFalse();

    for (let i = 0; i < 7; i++) {
      addBtn.click();
    }
    fixture.detectChanges();

    expect(component.templates().length).toBe(7);
    expect(addBtn.disabled).toBeFalse();
    expect(fixture.nativeElement.querySelector('[data-test="template-event-select-0"]')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-test="template-event-key-input-0"]'),
    ).not.toBeNull();
  });

  it('validates duplicate eventKey across templates', () => {
    setupTestBed('Admin');
    component.addTemplate('AppointmentBooking');
    component.addTemplate('AppointmentBooking');

    const first = component.templates()[0];
    const second = component.templates()[1];
    expect(component.templateErrorsByUid()[first._uid]['eventKey']).toContain('unique');
    expect(component.templateErrorsByUid()[second._uid]['eventKey']).toContain('unique');
  });

  it('validates required token on first setup and allows blank token on update', () => {
    setupTestBed('Admin');

    component.addTemplate('AppointmentBooking');
    const uid = component.templates()[0]._uid;
    component.updateTemplate(uid, { templateName: 'appointment_booking' });
    component.saveAllConfiguration();
    expect(whatsAppService.saveConfig).not.toHaveBeenCalled();
    expect(component.connectionErrors()['apiToken']).toBeDefined();

    component.apiToken.set('hs1_resilio_token');
    component.saveAllConfiguration();
    expect(whatsAppService.saveConfig).toHaveBeenCalledTimes(1);

    expect(component.hasApiToken()).toBeTrue();
    expect(component.apiToken()).toBe('');
    component.isActive.set(false);
    component.saveAllConfiguration();
    expect(whatsAppService.saveConfig).toHaveBeenCalledTimes(2);
    expect(whatsAppService.saveConfig.calls.mostRecent().args[0].apiToken).toBeNull();
  });

  it('saves single custom template incrementally and deletes saved template via API', () => {
    setupTestBed(
      'SuperAdmin',
      makeConfigResponse({
        id: 'cfg-1',
        isConfigured: true,
        hasApiToken: true,
        maskedApiToken: 'hs1_...oken',
        isActive: true,
        templates: [
          {
            id: 'tpl-1',
            eventKey: 'AppointmentBooking',
            templateName: 'appointment_booking',
            headerType: 'None',
            bodyVariableKeys: ['DoctorName'],
            dateFormat: 'dd MMM yyyy',
            timeFormat: 'hh:mm tt',
            isActive: true,
          },
        ],
      }),
    );

    component.onHospitalSelected('hs1-guid');
    fixture.detectChanges();

    component.addTemplate('CustomFollowUp2');
    const secondUid = component.templates()[1]._uid;
    component.updateTemplate(secondUid, {
      templateName: 'followup_2',
      bodyVariableKeys: ['PatientName'],
    });

    component.saveSingleTemplate(secondUid);
    expect(whatsAppService.saveTemplate).toHaveBeenCalledWith(
      jasmine.objectContaining({
        hospitalId: 'hs1-guid',
        eventKey: 'CustomFollowUp2',
        templateName: 'followup_2',
      }),
    );
    expect(component.templates()[1]._savedOnServer).toBeTrue();

    component.requestDeleteTemplate(secondUid);
    expect(component.confirmDeleteUid()).toBe(secondUid);
    component.confirmDeleteTemplate(secondUid);

    expect(whatsAppService.deleteTemplate).toHaveBeenCalledWith('CustomFollowUp2', 'hs1-guid');
    expect(component.templates().some((t) => t.eventKey === 'CustomFollowUp2')).toBeFalse();
  });

  it('supports adding, reordering, removing body variables and live preview per template', () => {
    setupTestBed('Admin');
    component.addTemplate('AppointmentFollowUp');
    const uid = component.templates()[0]._uid;
    component.updateTemplate(uid, {
      templateName: 'followup_reminder',
      headerType: 'Text',
      headerVariableKey: 'PatientName',
    });
    component.addBodyVariable(uid);
    component.updateBodyVariable(uid, 0, 'DoctorName');
    component.addBodyVariable(uid);
    component.updateBodyVariable(uid, 1, 'FollowUpDate');
    fixture.detectChanges();

    const tpl = component.templates()[0];
    expect(component.getHeaderPreviewText(tpl)).toBe('Header {{1}} = Rahul Sharma');
    expect(component.getBodyPreviewItems(tpl).map((b) => b.sampleValue)).toEqual([
      'Abhinav',
      '23 Dec 2026',
    ]);

    component.moveBodyVariable(uid, 1, -1);
    expect(component.templates()[0].bodyVariableKeys).toEqual(['FollowUpDate', 'DoctorName']);

    component.removeBodyVariable(uid, 0);
    expect(component.templates()[0].bodyVariableKeys).toEqual(['DoctorName']);
  });

  it('opens Test Modal for a specific template key and displays provider response', () => {
    setupTestBed('Admin');
    component.apiToken.set('new_token');
    component.openTestModal('CustomKey_7');
    fixture.detectChanges();

    expect(component.testEventKey()).toBe('CustomKey_7');
    expect(fixture.nativeElement.querySelector('[data-test="dirty-test-warning"]')).not.toBeNull();

    component.testPhoneNumber.set('9876543210');
    component.sendTestMessage();
    fixture.detectChanges();

    expect(whatsAppService.sendTest).toHaveBeenCalledWith(
      jasmine.objectContaining({
        phoneNumber: '9876543210',
        eventKey: 'CustomKey_7',
      }),
    );
    expect(fixture.nativeElement.querySelector('[data-test="test-result-box"]')).not.toBeNull();
    expect(component.formattedProviderResponse()).toContain('"status": "queued"');
  });
});
