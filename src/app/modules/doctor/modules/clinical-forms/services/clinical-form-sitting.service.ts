import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ApiEndpoints } from '../../../../../shared/constants/api-endpoints';
import { ApiService } from '../../../../../shared/services/api-service';
import {
  AddSubmissionSittingRequestDto,
  ClinicalFormApiResponse,
  ClinicalFormSubmissionSittingsSummary,
  DeleteSubmissionSittingRequestDto,
  RecordSittingPaymentRequestDto,
} from '../models/clinical-forms.models';
import { ClinicalFormsError, toClinicalFormsError } from './clinical-forms-error';

@Injectable({ providedIn: 'root' })
export class ClinicalFormSittingService {
  private readonly api = inject(ApiService);
  private readonly urls = ApiEndpoints.CLINICAL_FORM_SITTINGS;

  getSubmissionSittings(submissionId: string): Observable<ClinicalFormSubmissionSittingsSummary> {
    return this.unwrap<ClinicalFormSubmissionSittingsSummary>(
      this.api.get<ClinicalFormApiResponse<ClinicalFormSubmissionSittingsSummary>>(
        this.urls.GET_SUBMISSION_SITTINGS(submissionId),
      ),
    );
  }

  addSubmissionSitting(
    submissionId: string,
    payload: AddSubmissionSittingRequestDto,
  ): Observable<ClinicalFormSubmissionSittingsSummary> {
    return this.unwrap<ClinicalFormSubmissionSittingsSummary>(
      this.api.post<ClinicalFormApiResponse<ClinicalFormSubmissionSittingsSummary>>(
        this.urls.ADD_SUBMISSION_SITTING(submissionId),
        payload,
      ),
    );
  }

  recordSittingPayment(
    submissionId: string,
    payload: RecordSittingPaymentRequestDto,
  ): Observable<ClinicalFormSubmissionSittingsSummary> {
    return this.unwrap<ClinicalFormSubmissionSittingsSummary>(
      this.api.post<ClinicalFormApiResponse<ClinicalFormSubmissionSittingsSummary>>(
        this.urls.RECORD_SITTING_PAYMENT(submissionId),
        payload,
      ),
    );
  }

  deleteSubmissionSitting(
    entryId: string,
    payload: DeleteSubmissionSittingRequestDto,
  ): Observable<ClinicalFormSubmissionSittingsSummary> {
    return this.unwrap<ClinicalFormSubmissionSittingsSummary>(
      this.api.post<ClinicalFormApiResponse<ClinicalFormSubmissionSittingsSummary>>(
        this.urls.DELETE_SUBMISSION_SITTING(entryId),
        payload,
      ),
    );
  }

  private unwrap<T>(request: Observable<ClinicalFormApiResponse<T>>): Observable<T> {
    return request.pipe(
      map((response) => {
        if (!response || response.isSuccess === false || response.data === undefined) {
          throw new ClinicalFormsError(
            'validation',
            200,
            response?.message || 'The request was not successful.',
            response?.errors ?? [],
          );
        }
        return response.data as T;
      }),
      catchError((err) => {
        if (err instanceof ClinicalFormsError) return throwError(() => err);
        if (err instanceof HttpErrorResponse && err.status === 0) {
          return throwError(() => toClinicalFormsError(err));
        }
        return throwError(() => toClinicalFormsError(err));
      }),
    );
  }
}
