import { signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { Paged, PharmacyPagination } from '../models/pharmacy.models';
import { PharmacyError, toPharmacyError } from './pharmacy-error';

/**
 * State of one server-paged list: rows, pagination, loading and error, as signals.
 * `fetch` returns null when the list cannot be loaded yet (for example no location selected).
 */
export class PagedList<T> {
  readonly items = signal<T[]>([]);
  readonly pagination = signal<PharmacyPagination>({ page: 1, pageSize: 20, totalCount: 0, totalPages: 1 });
  readonly loading = signal(false);
  readonly error = signal<PharmacyError | null>(null);

  private subscription: Subscription | null = null;

  constructor(
    private readonly fetch: (page: number, pageSize: number) => Observable<Paged<T>> | null,
    private readonly pageSize = 20,
  ) {}

  /** Loads a page. A newer call replaces one still in flight, so a slow response cannot overwrite it. */
  load(page = 1): void {
    this.subscription?.unsubscribe();
    const request = this.fetch(page, this.pageSize);
    if (!request) {
      this.items.set([]);
      this.pagination.set({ page: 1, pageSize: this.pageSize, totalCount: 0, totalPages: 1 });
      this.loading.set(false);
      this.error.set(null);
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.subscription = request.subscribe({
      next: (result) => {
        this.items.set(result.items);
        this.pagination.set(result.pagination);
        this.loading.set(false);
      },
      error: (error) => {
        this.items.set([]);
        this.error.set(toPharmacyError(error));
        this.loading.set(false);
      },
    });
  }

  /** Loads the current page again (after a change that keeps the user where they are). */
  reload(): void {
    this.load(this.pagination().page);
  }
}
