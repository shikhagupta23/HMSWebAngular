/** Today's date in the browser's time zone, as yyyy-MM-dd (the format of date inputs and the API). */
export function today(): string {
  return isoDate(new Date());
}

export function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function daysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return isoDate(date);
}

/** Random key that identifies one attempt to create a bill or refund, so a retry is not applied twice. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

/** Number typed into an input, or null when it is empty or not a number. */
export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Trimmed text, or null when nothing was typed (the API stores missing optional text as null). */
export function textOrNull(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Bootstrap badge class for the statuses the module shows. */
export function statusBadge(status: string | null | undefined): string {
  switch (status) {
    case 'Posted':
    case 'Paid':
    case 'Received':
    case 'Saleable':
    case 'IN_DATE':
    case 'Purchase':
      return 'bg-success';
    case 'Draft':
    case 'Partial':
    case 'PartiallyRefunded':
    case 'Quarantined':
    case 'EXPIRING_SOON':
    case 'EXPIRES_TODAY':
    case 'Adjustment':
    case 'StatusChange':
      return 'bg-warning text-dark';
    case 'Cancelled':
    case 'Unpaid':
    case 'Reversed':
    case 'Damaged':
    case 'Recalled':
    case 'Blocked':
    case 'EXPIRED':
    case 'SaleCancellation':
    case 'Refund':
      return 'bg-danger';
    case 'Sale':
      return 'bg-primary';
    default:
      return 'bg-secondary';
  }
}
