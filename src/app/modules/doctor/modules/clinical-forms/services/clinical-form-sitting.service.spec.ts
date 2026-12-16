import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiEndpoints } from '../../../../../shared/constants/api-endpoints';
import { ApiService } from '../../../../../shared/services/api-service';
import { ClinicalFormSittingService } from './clinical-form-sitting.service';

describe('ClinicalFormSittingService', () => {
  let service: ClinicalFormSittingService;
  let apiSpy: jasmine.SpyObj<ApiService>;

  beforeEach(() => {
    apiSpy = jasmine.createSpyObj<ApiService>('ApiService', ['get', 'post']);
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        ClinicalFormSittingService,
        { provide: ApiService, useValue: apiSpy },
      ],
    });
    service = TestBed.inject(ClinicalFormSittingService);
  });

  it('calls GET_SUBMISSION_SITTINGS and unwraps summary data', (done) => {
    const mockSummary = { submissionId: 'sub-1', completedSittings: 1, nextSittingNumber: 2 } as any;
    apiSpy.get.and.returnValue(of({ isSuccess: true, data: mockSummary }));

    service.getSubmissionSittings('sub-1').subscribe((res) => {
      expect(apiSpy.get).toHaveBeenCalledWith(ApiEndpoints.CLINICAL_FORM_SITTINGS.GET_SUBMISSION_SITTINGS('sub-1'));
      expect(res.nextSittingNumber).toBe(2);
      done();
    });
  });

  it('calls ADD_SUBMISSION_SITTING and unwraps updated summary', (done) => {
    const payload = { workDone: 'Sitting #1', paidAmount: 5000, chargeAmount: 12000, paymentMode: 'Cash' };
    apiSpy.post.and.returnValue(of({ isSuccess: true, data: { submissionId: 'sub-1', totalPaid: 5000 } }));

    service.addSubmissionSitting('sub-1', payload).subscribe((res) => {
      expect(apiSpy.post).toHaveBeenCalledWith(
        ApiEndpoints.CLINICAL_FORM_SITTINGS.ADD_SUBMISSION_SITTING('sub-1'),
        payload,
      );
      expect(res.totalPaid).toBe(5000);
      done();
    });
  });

  it('surfaces backend validation error when isSuccess is false', (done) => {
    apiSpy.post.and.returnValue(of({ isSuccess: false, message: 'Paid amount exceeds balance.' }));

    service.recordSittingPayment('sub-1', { paidAmount: 99999, paymentMode: 'Cash' }).subscribe({
      next: () => fail('Expected error'),
      error: (err) => {
        expect(err.message).toContain('Paid amount exceeds balance');
        done();
      },
    });
  });

  it('normalizes transport failures via toClinicalFormsError', (done) => {
    apiSpy.post.and.returnValue(throwError(() => ({ status: 0 })));

    service.deleteSubmissionSitting('entry-1', { reason: 'Wrong entry' }).subscribe({
      next: () => fail('Expected error'),
      error: (err) => {
        expect(err.kind).toBe('server');
        done();
      },
    });
  });
});
