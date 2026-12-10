import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { PharmacyPermission } from '../models/pharmacy.models';
import { PharmacyAccessService } from '../services/pharmacy-access-service';
import { PharmacyContextService } from '../services/pharmacy-context-service';

/**
 * Lets the user into the Pharmacy module when the server reports Pharmacy access enabled for them
 * (hospital feature grant + role), and waits for the list of locations so every page starts with a
 * selected location. The server authorizes every call.
 */
export const pharmacyGuard: CanActivateFn = () => {
  const access = inject(PharmacyAccessService);
  const router = inject(Router);
  const ctx = inject(PharmacyContextService);
  return access.load().pipe(
    switchMap((result) => (result.isEnabled ? ctx.load().pipe(map(() => true)) : of(router.createUrlTree([access.homeUrl()])))),
  );
};

/** Requires at least one of the given permissions; otherwise sends the user to a page they may open. */
export function pharmacyPermissionGuard(...permissions: PharmacyPermission[]): CanActivateFn {
  return () => {
    const access = inject(PharmacyAccessService);
    const router = inject(Router);
    return access.load().pipe(
      map(() => (access.canAny(...permissions) ? true : router.parseUrl(access.landingUrl()))),
    );
  };
}

/** Redirects /pharmacy to the first page the user's role may open. */
export const pharmacyLandingGuard: CanActivateFn = () => {
  const access = inject(PharmacyAccessService);
  const router = inject(Router);
  return access.load().pipe(map(() => router.parseUrl(access.landingUrl())));
};
