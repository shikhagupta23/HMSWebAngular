import { CommonModule } from '@angular/common';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { ToastService } from '../../../../shared/services/toast-service';
import { AppointmentService } from '../../services/appointment-service';
import { UpcomingFollowup } from './upcoming-followup';

describe('UpcomingFollowup', () => {
  let component: UpcomingFollowup;
  let fixture: ComponentFixture<UpcomingFollowup>;
  let appointmentService: jasmine.SpyObj<AppointmentService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    appointmentService = jasmine.createSpyObj<AppointmentService>('AppointmentService', [
      'getUpcomingFollowUps',
      'getPastFollowUps',
      'sendFollowUpReminder',
    ]);
    toast = jasmine.createSpyObj<ToastService>('ToastService', [
      'success',
      'error',
      'warning',
      'info',
    ]);

    appointmentService.getUpcomingFollowUps.and.returnValue(
      of({
        dataList: [
          {
            id: 'appt-1',
            patientName: 'Rahul Sharma',
            doctorName: 'Dr. Abhinav',
            patientPhone: '9876543210',
            appointmentDate: '2026-12-16T00:00:00Z',
            nextFollowUpDate: '2026-12-23T00:00:00Z',
          },
        ],
        pageNumber: 1,
        pageSize: 10,
        totalCount: 1,
        totalPages: 1,
      }),
    );
    appointmentService.getPastFollowUps.and.returnValue(of({ dataList: [] }));
    appointmentService.sendFollowUpReminder.and.returnValue(
      of({
        isSuccess: true,
        message: 'ok',
        data: {
          sent: true,
          skipped: false,
          statusCode: 200,
          message: 'Follow-up reminder sent',
        },
      }),
    );

    await TestBed.configureTestingModule({
      declarations: [UpcomingFollowup],
      imports: [CommonModule, FormsModule],
      providers: [
        provideZonelessChangeDetection(),
        { provide: AppointmentService, useValue: appointmentService },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UpcomingFollowup);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and trigger manual follow-up reminder for upcoming appointment', () => {
    expect(component).toBeTruthy();

    const btn = fixture.nativeElement.querySelector(
      '[data-test="send-followup-reminder-btn"]',
    ) as HTMLButtonElement;
    expect(btn).not.toBeNull();

    btn.click();
    fixture.detectChanges();

    expect(appointmentService.sendFollowUpReminder).toHaveBeenCalledWith('appt-1');
    expect(toast.success).toHaveBeenCalledWith('Follow-up reminder sent');
  });
});
