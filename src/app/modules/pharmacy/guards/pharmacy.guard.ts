import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { PharmacyPermission } from '../models/pharmacy.models';
import { PharmacyAccessService } from '../services/pharmacy-access-service';
import { PharmacyContextService } from '../services/pharmacy-context-service';

/**
 * Lets the user into the Pharmacy module when their role has any pharmacy permission, and waits for
 * the list of locations so every page starts with a selected location. The server authorizes every call.
 */
export const pharmacyGuard: CanActivateFn = () => {
  const access = inject(PharmacyAccessService);
  const router = inject(Router);
  if (!access.isEnabled()) return router.createUrlTree([access.homeUrl()]);
  return inject(PharmacyContextService).load().pipe(map(() => true));
};

/** Requires at least one of the given permissions; otherwise sends the user to a page they may open. */
export function pharmacyPermissionGuard(...permissions: PharmacyPermission[]): CanActivateFn {
  return () => {
    const access = inject(PharmacyAccessService);
    return access.canAny(...permissions) ? true : inject(Router).parseUrl(access.landingUrl());
  };
}

/** Redirects /pharmacy to the first page the user's role may open. */
export const pharmacyLandingGuard: CanActivateFn = () => inject(Router).parseUrl(inject(PharmacyAccessService).landingUrl());
