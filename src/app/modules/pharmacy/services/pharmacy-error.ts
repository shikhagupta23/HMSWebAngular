import { HttpErrorResponse } from '@angular/common/http';
import { PharmacyFieldError } from '../models/pharmacy.models';

export type PharmacyErrorKind =
  | 'validation'   // 400: the request is not valid; `errors` lists the fields
  | 'unauthorized' // 401: session expired (the global interceptor logs the user out)
  | 'forbidden'    // 403: role or location not permitted
  | 'notFound'     // 404: missing, or belongs to another hospital
  | 'conflict'     // 409: business rule (insufficient stock, wrong state, duplicate, concurrent update)
  | 'network'      // status 0: offline / CORS / server unreachable
  | 'server';      // 5xx or anything unexpected

/** Normalized failure of a Pharmacy API call. `code` is the server's machine-readable errorCode. */
export class PharmacyError extends Error {
  constructor(
    readonly kind: PharmacyErrorKind,
    readonly status: number,
    readonly code: string,
    message: string,
    readonly errors: PharmacyFieldError[] = [],
    readonly details: unknown = null,
  ) {
    super(message);
    this.name = 'PharmacyError';
  }

  /** The message, followed by the field errors when the server sent any. */
  get fullMessage(): string {
    const lines = this.errors.map((e) => e.message).filter((m) => m && m !== this.message);
    return lines.length ? `${this.message} ${lines.join(' ')}` : this.message;
  }

  is(code: string): boolean {
    return this.code === code;
  }
}

const DEFAULT_MESSAGES: Record<PharmacyErrorKind, string> = {
  validation: 'Please correct the highlighted problems.',
  unauthorized: 'Your session has expired. Please log in again.',
  forbidden: 'You do not have permission to do this.',
  notFound: 'The requested record was not found.',
  conflict: 'The request could not be completed. Reload and try again.',
  network: 'The server could not be reached. Check your connection and try again.',
  server: 'Something went wrong. Please try again later.',
};

function kindFor(status: number): PharmacyErrorKind {
  if (status === 0) return 'network';
  if (status === 400) return 'validation';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  return 'server';
}

/** Maps any failure to a PharmacyError, keeping the server's error code, field errors and details. */
export function toPharmacyError(error: unknown): PharmacyError {
  if (error instanceof PharmacyError) return error;
  if (error instanceof HttpErrorResponse) {
    const kind = kindFor(error.status);
    let body: any = error.error;
    // Text responses (the invoice endpoint) carry the JSON error envelope as a string.
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        body = null;
      }
    }
    body = body && typeof body === 'object' ? body : {};
    const errors = Array.isArray(body.errors) ? (body.errors as PharmacyFieldError[]) : [];
    const serverMessage = typeof body.message === 'string' && body.message.trim() ? (body.message as string) : null;
    const message = kind !== 'network' && serverMessage ? serverMessage : DEFAULT_MESSAGES[kind];
    const code = typeof body.errorCode === 'string' ? body.errorCode : kind.toUpperCase();
    return new PharmacyError(kind, error.status, code, message, errors, body.details ?? null);
  }
  return new PharmacyError('server', -1, 'UNEXPECTED_ERROR', DEFAULT_MESSAGES.server);
}

/** Field errors keyed by field name (first message per field), for showing next to inputs. */
export function fieldErrors(error: PharmacyError | null): Record<string, string> {
  const map: Record<string, string> = {};
  for (const e of error?.errors ?? []) {
    if (e.field && !map[e.field]) map[e.field] = e.message;
  }
  return map;
}
