import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay, tap } from 'rxjs/operators';
import { AuthService } from '../../auth/services/auth-service';
import { PharmacyLocation } from '../models/pharmacy.models';
import { PharmacyApiService } from './pharmacy-api-service';
import { PharmacyError, toPharmacyError } from './pharmacy-error';

const STORAGE_KEY = 'pharmacy_location_id';

/**
 * The pharmacy location the user is working in. Every stock, purchase and billing screen reads the
 * selected location from here, and the choice is remembered on this device. The list only contains
 * locations the server says the user may use.
 */
@Injectable({ providedIn: 'root' })
export class PharmacyContextService {
  private readonly api = inject(PharmacyApiService);
  private readonly auth = inject(AuthService);

  private readonly all = signal<PharmacyLocation[]>([]);
  private readonly selectedId = signal<number | null>(null);
  private readonly loadedState = signal(false);
  private readonly errorState = signal<PharmacyError | null>(null);

  private cached$: Observable<PharmacyLocation[]> | null = null;
  private cachedForToken: string | null = null;

  /** Active locations the user may work in. */
  readonly locations = computed(() => this.all().filter((l) => l.isActive));
  /** Every location returned by the server, including inactive ones (for the management page). */
  readonly allLocations = this.all.asReadonly();
  readonly locationId = this.selectedId.asReadonly();
  readonly location = computed(() => this.locations().find((l) => l.id === this.selectedId()) ?? null);
  readonly loaded = this.loadedState.asReadonly();
  readonly error = this.errorState.asReadonly();

  /** Loads the locations once per login and selects the remembered (or first) one. */
  load(force = false): Observable<PharmacyLocation[]> {
    const token = this.auth.getToken();
    if (!force && this.cached$ && this.cachedForToken === token) return this.cached$;

    this.cachedForToken = token;
    this.cached$ = this.api.getLocations().pipe(
      tap((locations) => {
        this.errorState.set(null);
        this.apply(locations ?? []);
      }),
      catchError((error) => {
        this.errorState.set(toPharmacyError(error));
        this.apply([]);
        this.cached$ = null; // let the next page try again
        return of([] as PharmacyLocation[]);
      }),
      shareReplay(1),
    );
    return this.cached$;
  }

  /** Resolves once the locations are known; true when the user has a location to work in. */
  ready(): Observable<boolean> {
    return this.load().pipe(map(() => this.selectedId() !== null));
  }

  select(id: number | null): void {
    if (id !== null && !this.locations().some((l) => l.id === id)) return;
    this.selectedId.set(id);
    if (typeof window === 'undefined') return;
    if (id === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, String(id));
  }

  private apply(locations: PharmacyLocation[]): void {
    this.all.set(locations);
    this.loadedState.set(true);

    const active = locations.filter((l) => l.isActive);
    const remembered = typeof window === 'undefined' ? NaN : Number(localStorage.getItem(STORAGE_KEY));
    const current = this.selectedId();
    const keep = active.find((l) => l.id === current) ?? active.find((l) => l.id === remembered) ?? active[0] ?? null;
    this.selectedId.set(keep?.id ?? null);
  }
}
