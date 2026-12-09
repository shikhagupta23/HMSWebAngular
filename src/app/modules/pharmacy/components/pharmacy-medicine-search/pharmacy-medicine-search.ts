import { Component, ElementRef, OnDestroy, inject, input, output, signal, viewChild } from '@angular/core';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, map, switchMap } from 'rxjs/operators';
import { MedicineSearchResult } from '../../models/pharmacy.models';
import { PharmacyApiService } from '../../services/pharmacy-api-service';
import { toPharmacyError } from '../../services/pharmacy-error';

const MIN_TERM_LENGTH = 2;

/**
 * Search-as-you-type medicine picker. Each result shows its saleable stock at the location, taken
 * from the search response itself. Works with a barcode scanner: Enter picks the only match.
 */
@Component({
  selector: 'app-pharmacy-medicine-search',
  standalone: false,
  templateUrl: './pharmacy-medicine-search.html',
})
export class PharmacyMedicineSearch implements OnDestroy {
  private readonly api = inject(PharmacyApiService);
  private readonly box = viewChild<ElementRef<HTMLInputElement>>('box');

  readonly locationId = input<number | null>(null);
  readonly placeholder = input('Search medicine by name, generic name, SKU or barcode');
  /** False where stock is not what the user is choosing by (for example when receiving a purchase). */
  readonly showStock = input(true);
  readonly disabled = input(false);
  readonly picked = output<MedicineSearchResult>();

  readonly term = signal('');
  readonly results = signal<MedicineSearchResult[]>([]);
  readonly searching = signal(false);
  readonly open = signal(false);
  readonly error = signal<string | null>(null);
  readonly active = signal(0);

  /** The term the current results belong to. */
  private resultsFor = '';
  /** Set when Enter is pressed before the results arrive: the only match is then picked on arrival. */
  private pickSingle = false;

  private readonly terms = new Subject<{ term: string; immediate: boolean }>();
  private readonly subscription = this.terms
    .pipe(
      debounceTime(250),
      switchMap(({ term }) => {
        const locationId = this.locationId();
        if (term.length < MIN_TERM_LENGTH || !locationId) return of({ term, results: [] as MedicineSearchResult[], error: null });
        this.searching.set(true);
        return this.api.searchMedicines(term, locationId).pipe(
          map((results) => ({ term, results, error: null as string | null })),
          catchError((error) => of({ term, results: [] as MedicineSearchResult[], error: toPharmacyError(error).message })),
        );
      }),
    )
    .subscribe(({ term, results, error }) => {
      this.searching.set(false);
      this.resultsFor = term;
      this.results.set(results);
      this.error.set(error);
      this.active.set(0);
      this.open.set(term.length >= MIN_TERM_LENGTH);
      if (this.pickSingle && results.length === 1) this.pick(results[0]);
      this.pickSingle = false;
    });

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  onInput(value: string): void {
    this.term.set(value);
    this.pickSingle = false;
    this.terms.next({ term: value.trim(), immediate: false });
  }

  onKey(event: KeyboardEvent): void {
    const count = this.results().length;
    if (event.key === 'ArrowDown' && count) {
      event.preventDefault();
      this.open.set(true);
      this.active.update((i) => (i + 1) % count);
    } else if (event.key === 'ArrowUp' && count) {
      event.preventDefault();
      this.active.update((i) => (i - 1 + count) % count);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const term = this.term().trim();
      if (this.resultsFor === term && !this.searching()) {
        const chosen = this.results()[this.active()];
        if (chosen && this.open()) this.pick(chosen);
      } else if (term.length >= MIN_TERM_LENGTH) {
        this.pickSingle = true; // results for this term are still on their way
      }
    } else if (event.key === 'Escape') {
      this.open.set(false);
    }
  }

  pick(result: MedicineSearchResult): void {
    this.picked.emit(result);
    this.term.set('');
    this.results.set([]);
    this.resultsFor = '';
    this.open.set(false);
    this.terms.next({ term: '', immediate: true });
    this.box()?.nativeElement.focus();
  }

  focus(): void {
    this.box()?.nativeElement.focus();
  }
}
